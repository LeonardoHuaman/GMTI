export interface Factura {
  id?: number;
  nro_comprobante: string;
  fecha: string;
  clasificacion: string;
  estado: string;
  nro_ord_serv_nc?: string;
  nro_siaf?: string;
  ruc: string;
  cliente: string;
  descripcion: string;
  sub_total: number;
  igv: number;
  importe_total: number;
  tipo: string;
  comprobante_pago?: boolean;
  comprobante_detraccion?: boolean;
  informe?: boolean;
  guia?: boolean;
  orden_serv_compr?: boolean;
  cotizacion?: boolean;
  observacion?: string;
  monto_comprobante?: number;
  monto_detraccion?: number;
  saldo?: number;
  banco?: string;
  fecha_abono?: string;
  fecha_detraccion?: string;
  fecha_nota_credito?: string;
  file?: string;
}

export interface Movimiento {
  id: number;
  fecha: string;
  concepto: string;
  tipo: 'Ingreso' | 'Egreso';
  monto: number;
  medio: string;
  responsable: string;
  categoria: string;
  referencia_id?: number;
  created_at?: string;
}

export interface Deuda {
  id: number;
  acreedor: string;
  monto_original: number;
  interes: number;
  periodicidad: string;
  prioridad: 'Baja' | 'Media' | 'Alta';
  estado: 'activa' | 'pagada';
  created_at?: string;
}

export interface GastoFijo {
  id: number;
  nombre: string;
  descripcion: string;
  monto_base: number;
  dia_pago: number;
  periodicidad: string;
  estado: 'activo' | 'inactivo';
  created_at?: string;
}

export interface Inyeccion {
  id: number;
  fecha: string;
  proyecto: string;
  monto: number;
  created_at?: string;
}

export interface Rendicion {
  id: number;
  titulo: string;
  fecha: string;
  observacion?: string;
  publicada: boolean;
  detalles?: RendicionDetalle[];
  saldo?: number;
}

export interface RendicionDetalle {
  id: number;
  rendicion_id: number;
  tipo: 'Ingreso' | 'Egreso';
  descripcion: string;
  monto: number;
  medio?: string;
  responsable?: string;
}
