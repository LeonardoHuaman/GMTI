import hmac
import io
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import List, Optional

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeoutError

app = FastAPI(title="GMTI SUNAT XML Worker", version="1.0.0")

SUNAT_LOGIN_URL = (
    "https://api-seguridad.sunat.gob.pe/v1/clientessol/"
    "4f3b88b3-d9d6-402a-b85d-6a0bc857742a/oauth2/loginMenuSol"
    "?originalUrl=https://e-menu.sunat.gob.pe/cl-ti-itmenu/AutenticaMenuInternet.htm&state=r"
)

WORKER_SECRET = os.getenv("WORKER_SECRET", "").strip()


class ComprobanteTarget(BaseModel):
    nro_comprobante: str
    fecha: str  # YYYY-MM-DD


class FetchDescriptionsRequest(BaseModel):
    ruc: str
    user_sol: str
    pass_sol: str
    comprobantes: List[ComprobanteTarget] = Field(default_factory=list)


class DescriptionResult(BaseModel):
    nro_comprobante: str
    descripcion: str
    nro_ord_serv_nc: Optional[str] = None


def normalize_nro(raw: str) -> str:
    txt = (raw or "").strip().upper()
    if "-" not in txt:
        return txt
    serie, num = txt.split("-", 1)
    num_clean = re.sub(r"^0+", "", num.strip()) or "0"
    return f"{serie.strip()}-{num_clean}"


def to_sunat_date(iso_date: str) -> str:
    # YYYY-MM-DD -> DD/MM/YYYY
    clean = iso_date.strip()[:10]
    dt = datetime.strptime(clean, "%Y-%m-%d")
    return dt.strftime("%d/%m/%Y")


def parse_ubl_xml_bytes(raw_bytes: bytes) -> tuple[Optional[str], Optional[str]]:
    """
    Extrae descripción (cbc:Description dentro de cac:InvoiceLine/cac:Item)
    y orden de compra/servicio (cac:OrderReference/cbc:ID) desde un XML UBL 2.1 o ZIP que lo contenga.
    """
    xml_bytes = raw_bytes
    if raw_bytes[:2] == b"PK":
        with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
            xml_names = [n for n in zf.namelist() if n.lower().endswith(".xml") and not n.upper().startswith("R-")]
            if not xml_names:
                xml_names = [n for n in zf.namelist() if n.lower().endswith(".xml")]
            if not xml_names:
                return None, None
            xml_bytes = zf.read(xml_names[0])

    root = ET.fromstring(xml_bytes)

    def local_name(tag: str) -> str:
        return tag.split("}", 1)[-1] if "}" in tag else tag

    descriptions: List[str] = []
    order_ref: Optional[str] = None

    for elem in root.iter():
        lname = local_name(elem.tag)
        if lname == "OrderReference" and order_ref is None:
            for child in elem:
                if local_name(child.tag) == "ID" and child.text and child.text.strip():
                    order_ref = child.text.strip()
                    break
        elif lname == "InvoiceLine":
            for child in elem:
                if local_name(child.tag) == "Item":
                    for item_child in child:
                        if local_name(item_child.tag) == "Description" and item_child.text:
                            text = " ".join(item_child.text.strip().split())
                            if text:
                                descriptions.append(text)

    descripcion = " | ".join(descriptions) if descriptions else None
    return descripcion, order_ref


def has_captcha_gate(page) -> bool:
    try:
        selectors = [
            "iframe[src*='recaptcha']",
            "iframe[src*='hcaptcha']",
            ".g-recaptcha",
            "#captcha",
            "input[name*='captcha' i]",
        ]
        for sel in selectors:
            if page.locator(sel).count() > 0:
                return True
    except Exception:
        pass
    return False


