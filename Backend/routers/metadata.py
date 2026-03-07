from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from database import get_db
import models, schemas
from typing import List

router = APIRouter(prefix="/metadata", tags=["Metadata"])

# Clientes
@router.get("/clientes", response_model=List[schemas.ClienteResponse])
def get_clientes(db: Session = Depends(get_db)):
    return db.query(models.Cliente).all()

@router.post("/clientes", response_model=schemas.ClienteResponse)
def create_cliente(cliente: schemas.ClienteCreate, db: Session = Depends(get_db)):
    db_cliente = models.Cliente(**cliente.model_dump())
    db.add(db_cliente)
    db.commit()
    db.refresh(db_cliente)
    return db_cliente

@router.delete("/clientes/{cliente_id}")
def delete_cliente(cliente_id: int, db: Session = Depends(get_db)):
    cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not cliente:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    db.delete(cliente)
    db.commit()
    return {"message": "Cliente eliminado"}

@router.put("/clientes/{cliente_id}", response_model=schemas.ClienteResponse)
def update_cliente(cliente_id: int, cliente: schemas.ClienteCreate, db: Session = Depends(get_db)):
    db_cliente = db.query(models.Cliente).filter(models.Cliente.id == cliente_id).first()
    if not db_cliente:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    db_cliente.ruc_dni = cliente.ruc_dni
    db_cliente.nombre = cliente.nombre
    db.commit()
    db.refresh(db_cliente)
    return db_cliente

# Bancos
@router.get("/bancos", response_model=List[schemas.BancoResponse])
def get_bancos(db: Session = Depends(get_db)):
    return db.query(models.Banco).all()

@router.post("/bancos", response_model=schemas.BancoResponse)
def create_banco(banco: schemas.BancoCreate, db: Session = Depends(get_db)):
    db_banco = models.Banco(**banco.model_dump())
    db.add(db_banco)
    db.commit()
    db.refresh(db_banco)
    return db_banco

@router.put("/bancos/{banco_id}", response_model=schemas.BancoResponse)
def update_banco(banco_id: int, banco: schemas.BancoCreate, db: Session = Depends(get_db)):
    db_banco = db.query(models.Banco).filter(models.Banco.id == banco_id).first()
    if not db_banco:
        raise HTTPException(status_code=404, detail="Banco no encontrado")
    db_banco.nombre = banco.nombre
    db.commit()
    db.refresh(db_banco)
    return db_banco

# Tipos de Comprobante
@router.get("/tipos", response_model=List[schemas.TipoResponse])
def get_tipos(db: Session = Depends(get_db)):
    # Subquery to count occurrences of each tipo in Facturas
    usage_counts = db.query(
        models.Facturas.tipo, 
        func.count(models.Facturas.nro_comprobante).label('count')
    ).group_by(models.Facturas.tipo).subquery()

    # Join with usage_counts and order by count descending
    return db.query(models.TipoComprobante).all() # Fallback or keep original? 
    # Actually, the user wants the CATEGORIAS ordered by usage. 

@router.get("/categorias", response_model=List[schemas.CategoriaResponse])
def get_categorias(db: Session = Depends(get_db)):
    # 1. Get all unique 'tipo' values from Facturas with their counts
    usage = db.query(
        models.Facturas.tipo.label('nombre'), 
        func.count(models.Facturas.nro_comprobante).label('count')
    ).filter(models.Facturas.tipo != None).group_by(models.Facturas.tipo).all()
    
    # 2. Get all categories from the directory
    categories_directory = db.query(models.Categoria).all()
    
    # Create a set of names already in the directory for easy lookup
    directory_names = {c.nombre for c in categories_directory}
    
    # Create a list of results starting with directory items
    final_list = []
    
    # Map counts for easy access
    counts_map = {r.nombre: r.count for r in usage}
    
    # Add directory categories
    for cat in categories_directory:
        final_list.append({
            "id": cat.id,
            "nombre": cat.nombre,
            "count": counts_map.get(cat.nombre, 0)
        })
    
    # Add any types found in Facturas that are NOT in the directory
    for r in usage:
        if r.nombre not in directory_names:
            final_list.append({
                "id": 0, # Virtual ID
                "nombre": r.nombre,
                "count": r.count
            })
    
    # Sort by frequency (count) descending, then by name
    final_list.sort(key=lambda x: (-x['count'], x['nombre']))
    
    # Return as CategoriaResponse objects
    # Note: id=0 is fine for frontend filtering as we only use 'nombre'
    return final_list

@router.post("/categorias", response_model=schemas.CategoriaResponse)
def create_categoria(categoria: schemas.CategoriaCreate, db: Session = Depends(get_db)):
    db_cat = models.Categoria(**categoria.model_dump())
    db.add(db_cat)
    db.commit()
    db.refresh(db_cat)
    return db_cat

@router.put("/categorias/{categoria_id}", response_model=schemas.CategoriaResponse)
def update_categoria(categoria_id: int, categoria: schemas.CategoriaCreate, db: Session = Depends(get_db)):
    db_cat = db.query(models.Categoria).filter(models.Categoria.id == categoria_id).first()
    if not db_cat:
        raise HTTPException(status_code=404, detail="Categoría no encontrada")
    db_cat.nombre = categoria.nombre
    db.commit()
    db.refresh(db_cat)
    return db_cat

@router.delete("/categorias/{categoria_id}")
def delete_categoria(categoria_id: int, db: Session = Depends(get_db)):
    cat = db.query(models.Categoria).filter(models.Categoria.id == categoria_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Categoría no encontrada")
    db.delete(cat)
    db.commit()
    return {"message": "Categoría eliminada"}

# Observaciones (Sugerencias)
@router.get("/observaciones", response_model=List[str])
def get_unique_observations(db: Session = Depends(get_db)):
    # Obtener todas las observaciones únicas que no estén vacías
    results = db.query(models.Facturas.observacion).filter(
        models.Facturas.observacion != None, 
        models.Facturas.observacion != ""
    ).distinct().all()
    return [r[0] for r in results if r[0]]
