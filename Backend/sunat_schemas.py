from pydantic import BaseModel
from typing import Optional

class SunatConfigSchema(BaseModel):
    client_id: str
    client_secret: str
    ruc: str
    user_sol: str
    pass_sol: str

class SyncRequest(BaseModel):
    periodo: str # YYYYMM
