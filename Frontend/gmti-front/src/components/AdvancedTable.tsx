import React from 'react';
import { 
  Check, 
  X, 
  Minus, 
  Trash2, 
  Eye,
  Calendar
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Factura } from '@/types';

interface DataTableProps {
  data: Factura[];
  total: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  type: 'SERVICIO' | 'VENTA' | 'ANULADO';
  onUpdate: (id: string, field: keyof Factura, value: any) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onRowClick?: (item: Factura) => void;
  isLoading: boolean;
}

export const AdvancedTable: React.FC<DataTableProps> = ({ 
  data, 
  total,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  type, 
  onUpdate, 
  onDelete, 
  onRowClick,
  isLoading 
}) => {

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(val || 0);

  const totalPages = Math.ceil(total / pageSize);

  const StatusBadge = ({ status }: { status: string }) => {
    const variants: Record<string, string> = {
      COBRADO: "bg-emerald-100 text-emerald-700 border-emerald-200",
      "POR COBRAR": "bg-amber-100 text-amber-700 border-amber-200",
      ANULADO: "bg-red-100 text-red-700 border-red-200",
      DEFAULT: "bg-brand-primary/10 text-brand-primary border-brand-primary/20"
    };
    return (
      <span className={cn(
        "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border",
        variants[status] || variants.DEFAULT
      )}>
        {status}
      </span>
    );
  };

  const ToggleButton = ({ id, field, value }: { id: string, field: keyof Factura, value: any }) => {
    const handleClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      const next: Record<string, any> = { null: true, true: false, false: null };
      const current = value === null || value === undefined ? "null" : value.toString();
      onUpdate(id, field, next[current]);
    };

    return (
      <button 
        onClick={handleClick}
        className={cn(
          "w-8 h-8 rounded-lg flex items-center justify-center transition-all border shadow-sm",
          value === true ? "bg-emerald-500 border-emerald-600 text-white" :
          value === false ? "bg-red-500 border-red-600 text-white" :
          "bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300"
        )}
      >
        {value === true ? <Check size={14} strokeWidth={3} /> : value === false ? <X size={14} strokeWidth={3} /> : <Minus size={14} />}
      </button>
    );
  };

  const InlineInput = ({ id, field, value, className, type = "text" }: { id: string, field: keyof Factura, value: any, className?: string, type?: string }) => {
    return (
      <input 
        type={type}
        onClick={(e) => e.stopPropagation()}
        defaultValue={value || ""}
        onBlur={(e) => {
          e.stopPropagation();
          if (e.target.value !== value?.toString()) {
            onUpdate(id, field, type === 'number' ? parseFloat(e.target.value) : e.target.value);
          }
        }}
        className={cn(
          "bg-white border border-slate-200 rounded-lg px-2 py-1 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all w-full shadow-sm",
          className
        )}
      />
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-brand-surface rounded-2xl border border-slate-200 border-dashed">
        <div className="w-10 h-10 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin mb-4" />
        <p className="text-slate-500 font-medium">Procesando registros...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-brand-surface shadow-sm text-slate-900">
        <table className="w-full text-left border-collapse min-w-[1200px]">
          <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">
            <tr>
              <th className="px-6 py-4">Información Base</th>
              <th className="px-6 py-4">Gestión Administrativa</th>
              <th className="px-6 py-4">Checklist de Control</th>
              <th className="px-6 py-4">Montos y Estados</th>
              <th className="px-6 py-4">Fechas de Pago</th>
              <th className="px-6 py-4 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {data.map((item) => (
              <tr 
                key={item.nro_comprobante} 
                onClick={() => onRowClick?.(item)}
                className={cn(
                  "hover:bg-slate-50/50 transition-colors group",
                  onRowClick && "cursor-pointer"
                )}
              >
                {/* Información Base */}
                <td className="px-6 py-5 align-top">
                  <div className="flex flex-col gap-1">
                    <span className="text-slate-900 text-sm font-bold">{item.nro_comprobante}</span>
                    <span className="text-slate-500 text-[12px] flex items-center gap-1.5 font-normal">
                      <Calendar size={12} /> {item.fecha ? new Date(item.fecha).toLocaleDateString() : 'N/A'}
                    </span>
                    <StatusBadge status={item.estado} />
                  </div>
                </td>

                {/* Gestión Administrativa */}
                <td className="px-6 py-5">
                  <div className="flex flex-col gap-3 max-w-[200px]">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500 uppercase tracking-wider">
                         {type === 'SERVICIO' ? 'Nro Servicio' : 'Orden Compra'}
                      </label>
                      <InlineInput id={item.nro_comprobante} field="nro_ord_serv_nc" value={item.nro_ord_serv_nc} />
                    </div>
                    {type === 'SERVICIO' && (
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-500 uppercase tracking-wider">Nro SIAF</label>
                        <InlineInput id={item.nro_comprobante} field="nro_siaf" value={item.nro_siaf} />
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500 uppercase tracking-wider">Observación</label>
                      <InlineInput id={item.nro_comprobante} field="observacion" value={item.observacion} />
                    </div>
                  </div>
                </td>

                {/* Checklist de Control */}
                <td className="px-6 py-5">
                  <div className="flex flex-wrap gap-4 items-center">
                    <div className="flex flex-col items-center gap-1.5">
                      <label className="text-[9px] text-slate-500 uppercase">Comp.</label>
                      <ToggleButton id={item.nro_comprobante} field="comprobante_pago" value={item.comprobante_pago} />
                    </div>
                    <div className="flex flex-col items-center gap-1.5">
                      <label className="text-[9px] text-slate-500 uppercase">Detr.</label>
                      <ToggleButton id={item.nro_comprobante} field="comprobante_detraccion" value={item.comprobante_detraccion} />
                    </div>
                    <div className="flex flex-col items-center gap-1.5">
                      <label className="text-[9px] text-slate-500 uppercase">{type === 'SERVICIO' ? 'Orden' : 'Guía'}</label>
                      <ToggleButton id={item.nro_comprobante} field={type === 'SERVICIO' ? 'orden_serv_compr' : 'guia'} value={type === 'SERVICIO' ? item.orden_serv_compr : item.guia} />
                    </div>
                  </div>
                </td>

                {/* Montos y Estados */}
                <td className="px-6 py-5">
                  <div className="flex flex-col gap-3 min-w-[140px]">
                    <div className="flex justify-between items-center group/m">
                       <span className="text-[11px] text-slate-500 group-hover/m:text-slate-400">Total:</span>
                       <span className="text-sm font-bold text-slate-900">{formatCurrency(item.importe_total)}</span>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500 uppercase">Pagado</label>
                      <InlineInput id={item.nro_comprobante} field="monto_comprobante" value={item.monto_comprobante} type="number" />
                    </div>
                    <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-500 uppercase">Saldo:</span>
                      <span className={cn(
                        "text-sm font-black",
                        (item.saldo || 0) > 0 ? "text-amber-600" : "text-emerald-600"
                      )}>
                        {formatCurrency(item.saldo || 0)}
                      </span>
                    </div>
                  </div>
                </td>

                {/* Fechas de Pago */}
                <td className="px-6 py-5">
                  <div className="flex flex-col gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500 uppercase">Abono</label>
                      <InlineInput id={item.nro_comprobante} field="fecha_abono" value={item.fecha_abono?.toString().split('T')[0]} type="date" className="w-[140px]" />
                    </div>
                    {type === 'SERVICIO' && (
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-500 uppercase">Detracción</label>
                        <InlineInput id={item.nro_comprobante} field="fecha_detraccion" value={item.fecha_detraccion?.toString().split('T')[0]} type="date" className="w-[140px]" />
                      </div>
                    )}
                  </div>
                </td>

                {/* Acciones */}
                <td className="px-6 py-5 text-center">
                  <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onRowClick?.(item);
                      }}
                      className="p-2 text-slate-400 hover:text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-all" 
                      title="Ver Detalles"
                    >
                      <Eye size={18} />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.nro_comprobante);
                      }}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" 
                      title="Eliminar"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-2 px-1">
        <div className="flex items-center gap-3 text-sm text-slate-500 font-medium">
          <span>Mostrar</span>
          <select 
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="bg-white border border-slate-200 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-all cursor-pointer shadow-sm"
          >
            {[10, 20, 50, 100].map(size => (
              <option key={size} value={size}>{size} filas</option>
            ))}
          </select>
          <span className="text-slate-400">Total: {total} registros</span>
        </div>

        <div className="flex items-center gap-2">
          <button 
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="p-2 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          
          <div className="flex items-center gap-1.5">
            {[...Array(Math.min(5, totalPages))].map((_, i) => {
              let pageNum = currentPage;
              if (totalPages <= 5) pageNum = i + 1;
              else if (currentPage <= 3) pageNum = i + 1;
              else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
              else pageNum = currentPage - 2 + i;

              if (pageNum > 0 && pageNum <= totalPages) {
                return (
                  <button 
                    key={pageNum}
                    onClick={() => onPageChange(pageNum)}
                    className={cn(
                      "w-9 h-9 rounded-lg text-sm font-bold transition-all shadow-sm",
                      currentPage === pageNum ? "bg-brand-primary text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    {pageNum}
                  </button>
                );
              }
              return null;
            })}
          </div>

          <button 
            disabled={currentPage === totalPages || totalPages === 0}
            onClick={() => onPageChange(currentPage + 1)}
            className="p-2 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
};
