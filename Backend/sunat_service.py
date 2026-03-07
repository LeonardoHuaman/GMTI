import requests
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from models import SunatConfig
import base64
import json

SUNAT_TOKEN_URL = "https://api-seguridad.sunat.gob.pe/v1/clientessol/{client_id}/oauth2/token/"

def get_auth_token(db: Session):
    config = db.query(SunatConfig).first()
    if not config:
        return None, "Configuración no encontrada"

    # Refresh if expired (simple check)
    if config.access_token and config.token_expires and config.token_expires > datetime.now():
        return config.access_token, None

    url = SUNAT_TOKEN_URL.format(client_id=config.client_id)
    payload = {
        'grant_type': 'password',
        'scope': 'https://api.sunat.gob.pe/v1/controltributario/sire/padron/padrontipo',
        'client_id': config.client_id,
        'client_secret': config.client_secret,
        'username': f"{config.ruc}{config.user_sol}",
        'password': config.pass_sol
    }
    
    try:
        response = requests.post(url, data=payload)
        if response.status_code == 200:
            data = response.json()
            token = data.get('access_token')
            expires_in = data.get('expires_in', 3600)
            
            config.access_token = token
            config.token_expires = datetime.now() + timedelta(seconds=expires_in - 60)
            db.commit()
            return token, None
        else:
            return None, f"Error SUNAT Auth: {response.text}"
    except Exception as e:
        return None, str(e)

def sync_sire_ventas(db: Session, periodo: str):
    """
    periodo: YYYYMM (ej: 202310)
    """
    token, err = get_auth_token(db)
    if err: return {"status": "error", "message": err}
    
    config = db.query(SunatConfig).first()
    # Endpoint SIRE (ejemplo de propuesta)
    url = f"https://api.sunat.gob.pe/v1/contribuyente/mivm/v1/ventas/rvierce/propuesta/{periodo}/comprobantes"
    
    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json'
    }
    
    try:
        # Nota: SIRE usa paginación y otros parámetros
        params = {"page": 1, "perPage": 100}
        response = requests.get(url, headers=headers, params=params)
        
        if response.status_code == 200:
            data = response.json()
            # Aquí procesaríamos data['registros'] y guardaríamos en control_administrativo
            return {"status": "success", "count": len(data.get('registros', [])), "message": "Datos obtenidos (Pendiente mapeo)"}
        else:
            return {"status": "error", "message": f"Error SIRE: {response.text}"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
