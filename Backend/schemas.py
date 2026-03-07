from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class UserCreate(BaseModel):
    username: str
    password: str
    fullname: str

class UserResponse(BaseModel):
    id: int
    username: str
    fullname: str

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class FacturaCreate(BaseModel):
    nro_comprobante: str
    fecha: datetime
    clasificacion: str
    estado: str
    nro_ord_serv_nc: Optional[str] = None
    nro_siaf: Optional[str] = None
    ruc: str
    cliente: str
    descripcion: str
    sub_total: float
    igv: float
    importe_total: float
    tipo: str
    comprobante_pago: Optional[bool] = None
    comprobante_detraccion: Optional[bool] = None
    informe: Optional[bool] = None
    guia: Optional[bool] = None
    orden_serv_compr: Optional[bool] = None
    cotizacion: Optional[bool] = None
    observacion: Optional[str] = None
    monto_comprobante: Optional[float] = None
    monto_detraccion: Optional[float] = None
    saldo: Optional[float] = None
    banco: Optional[str] = None
    fecha_abono: Optional[datetime] = None
    fecha_detraccion: Optional[datetime] = None
    fecha_nota_credito: Optional[datetime] = None
    file: Optional[str] = None

class FacturaUpdate(BaseModel):
    fecha: Optional[datetime] = None
    clasificacion: Optional[str] = None
    estado: Optional[str] = None
    nro_ord_serv_nc: Optional[str] = None
    nro_siaf: Optional[str] = None
    ruc: Optional[str] = None
    cliente: Optional[str] = None
    descripcion: Optional[str] = None
    sub_total: Optional[float] = None
    igv: Optional[float] = None
    importe_total: Optional[float] = None
    tipo: Optional[str] = None
    comprobante_pago: Optional[bool] = None
    comprobante_detraccion: Optional[bool] = None
    informe: Optional[bool] = None
    guia: Optional[bool] = None
    orden_serv_compr: Optional[bool] = None
    cotizacion: Optional[bool] = None
    observacion: Optional[str] = None
    monto_comprobante: Optional[float] = None
    monto_detraccion: Optional[float] = None
    saldo: Optional[float] = None
    banco: Optional[str] = None
    fecha_abono: Optional[datetime] = None
    fecha_detraccion: Optional[datetime] = None
    fecha_nota_credito: Optional[datetime] = None
    file: Optional[str] = None

class ClienteCreate(BaseModel):
    ruc_dni: str
    nombre: str

class ClienteResponse(ClienteCreate):
    id: int
    class Config:
        from_attributes = True

class BancoCreate(BaseModel):
    nombre: str

class BancoResponse(BancoCreate):
    id: int
    class Config:
        from_attributes = True

class TipoCreate(BaseModel):
    nombre: str

class TipoResponse(TipoCreate):
    id: int
    class Config:
        from_attributes = True

class CategoriaCreate(BaseModel):
    nombre: str

class CategoriaResponse(CategoriaCreate):
    id: int
    class Config:
        from_attributes = True
