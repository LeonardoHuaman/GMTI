from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, func, cast, Date
import xml.etree.ElementTree as ET
import io
from database import get_db
from models import Facturas
from schemas import FacturaCreate, FacturaUpdate
from datetime import datetime, date
from typing import List, Optional, Any
router = APIRouter(prefix="", tags=["facturas"])

# --- EXISTING ENDPOINTS ---

@router.get("/stats")
def get_stats(
    q: Optional[str] = None, 
    estado: Optional[List[str]] = Query(None),
    clasificacion: Optional[List[str]] = Query(None),
    tipos: Optional[List[str]] = Query(None),
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    has_saldo: bool = False,
    db: Session = Depends(get_db)
):
    query = db.query(Facturas)
    if q:
        query = query.filter(
            (Facturas.nro_comprobante.ilike(f"%{q}%")) | 
            (Facturas.cliente.ilike(f"%{q}%")) |
            (Facturas.observacion.ilike(f"%{q}%"))
        )
    if has_saldo:
        query = query.filter(Facturas.saldo > 0)
    if estado:
        query = query.filter(Facturas.estado.in_(estado))
    if clasificacion:
        query = query.filter(Facturas.clasificacion.in_(clasificacion))
    if tipos:
        query = query.filter(Facturas.tipo.in_(tipos))
    if start_date:
        query = query.filter(cast(Facturas.fecha, Date) >= start_date)
    if end_date:
        query = query.filter(cast(Facturas.fecha, Date) <= end_date)

    # Total counts and sums based on filters
    total = query.count()
    revenue = query.with_entities(func.sum(Facturas.importe_total)).scalar() or 0
    service_count = query.filter(Facturas.clasificacion == "SERVICIO").count()
    sales_count = query.filter(Facturas.clasificacion == "VENTA").count()
    pending = query.filter(Facturas.estado == "POR COBRAR").count()
    annulled = query.filter(Facturas.estado == "ANULADO").count()
    paid = query.filter(Facturas.estado == "COBRADO").count()
    
    # Monthly revenue for the filtered results
    monthly_stats = query.with_entities(
        func.to_char(Facturas.fecha, 'Mon').label('month'),
        func.sum(Facturas.importe_total).label('revenue'),
        func.count(Facturas.nro_comprobante).label('count'),
        func.extract('month', Facturas.fecha).label('month_num'),
        func.extract('year', Facturas.fecha).label('year_num')
    ).group_by(
        'year_num', 'month_num', 'month'
    ).order_by(
        'year_num', 'month_num'
    ).limit(6).all()

    chart_data = [
        {"name": str(row.month), "revenue": float(row.revenue or 0), "count": int(row.count)}
        for row in monthly_stats
    ]

    return {
        "total": total,
        "revenue": float(revenue),
        "serviceCount": service_count,
        "salesCount": sales_count,
        "pending": pending,
        "annulled": annulled,
        "paid": paid,
        "chartData": chart_data
    }

# Standard namespaces for UBL Invoices
namespaces = {
    'cbc': "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
    'cac': "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
    'sac': "urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1",
    'ext': "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2",
    'ds': "http://www.w3.org/2000/09/xmldsig#"
}

def obtener_texto(elemento, etiqueta, ns):
    """ Función para obtener texto de un nodo XML de forma segura """
    if elemento is None:
        return None
    tag = f".//{{{ns}}}{etiqueta}"
    nodo = elemento.find(tag, namespaces) if ns in namespaces else elemento.find(tag)
    return nodo.text if nodo is not None else None