def fetch_xml_descriptions_seesol(
    ruc: str,
    user_sol: str,
    pass_sol: str,
    comprobantes: List[ComprobanteTarget],
) -> dict:
    if not comprobantes:
        return {"status": "success", "results": []}

    target_map = {normalize_nro(c.nro_comprobante): c.nro_comprobante for c in comprobantes}
    dates = sorted({c.fecha[:10] for c in comprobantes if c.fecha})
    fecha_inicio = to_sunat_date(dates[0])
    fecha_fin = to_sunat_date(dates[-1])

    results: List[dict] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
        )
        context = browser.new_context(accept_downloads=True, locale="es-PE")
        page = context.new_page()
        page.set_default_timeout(20000)

        try:
            # 1. Ir al login oficial de SUNAT Menú SOL
            page.goto(SUNAT_LOGIN_URL, wait_until="domcontentloaded", timeout=25000)

            if has_captcha_gate(page):
                return {
                    "status": "captcha_required",
                    "message": "SUNAT solicitó verificación humana (CAPTCHA). Usa Cargar XML para completar la descripción.",
                    "results": [],
                }

            page.fill("#txtRuc", ruc.strip())
            page.fill("#txtUsuario", user_sol.strip())
            page.fill("#txtContrasena", pass_sol)
            page.click("#btnAceptar")

            page.wait_for_load_state("networkidle", timeout=25000)

            if has_captcha_gate(page):
                return {
                    "status": "captcha_required",
                    "message": "SUNAT solicitó verificación humana (CAPTCHA) tras el ingreso.",
                    "results": [],
                }

            # Verificar si el login falló (siguió en la página de login)
            if page.locator("#txtRuc").count() > 0 and page.locator("#txtContrasena").count() > 0:
                err_msg = ""
                try:
                    err_el = page.locator(".alert-danger, #msgError, .error").first
                    if err_el.count() > 0:
                        err_msg = err_el.inner_text().strip()
                except Exception:
                    pass
                return {
                    "status": "auth_error",
                    "message": f"No se pudo iniciar sesión en SEE-SOL. {err_msg}".strip(),
                    "results": [],
                }

            # Cerrar posibles modales informativos iniciales de SUNAT
            for close_sel in ["button:has-text('Cerrar')", "button:has-text('Finalizar')", ".modal .close"]:
                try:
                    btn = page.locator(close_sel).first
                    if btn.count() > 0 and btn.is_visible():
                        btn.click(timeout=2000)
                except Exception:
                    pass

            # 2. Navegar a Empresas -> Comprobantes de Pago -> SEE - SOL -> Factura Electrónica -> Consultar Factura y Nota
            # Primero usar el buscador del menú SOL si existe (más resistente a cambios de árbol)
            search_input = page.locator("#txtBusca, input[placeholder*='Buscar' i]").first
            navigated = False
            if search_input.count() > 0 and search_input.is_visible():
                try:
                    search_input.fill("Consultar Factura y Nota")
                    page.wait_for_timeout(800)
                    item = page.locator("text=Consultar Factura y Nota").first
                    if item.count() > 0 and item.is_visible():
                        item.click()
                        navigated = True
                except Exception:
                    navigated = False

            if not navigated:
                for menu_label in [
                    "Empresas",
                    "Comprobantes de pago",
                    "SEE - SOL",
                    "Factura Electrónica",
                    "Consultar Factura y Nota",
                ]:
                    loc = page.locator(f"text={menu_label}").first
                    if loc.count() > 0:
                        loc.click(timeout=5000)
                        page.wait_for_timeout(400)

            page.wait_for_timeout(1500)

            # 3. Ubicar el iframe de la aplicación de Consulta de Facturas Emitidas
            frame = page.frame(name="iframeApplication")
            if frame is None:
                for f in page.frames:
                    if "consulta" in (f.url or "").lower() or "factura" in (f.url or "").lower():
                        frame = f
                        break

            if frame is None:
                return {
                    "status": "navigation_error",
                    "message": "No se encontró el módulo 'Consultar Factura y Nota' en SEE-SOL.",
                    "results": [],
                }

            # 4. Llenar rango de fechas y consultar Facturas Emitidas
            frame.wait_for_load_state("domcontentloaded", timeout=15000)

            ini_loc = frame.locator("input[name*='fechaInicio' i], #criterio\\.fec_desde, #fecInicio").first
            fin_loc = frame.locator("input[name*='fechaFin' i], #criterio\\.fec_hasta, #fecFin").first

            if ini_loc.count() == 0 or fin_loc.count() == 0:
                # Fallback por orden de inputs de fecha visibles en el formulario
                text_inputs = frame.locator("input[type='text']")
                if text_inputs.count() >= 2:
                    ini_loc = text_inputs.nth(0)
                    fin_loc = text_inputs.nth(1)

            ini_loc.fill(fecha_inicio)
            fin_loc.fill(fecha_fin)

            # Seleccionar "Facturas Emitidas" si hay select de tipo consulta
            tipo_sel = frame.locator("select").first
            if tipo_sel.count() > 0:
                try:
                    tipo_sel.select_option(label="Facturas Emitidas")
                except Exception:
                    pass

            accept_btn = frame.locator("button:has-text('Aceptar'), input[value*='Aceptar' i], #btnAceptar").first
            accept_btn.click()
            frame.wait_for_timeout(2000)

            # 5. Recorrer filas de resultados y descargar XML de las facturas solicitadas
            found_norm_keys = set()
            rows = frame.locator("table tbody tr")
            row_count = rows.count()

            for idx in range(row_count):
                if len(found_norm_keys) >= len(target_map):
                    break

                row = rows.nth(idx)
                try:
                    row_text = row.inner_text()
                except Exception:
                    continue

                matched_norm = None
                for norm_key in target_map:
                    if norm_key in normalize_nro_in_text(row_text):
                        matched_norm = norm_key
                        break

                if not matched_norm or matched_norm in found_norm_keys:
                    continue

                # Buscar botón/enlace de descarga XML en la fila
                xml_btn = row.locator("a:has-text('XML'), button:has-text('XML'), a[title*='XML' i], img[alt*='XML' i]").first
                if xml_btn.count() == 0:
                    continue

                try:
                    with page.expect_download(timeout=15000) as dl_info:
                        xml_btn.click()
                    download = dl_info.value
                    tmp_path = download.path()
                    if tmp_path:
                        with open(tmp_path, "rb") as f:
                            raw_bytes = f.read()
                        desc, order_ref = parse_ubl_xml_bytes(raw_bytes)
                        if desc:
                            results.append(
                                {
                                    "nro_comprobante": target_map[matched_norm],
                                    "descripcion": desc,
                                    "nro_ord_serv_nc": order_ref,
                                }
                            )
                            found_norm_keys.add(matched_norm)
                except PlaywrightTimeoutError:
                    continue
                except Exception:
                    continue

            return {
                "status": "success",
                "results": results,
                "requested": len(target_map),
                "found": len(results),
            }
        finally:
            context.close()
            browser.close()


def normalize_nro_in_text(text: str) -> set[str]:
    matches = re.findall(r"[A-Z0-9]{4}\s*-\s*\d+", (text or "").upper())
    return {normalize_nro(m.replace(" ", "")) for m in matches}


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/fetch-descriptions")
def fetch_descriptions(
    req: FetchDescriptionsRequest,
    x_worker_secret: Optional[str] = Header(default=None, alias="X-Worker-Secret"),
):
    if not WORKER_SECRET:
        raise HTTPException(status_code=500, detail="WORKER_SECRET no configurado en el servidor.")
    if not x_worker_secret or not hmac.compare_digest(x_worker_secret, WORKER_SECRET):
        raise HTTPException(status_code=401, detail="No autorizado.")

    if len(req.comprobantes) > 25:
        raise HTTPException(status_code=400, detail="Máximo 25 comprobantes por solicitud.")

    try:
        return fetch_xml_descriptions_seesol(
            ruc=req.ruc,
            user_sol=req.user_sol,
            pass_sol=req.pass_sol,
            comprobantes=req.comprobantes,
        )
    except Exception as exc:
        return {
            "status": "error",
            "message": str(exc),
            "results": [],
        }
