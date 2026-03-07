from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, Text
from database import Base, engine
from datetime import datetime

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    fullname = Column(String)

class Facturas(Base):
    __tablename__ = "control_administrativo"
    __table_args__ = {'schema': 'gmti'}
    
    nro_comprobante = Column(String, primary_key=True)
    fecha = Column(DateTime)
    clasificacion = Column(String)
    estado = Column(String)
    nro_ord_serv_nc = Column(String)
    nro_siaf = Column(String)
    ruc = Column(String)
    cliente = Column(String)
    descripcion = Column(String)
    sub_total = Column(Float)
    igv = Column(Float)
    importe_total = Column(Float)
    tipo = Column(String)
    comprobante_pago = Column(Boolean)
    comprobante_detraccion = Column(Boolean)
    informe = Column(Boolean)
    guia = Column(Boolean)
    orden_serv_compr = Column(Boolean)
    cotizacion = Column(Boolean)
    observacion = Column(String)
    monto_comprobante = Column(Float)
    monto_detraccion = Column(Float)
    saldo = Column(Float)
    banco = Column(String)
    fecha_abono = Column(DateTime)
    fecha_detraccion = Column(DateTime)
    fecha_nota_credito = Column(DateTime)
    file = Column(String)

class Cliente(Base):
    __tablename__ = "clientes"
    __table_args__ = {'schema': 'gmti'}
    
    id = Column(Integer, primary_key=True, index=True)
    ruc_dni = Column(String, unique=True, index=True)
    nombre = Column(String, index=True)

class Banco(Base):
    __tablename__ = "bancos"
    __table_args__ = {'schema': 'gmti'}
    
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String, unique=True)

class Categoria(Base):
    __tablename__ = "categorias"
    __table_args__ = {'schema': 'gmti'}
    
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String, unique=True)

class TipoComprobante(Base):
    __tablename__ = "tipos_comprobante"
    __table_args__ = {'schema': 'gmti'}
    
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String, unique=True) # e.g., SERVICIO, VENTA, ANULADO

class SunatConfig(Base):
    __tablename__ = "sunat_config"
    __table_args__ = {'schema': 'gmti'}

    id = Column(String, primary_key=True, default="default")
    client_id = Column(String, nullable=False)
    client_secret = Column(String, nullable=False)
    ruc = Column(String, nullable=False)
    user_sol = Column(String, nullable=False)
    pass_sol = Column(String, nullable=False)
    access_token = Column(Text, nullable=True)
    token_expires = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)

# Create tables
def create_tables():
    from database import engine
    Base.metadata.create_all(bind=engine)
