import os
import sys
import urllib.parse
import requests

from main import ComprobanteTarget, fetch_xml_descriptions_seesol

SIRE_PLACEHOLDER_DESC = "Sincronizado vía SUNAT SIRE"


def supabase_headers(service_key: str) -> dict:
    headers = {
        "apikey": service_key,
        "Content-Type": "application/json",
    }
    # Las nuevas claves sb_secret_ autentican directo por apikey; las legacy JWT usan Bearer
    if not service_key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {service_key}"
    return headers


def main() -> int:
    supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()

    if not supabase_url or not service_key:
        print("ERROR: Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en los secrets.")
        return 1

    headers = supabase_headers(service_key)

    # 1. Buscar facturas recientes pendientes de descripción real
    pending_url = (
        f"{supabase_url}/rest/v1/control_administrativo"
        f"?select=nro_comprobante,fecha,nro_ord_serv_nc,descripcion"
        f"&or=(descripcion.eq.{urllib.parse.quote(SIRE_PLACEHOLDER_DESC)},descripcion.is.null,descripcion.eq.)"
        f"&fecha=not.is.null"
        f"&order=fecha.desc"
        f"&limit=25"
    )
    resp_pending = requests.get(pending_url, headers=headers, timeout=20)
    resp_pending.raise_for_status()
    pending_rows = resp_pending.json()

    if not pending_rows:
        print("No hay facturas pendientes de descripción XML. Todo está al día.")
        return 0

    print(f"Facturas pendientes de descripción XML: {len(pending_rows)}")

    # 2. Leer credenciales SUNAT desde sunat_config (protegido por RLS, accesible solo con service_role)
    cfg_url = f"{supabase_url}/rest/v1/sunat_config?select=ruc,user_sol,pass_sol&id=eq.default&limit=1"
    resp_cfg = requests.get(cfg_url, headers=headers, timeout=20)
    resp_cfg.raise_for_status()
    cfg_rows = resp_cfg.json()

    if not cfg_rows:
        print("ERROR: No existe configuración SUNAT en sunat_config.")
        return 1

    cfg = cfg_rows[0]
    ruc = (cfg.get("ruc") or "").strip()
    user_sol = (cfg.get("user_sol") or "").strip()
    pass_sol = cfg.get("pass_sol") or ""

    if not ruc or not user_sol or not pass_sol:
        print("ERROR: Credenciales SOL incompletas en sunat_config.")
        return 1

    targets = [
        ComprobanteTarget(
            nro_comprobante=row["nro_comprobante"],
            fecha=str(row["fecha"])[:10],
        )
        for row in pending_rows
    ]

    # 3. Descargar XMLs desde SEE-SOL con Playwright
    outcome = fetch_xml_descriptions_seesol(
        ruc=ruc,
        user_sol=user_sol,
        pass_sol=pass_sol,
        comprobantes=targets,
    )

    status = outcome.get("status")
    print(f"Resultado SEE-SOL: status={status} found={outcome.get('found', 0)}/{len(targets)}")

    if status != "success":
        print(f"Aviso SEE-SOL: {outcome.get('message', 'Sin detalle')}")
        # Si SUNAT pidió CAPTCHA, terminar limpio sin marcar error falso en Actions
        return 0 if status == "captcha_required" else 1

    existing_by_nro = {r["nro_comprobante"]: r for r in pending_rows}
    updated = 0

    # 4. Actualizar descripción real (y orden de servicio si viene vacía) en Supabase
    for item in outcome.get("results", []):
        nro = item.get("nro_comprobante")
        desc = (item.get("descripcion") or "").strip()
        if not nro or not desc:
            continue

        prev = existing_by_nro.get(nro, {})
        patch = {"descripcion": desc}
        order_ref = (item.get("nro_ord_serv_nc") or "").strip()
        if order_ref and not (prev.get("nro_ord_serv_nc") or "").strip():
            patch["nro_ord_serv_nc"] = order_ref

        upd_url = (
            f"{supabase_url}/rest/v1/control_administrativo"
            f"?nro_comprobante=eq.{urllib.parse.quote(nro)}"
        )
        r_upd = requests.patch(upd_url, headers=headers, json=patch, timeout=20)
        if r_upd.ok:
            updated += 1
        else:
            print(f"Error actualizando {nro}: {r_upd.status_code} {r_upd.text[:200]}")

    print(f"Descripciones actualizadas correctamente en Supabase: {updated}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