@router.post("/parse-xml")
async def parse_xml_file(file: UploadFile = File(...)):
    try:
        def get_val(parent, path, ns=namespaces):
            if parent is None: return None
            node = parent.find(path, ns)
            return node.text if node is not None else None

        contents = await file.read()
        tree = ET.parse(io.BytesIO(contents))
        root = tree.getroot()

        # Extraer información relevante usando la lógica probada del usuario
        

        invoice_id = get_val(root, "cbc:ID")
        issue_date = get_val(root, "cbc:IssueDate")
        
        # Clasificación
        clasificacion = "VENTA" if invoice_id and invoice_id.startswith('F') else "SERVICIO"

        # Datos del Cliente
        customer_party = root.find("cac:AccountingCustomerParty/cac:Party", namespaces)
        customer_id = get_val(customer_party, "cac:PartyIdentification/cbc:ID")
        customer_name = get_val(customer_party, "cac:PartyLegalEntity/cbc:RegistrationName")

        # Descripción del primer item
        invoice_line = root.find("cac:InvoiceLine", namespaces)
        item_description = get_val(invoice_line, "cac:Item/cbc:Description") or "Importado vía XML"

        # Totales
        monetary_total = root.find("cac:LegalMonetaryTotal", namespaces)
        payable_amount = get_val(monetary_total, "cbc:PayableAmount")
        
        tax_total = root.find("cac:TaxTotal", namespaces)
        tax_amount = get_val(tax_total, "cbc:TaxAmount")

        total_val = float(payable_amount) if payable_amount else 0.0
        igv_val = float(tax_amount) if tax_amount else 0.0
        sub_total_val = round(total_val - igv_val, 2)

        return {
            "status": "success",
            "data": {
                "nro_comprobante": invoice_id,
                "fecha": issue_date,
                "ruc": customer_id or "",
                "cliente": customer_name or "",
                "descripcion": item_description,
                "sub_total": sub_total_val,
                "igv": igv_val,
                "importe_total": total_val,
                "estado": "POR COBRAR",
                "clasificacion": clasificacion,
                "tipo": "VARIOS",
                "saldo": total_val
            }
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error al procesar XML: {str(e)}")

@router.post("/upload")
async def upload_files(files: List[UploadFile] = File(...), db: Session = Depends(get_db)):
    results = []
    
    def get_val(parent, path, ns=namespaces):
        if parent is None: return None
        node = parent.find(path, ns)
        return node.text if node is not None else None

    for file in files:
        try:
            contents = await file.read()
            tree = ET.parse(io.BytesIO(contents))
            root = tree.getroot()

            invoice_id = get_val(root, "cbc:ID")
            issue_date = get_val(root, "cbc:IssueDate")
            
            if not invoice_id or not issue_date:
                results.append({"file": file.filename, "status": "error", "message": "Formato XML no reconocido"})
                continue

            customer_party = root.find("cac:AccountingCustomerParty/cac:Party", namespaces)
            customer_id = get_val(customer_party, "cac:PartyIdentification/cbc:ID")
            customer_name = get_val(customer_party, "cac:PartyLegalEntity/cbc:RegistrationName")

            invoice_line = root.find("cac:InvoiceLine", namespaces)
            item_description = get_val(invoice_line, "cac:Item/cbc:Description") or "Importado vía XML"

            monetary_total = root.find("cac:LegalMonetaryTotal", namespaces)
            payable_amount = get_val(monetary_total, "cbc:PayableAmount")
            tax_total = root.find("cac:TaxTotal", namespaces)
            tax_amount = get_val(tax_total, "cbc:TaxAmount")

            total_val = float(payable_amount) if payable_amount else 0.0
            igv_val = float(tax_amount) if tax_amount else 0.0
            sub_total_val = round(total_val - igv_val, 2)
            
            clasificacion = "VENTA" if invoice_id.startswith('F') else "SERVICIO"

            existing = db.query(Facturas).filter(Facturas.nro_comprobante == invoice_id).first()
            
            factura_data = {
                "nro_comprobante": invoice_id,
                "fecha": datetime.strptime(issue_date, "%Y-%m-%d") if issue_date else datetime.now(),
                "ruc": customer_id or "N/A",
                "cliente": customer_name or "Cliente Desconocido",
                "descripcion": item_description,
                "sub_total": sub_total_val,
                "igv": igv_val,
                "importe_total": total_val,
                "estado": "POR COBRAR",
                "clasificacion": clasificacion,
                "saldo": total_val,
                "tipo": "VARIOS"
            }

            if existing:
                for key, value in factura_data.items():
                    setattr(existing, key, value)
                status_msg = "Actualizado"
            else:
                nueva = Facturas(**factura_data)
                db.add(nueva)
                status_msg = "Creado"

            results.append({
                "file": file.filename, 
                "status": "success", 
                "message": status_msg,
                "data": {"id": invoice_id, "fecha": issue_date, "total": total_val}
            })

        except Exception as e:
            results.append({"file": file.filename, "status": "error", "message": str(e)})

    db.commit()
    return {"status": "success", "results": results}


@router.get("/facturas/{nro_comprobante}")
def read_invoice(nro_comprobante: str, db: Session = Depends(get_db)):
    invoice = db.query(Facturas).filter(Facturas.nro_comprobante == nro_comprobante).first()
    if invoice is None:
        raise HTTPException(status_code=404, detail="No se encontró el comprobante.")
    return invoice

@router.post("/facturas")
def create_factura(factura: FacturaCreate, db: Session = Depends(get_db)):
    existing_factura = db.query(Facturas).filter(Facturas.nro_comprobante == factura.nro_comprobante).first()
    if existing_factura:
        raise HTTPException(status_code=400, detail="La factura con este número de comprobante ya existe")

    nueva_factura = Facturas(**factura.dict())
    
    # Recalculate important values
    if nueva_factura.sub_total is not None:
        nueva_factura.igv = nueva_factura.igv or 0
        nueva_factura.importe_total = round(nueva_factura.sub_total + nueva_factura.igv, 2)
        
    if nueva_factura.importe_total is not None:
        nueva_factura.saldo = round(
            nueva_factura.importe_total - (nueva_factura.monto_comprobante or 0) - (nueva_factura.monto_detraccion or 0), 2
        )

    db.add(nueva_factura)
    db.commit()
    db.refresh(nueva_factura)
    return {"message": "Factura creada exitosamente", "factura": nueva_factura}

@router.delete("/facturas/{nro_comprobante}")
def delete_factura(nro_comprobante: str, db: Session = Depends(get_db)):
    factura = db.query(Facturas).filter(Facturas.nro_comprobante == nro_comprobante).first()
    if factura is None:
        raise HTTPException(status_code=404, detail="Factura no encontrada")

    db.delete(factura)
    db.commit()
    return {"message": f"Factura {nro_comprobante} eliminada exitosamente"}

@router.patch("/facturas/{nro_comprobante}")
def update_factura(nro_comprobante: str, factura_data: FacturaUpdate, db: Session = Depends(get_db)):
    factura = db.query(Facturas).filter(Facturas.nro_comprobante == nro_comprobante).first()
    if not factura:
        raise HTTPException(status_code=404, detail="Factura no encontrada")

    update_data = factura_data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(factura, key, value)

    # RECALCULATE IMPORTANT VALUES
    if factura.sub_total is not None:
        # If sub_total or igv was updated, ensure total is correct
        current_igv = factura.igv or 0
        factura.importe_total = round(factura.sub_total + current_igv, 2)
    
    if factura.importe_total is not None:
        # If total or payments were updated, ensure balance is correct
        factura.saldo = round(
            factura.importe_total - (factura.monto_comprobante or 0) - (factura.monto_detraccion or 0), 2
        )

    db.commit()
    db.refresh(factura)
    return {"message": "Factura actualizada exitosamente", "factura": factura}

@router.get("/facturas")
def read_all_invoices(
    skip: int = 0, 
    limit: int = 10, 
    q: Optional[str] = None, 
    estado: Optional[List[str]] = Query(None),
    clasificacion: Optional[List[str]] = Query(None),
    tipos: Optional[List[str]] = Query(None),
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    has_saldo: bool = False,
    db: Session = Depends(get_db)
):
    print(f"FETCH /facturas - params: q={q}, estado={estado}, start={start_date}, end={end_date}")
    query = db.query(Facturas)
    if q:
        query = query.filter(
            (Facturas.nro_comprobante.ilike(f"%{q}%")) | 
            (Facturas.cliente.ilike(f"%{q}%")) |
            (Facturas.observacion.ilike(f"%{q}%"))
        )
    if has_saldo:
        query = query.filter(Facturas.saldo > 0)
    if estado:
        query = query.filter(Facturas.estado.in_(estado))
    if clasificacion:
        query = query.filter(Facturas.clasificacion.in_(clasificacion))
    if tipos:
        query = query.filter(Facturas.tipo.in_(tipos))
    if start_date:
        query = query.filter(cast(Facturas.fecha, Date) >= start_date)
    if end_date:
        query = query.filter(cast(Facturas.fecha, Date) <= end_date)
        
    total = query.count()
    items = query.order_by(desc(Facturas.fecha)).offset(skip).limit(limit).all()
    return {"items": items, "total": total}

@router.get("/servicios")
def get_servicios(
    skip: int = 0, 
    limit: int = 10, 
    q: Optional[str] = None, 
    estado: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Facturas).filter(
        Facturas.clasificacion == "SERVICIO",
        Facturas.estado != "ANULADO"
    )
    if q:
        query = query.filter((Facturas.nro_comprobante.ilike(f"%{q}%")) | (Facturas.cliente.ilike(f"%{q}%")))
    if estado:
        query = query.filter(Facturas.estado == estado)
    if start_date:
        query = query.filter(cast(Facturas.fecha, Date) >= start_date)
    if end_date:
        query = query.filter(cast(Facturas.fecha, Date) <= end_date)

    total = query.count()
    items = query.order_by(desc(Facturas.fecha)).offset(skip).limit(limit).all()
    return {"items": items, "total": total}

@router.get("/ventas")
def get_ventas(
    skip: int = 0, 
    limit: int = 10, 
    q: Optional[str] = None, 
    estado: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Facturas).filter(
        Facturas.clasificacion == "VENTA",
        Facturas.estado != "ANULADO"
    )
    if q:
        query = query.filter((Facturas.nro_comprobante.ilike(f"%{q}%")) | (Facturas.cliente.ilike(f"%{q}%")))
    if estado:
        query = query.filter(Facturas.estado == estado)
    if start_date:
        query = query.filter(cast(Facturas.fecha, Date) >= start_date)
    if end_date:
        query = query.filter(cast(Facturas.fecha, Date) <= end_date)

    total = query.count()
    items = query.order_by(desc(Facturas.fecha)).offset(skip).limit(limit).all()
    return {"items": items, "total": total}

@router.get("/anulados")
def get_anulados(
    skip: int = 0, 
    limit: int = 10, 
    q: Optional[str] = None, 
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db)
):
    print(f"FETCH /anulados - params: q={q}, start={start_date}, end={end_date}")
    query = db.query(Facturas).filter(Facturas.estado == "ANULADO")
    if q:
        query = query.filter((Facturas.nro_comprobante.ilike(f"%{q}%")) | (Facturas.cliente.ilike(f"%{q}%")))
    if start_date:
        query = query.filter(cast(Facturas.fecha, Date) >= start_date)
    if end_date:
        query = query.filter(cast(Facturas.fecha, Date) <= end_date)

    total = query.count()
    items = query.order_by(desc(Facturas.fecha)).offset(skip).limit(limit).all()
    return {"items": items, "total": total}
