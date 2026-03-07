from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
import models
import sunat_service
import sunat_schemas
from typing import List

router = APIRouter(prefix="/sunat", tags=["SUNAT"])

@router.get("/config")
def get_sunat_config(db: Session = Depends(get_db)):
    config = db.query(models.SunatConfig).first()
    if not config:
        return {}
    return config

@router.post("/config")
def update_sunat_config(config: sunat_schemas.SunatConfigSchema, db: Session = Depends(get_db)):
    db_config = db.query(models.SunatConfig).first()
    if not db_config:
        db_config = models.SunatConfig(id="default", **config.model_dump())
        db.add(db_config)
    else:
        for key, value in config.model_dump().items():
            setattr(db_config, key, value)
    db.commit()
    db.refresh(db_config)
    return db_config

@router.post("/sync")
def sync_sunat(req: sunat_schemas.SyncRequest, db: Session = Depends(get_db)):
    result = sunat_service.sync_sire_ventas(db, req.periodo)
    if result["status"] == "error":
        raise HTTPException(status_code=400, detail=result["message"])
    return result
