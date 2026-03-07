import React, { useState, useEffect } from "react";
import { Save, Ban, FileText, Hash, Calendar, CheckCircle, Clock, Settings, Trash2, Wallet } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { Factura } from "@/types";

interface FacturaEditFormProps {
  factura: Factura;
  onSuccess: () => void;
  onCancel: () => void;
  isNew?: boolean;
}

const FacturaEditForm: React.FC<FacturaEditFormProps> = ({ factura, onSuccess, onCancel, isNew = false }) => {
  const [formData, setFormData] = useState<Factura>(factura);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });
  const [metadata, setMetadata] = useState({
    clientes: [] as any[],
    bancos: [] as any[],
    tipos: [] as any[],
    categorias: [] as any[],
    observaciones: [] as string[]
  });

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [cli, ban, cat, obs] = await Promise.all([
          supabase.from('clientes').select('*'),
          supabase.from('bancos').select('*'),
          supabase.from('categorias').select('*'),
          supabase.from('control_administrativo').select('observacion')
        ]);

        const uniqueObs = Array.from(new Set(obs.data?.map(o => o.observacion).filter(Boolean) || []));

        setMetadata({
          clientes: cli.data || [],
          bancos: ban.data || [],
          tipos: [], // Deprecated or simplified
          categorias: cat.data || [],
          observaciones: uniqueObs as string[]
        });
      } catch (err) {
        console.error("Error fetching metadata", err);
      }
    };
    fetchMetadata();
  }, []);

  useEffect(() => {
    setFormData(factura);
  }, [factura]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const val = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    
    setFormData(prev => {
      const updated = { ...prev, [name]: val };
      
      // If client changes, try to sync RUC
      if (name === "cliente") {
        const selected = metadata.clientes.find(c => c.nombre === value);
        if (selected) {
          updated.ruc = selected.ruc_dni;
        }
      }
      
      // If RUC changes, try to sync client name
      if (name === "ruc") {
        const selected = metadata.clientes.find(c => c.ruc_dni === value);
        if (selected) {
          updated.cliente = selected.nombre;
        }
      }
      
      return updated;
    });
  };

  const handleNumericChange = (name: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    
    setFormData(prev => {
      const updated = { ...prev, [name]: numValue };
      
      // Auto-calculate IGV and Total if sub_total changes
      if (name === "sub_total") {
        updated.igv = parseFloat((numValue * 0.18).toFixed(2));
        updated.importe_total = parseFloat((numValue + updated.igv).toFixed(2));
      }
      
      // Recalculate Total if IGV is manually changed
      if (name === "igv") {
        updated.importe_total = parseFloat(((updated.sub_total || 0) + numValue).toFixed(2));
      }

      // Recalculate Saldo if components of total or payments change
      if (["sub_total", "igv", "importe_total", "monto_comprobante", "monto_detraccion"].includes(name)) {
        updated.saldo = parseFloat((updated.importe_total - (updated.monto_comprobante || 0) - (updated.monto_detraccion || 0)).toFixed(2));
      }
      
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...formData };
      delete (payload as any).id; // Remove if exists

      if (isNew) {
        const { error: insertError } = await supabase.from('control_administrativo').insert([payload]);
        if (insertError) throw insertError;
        setMessage({ text: "Factura registrada correctamente", type: "success" });
      } else {
        const { error: updateError } = await supabase.from('control_administrativo').update(payload).eq('nro_comprobante', factura.nro_comprobante);
        if (updateError) throw updateError;
        setMessage({ text: "Factura actualizada correctamente", type: "success" });
      }
      setTimeout(onSuccess, 1000);
    } catch (err: any) {
      console.error(err);
      setMessage({ 
        text: err.message || "Error al procesar la factura", 
        type: "error" 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("¿Está seguro de eliminar esta factura definitivamente?")) return;
    setLoading(true);
    try {
      const { error: deleteError } = await supabase.from('control_administrativo').delete().eq('nro_comprobante', factura.nro_comprobante);
      if (deleteError) throw deleteError;
      setMessage({ text: "Factura eliminada correctamente", type: "success" });
      setTimeout(onSuccess, 1000);
    } catch (err: any) {
      setMessage({ text: err.message || "Error al eliminar la factura", type: "error" });
      setLoading(false);
    }
  };

  const handleAnular = () => {
    setFormData(prev => ({
      ...prev,
      estado: "ANULADO",
      fecha: undefined as any,
      fecha_nota_credito: new Date().toISOString().split('T')[0],
      nro_siaf: "", 
      nro_ord_serv_nc: "", 
      observacion: "",
      sub_total: 0,
      igv: 0,
      importe_total: 0,
      saldo: 0,
      monto_comprobante: 0,
      monto_detraccion: 0,
      fecha_abono: undefined as any,
      fecha_detraccion: undefined as any,
      banco_detraccion: undefined,
      banco: undefined,
      comprobante_pago: false,
      comprobante_detraccion: false,
      informe: false,
      guia: false,
      orden_serv_compr: false,
      cotizacion: false
    }));
  };

  const handleRegisterFinance = async () => {
    // Validation
    if (!formData.fecha_abono || !formData.monto_comprobante || !formData.banco) {
      setMessage({ 
        text: "Para pasar a finanzas es obligatorio llenar: Fecha de Abono, Monto de Abono y Banco.", 
        type: "error" 
      });
      return;
    }

    setLoading(true);
    try {
      const payload = {
        fecha: formData.fecha_abono,
        concepto: formData.descripcion || `Factura ${formData.nro_comprobante} - ${formData.cliente}`,
        tipo: 'Ingreso',
        monto: formData.monto_comprobante,
        medio: formData.banco,
        responsable: formData.cliente,
        categoria: 'factura',
        referencia_id: (factura as any).id
      };

      const { error } = await supabase.from('movimientos').insert([payload]);
      if (error) throw error;

      setMessage({ text: "Registrado en control financiero exitosamente", type: "success" });
    } catch (err: any) {
      console.error(err);
      setMessage({ text: "Error al registrar: " + err.message, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const formatDateForInput = (dateStr?: string) => {
    if (!dateStr) return "";
    return dateStr.split("T")[0];
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-slate-900">
        {/* Header Info */}
        <div className="md:col-span-3 flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
          <div className="flex items-center gap-3">
            <div className={cn(
              "p-2 rounded-lg",
              formData.estado === "ANULADO" ? "bg-red-100 text-red-700" :
              formData.clasificacion === "SERVICIO" ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700"
            )}>
              <FileText size={20} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Comprobante</p>
              <h4 className="font-bold text-slate-900">{formData.nro_comprobante}</h4>
            </div>
          </div>
          <div className="flex gap-2">
            <span className={cn(
              "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-tight border shadow-xs whitespace-nowrap",
              formData.estado === "COBRADO" ? "bg-emerald-50 text-emerald-600 border-emerald-200" :
              formData.estado === "ANULADO" ? "bg-red-50 text-red-600 border-red-200" :
              "bg-amber-50 text-amber-600 border-amber-200"
            )}>
              {formData.estado}
            </span>
            <span className="px-3 py-1 rounded-lg text-[10px] font-black bg-slate-100 text-slate-600 uppercase tracking-tight border border-slate-200 shadow-xs">
              {formData.clasificacion}
            </span>
          </div>
        </div>

        {/* Row 1: Basic Info */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha Emisión</label>
          <div className="relative">
            <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="date" 
              name="fecha"
              value={formatDateForInput(formData.fecha)}
              onChange={handleChange}
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">RUC Cliente</label>
          <div className="relative group">
            <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-primary" />
            <input 
              type="text" 
              name="ruc"
              value={formData.ruc}
              onChange={handleChange}
              list="ruc-options"
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none font-mono"
            />
            <datalist id="ruc-options">
              {metadata.clientes.map(c => <option key={c.id} value={c.ruc_dni}>{c.nombre}</option>)}
            </datalist>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Clasificación</label>
          <select 
            name="clasificacion"
            value={formData.clasificacion}
            onChange={handleChange}
            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none font-bold text-brand-primary"
          >
            <option value="SERVICIO">SERVICIO</option>
            <option value="VENTA">VENTA</option>
          </select>
        </div>

        {/* Row 2: Tracking Info - SIAF hidden for Anulados */}
        {formData.estado !== "ANULADO" && (
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Número SIAF</label>
                <div className="relative">
                    <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input 
                        type="text" 
                        name="nro_siaf"
                        value={formData.nro_siaf || ""}
                        onChange={handleChange}
                        placeholder="000000"
                        className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none font-mono"
                    />
                </div>
            </div>
        )}

        <div className={cn("space-y-1", formData.estado === "ANULADO" ? "md:col-span-2" : "")}>
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">
            {formData.estado === "ANULADO" ? "Nro Nota de Crédito / NC" : "Nro Orden / Servicio"}
          </label>
          <div className="relative">
            {formData.estado === "ANULADO" ? (
                <Ban size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-red-500" />
            ) : (
                <Settings size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            )}
            <input 
              type="text" 
              name="nro_ord_serv_nc"
              value={formData.nro_ord_serv_nc || ""}
              onChange={handleChange}
              placeholder={formData.estado === "ANULADO" ? "NC01-..." : "OS-..."}
              className={cn(
                "w-full pl-9 pr-4 py-2.5 bg-white border rounded-xl text-sm outline-none font-mono",
                formData.estado === "ANULADO" ? "border-red-200 font-bold text-red-600 focus:ring-2 focus:ring-red-500/20" : "border-slate-200 focus:ring-2 focus:ring-brand-primary/20"
              )}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Estado</label>
          <select 
            name="estado"
            value={formData.estado}
            onChange={handleChange}
            className={cn(
                "w-full px-4 py-2.5 border rounded-xl text-sm outline-none font-black",
                formData.estado === "ANULADO" ? "bg-red-50 border-red-200 text-red-600" : "bg-white border-slate-200"
            )}
          >
            <option value="POR COBRAR">POR COBRAR</option>
            <option value="COBRADO">COBRADO</option>
            <option value="ANULADO">ANULADO</option>
          </select>
        </div>

        {/* Razón Social */}
        <div className="md:col-span-3 space-y-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Razón Social / Cliente</label>
          <input 
            type="text" 
            name="cliente"
            value={formData.cliente}
            onChange={handleChange}
            list="cliente-options"
            className="w-full px-4 py-2.5 bg-brand-primary/5 border border-brand-primary/20 rounded-xl text-sm font-bold text-slate-900 outline-none"
          />
        </div>

        {/* Category & Description */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Tipo / Categoría</label>
          <input 
            type="text" 
            name="tipo"
            value={formData.tipo || ""}
            onChange={handleChange}
            list="categoria-options"
            className="w-full px-4 py-2.5 bg-emerald-50 border border-emerald-100 rounded-xl text-sm outline-none font-bold text-emerald-700"
          />
          <datalist id="categoria-options">
            {metadata.categorias.map((c: any) => (
              <option key={c.id} value={c.nombre} />
            ))}
          </datalist>
        </div>

        <div className="md:col-span-2 space-y-1">
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Descripción del Servicio</label>
          <textarea 
            name="descripcion"
            value={formData.descripcion || ""}
            onChange={handleChange}
            rows={1}
            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none resize-none"
          />
        </div>

        {/* NC Date only for Anulados */}
        {formData.estado === "ANULADO" && (
          <div className="md:col-span-1 space-y-1 animate-in slide-in-from-top-2">
              <label className="text-[10px] font-bold text-red-600 uppercase ml-1">Fecha Nota Crédito</label>
              <div className="relative">
                  <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-red-400" />
                  <input 
                    type="date" 
                    name="fecha_nota_credito"
                    value={formatDateForInput(formData.fecha_nota_credito)}
                    onChange={handleChange}
                    className="w-full pl-9 pr-4 py-2.5 bg-red-50 border border-red-200 rounded-xl text-sm font-bold text-red-700 outline-none"
                  />
              </div>
          </div>
        )}

        {/* --- AMOUNTS --- */}
        <div className="md:col-span-3 grid grid-cols-3 gap-4 border-t border-slate-100 pt-4">
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Sub Total</label>
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">S/</span>
                    <input 
                        type="number" 
                        onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                        value={formData.sub_total}
                        onChange={(e) => handleNumericChange("sub_total", e.target.value)}
                        readOnly={formData.estado === "ANULADO"}
                        className={cn(
                            "w-full pl-9 pr-4 py-2.5 border rounded-xl text-sm outline-none font-bold",
                            formData.estado === "ANULADO" ? "bg-slate-100 text-slate-400 border-slate-200" : "bg-white border-slate-200"
                        )}
                    />
                </div>
            </div>
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">IGV (18%)</label>
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">S/</span>
                    <input 
                        type="number" 
                        onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                        value={formData.igv}
                        onChange={(e) => handleNumericChange("igv", e.target.value)}
                        readOnly={formData.estado === "ANULADO"}
                        className={cn(
                            "w-full pl-9 pr-4 py-2.5 border rounded-xl text-sm outline-none",
                            formData.estado === "ANULADO" ? "bg-slate-100 text-slate-400 border-slate-200" : "bg-slate-50 border-slate-200"
                        )}
                    />
                </div>
            </div>
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Total</label>
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">S/</span>
                    <input 
                        type="number" 
                        onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                        value={formData.importe_total}
                        onChange={(e) => handleNumericChange("importe_total", e.target.value)}
                        readOnly={formData.estado === "ANULADO"}
                        className={cn(
                            "w-full pl-9 pr-4 py-2.5 border rounded-xl text-sm outline-none font-black",
                            formData.estado === "ANULADO" ? "bg-slate-100 text-slate-400 border-slate-200" : "bg-brand-primary/5 text-brand-primary border-brand-primary/20"
                        )}
                    />
                </div>
            </div>
        </div>

        {/* HIDE Checkboxes for Anulado */}
        {formData.estado !== "ANULADO" && (
            <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-6 gap-3 p-3 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                {[
                    { label: "C. Pago", name: "comprobante_pago" },
                    { label: "Detracción", name: "comprobante_detraccion" },
                    { label: "Informe", name: "informe" },
                    { label: "Guía", name: "guia" },
                    { label: "O/S", name: "orden_serv_compr" },
                    { label: "Cotización", name: "cotizacion" },
                ].map((check) => (
                    <label key={check.name} className="flex items-center gap-2 cursor-pointer group">
                    <input 
                        type="checkbox" 
                        name={check.name}
                        checked={(formData as any)[check.name] || false}
                        onChange={handleChange}
                        className="w-4 h-4 rounded border-slate-300 text-brand-primary focus:ring-brand-primary/20"
                    />
                    <span className="text-[10px] font-bold text-slate-600 group-hover:text-brand-primary transition-colors">{check.label}</span>
                    </label>
                ))}
            </div>
        )}

        {/* Payment Tracking - ONLY for non-anulados */}
        {formData.estado !== "ANULADO" && (
            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5 bg-slate-100 rounded-2xl border border-slate-200">
                <div className="md:col-span-2 lg:col-span-3 pb-2 border-b border-slate-200 mb-2">
                    <h5 className="text-[11px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        Seguimiento de Pagos & Conciliación
                    </h5>
                </div>

                {/* Abono Section */}
                <div className="space-y-3 p-4 bg-white rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-12 h-12 bg-emerald-50 rounded-bl-full -mr-6 -mt-6"></div>
                    <p className="text-[9px] font-black text-emerald-600 uppercase tracking-tighter flex items-center gap-2">
                        <CheckCircle size={10} /> 1. Abono / Depósito
                    </p>
                    <div className="space-y-2">
                        <div className="relative">
                            <Calendar size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="date" 
                                name="fecha_abono"
                                value={formatDateForInput(formData.fecha_abono)}
                                onChange={handleChange}
                                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                        </div>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">S/</span>
                            <input 
                                type="number" 
                                step="0.01"
                                onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                                name="monto_comprobante"
                                value={formData.monto_comprobante || 0}
                                onChange={(e) => handleNumericChange("monto_comprobante", e.target.value)}
                                className="w-full pl-8 pr-3 py-2 bg-emerald-50 border border-emerald-100 rounded-lg text-xs font-bold text-emerald-700 outline-none"
                                placeholder="Monto Abono"
                            />
                        </div>
                        <div className="relative">
                            <select 
                                name="banco"
                                value={formData.banco || ""}
                                onChange={handleChange}
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500/20"
                            >
                                <option value="">Seleccionar Banco</option>
                                {metadata.bancos.map((b: any) => (
                                    <option key={b.id} value={b.nombre}>{b.nombre}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Detracción Section */}
                <div className="space-y-3 p-4 bg-white rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-12 h-12 bg-amber-50 rounded-bl-full -mr-6 -mt-6"></div>
                    <p className="text-[9px] font-black text-amber-600 uppercase tracking-tighter flex items-center gap-2">
                        <Clock size={10} /> 2. Detracción
                    </p>
                    <div className="space-y-2">
                        <div className="relative">
                            <Calendar size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="date" 
                                name="fecha_detraccion"
                                value={formatDateForInput(formData.fecha_detraccion)}
                                onChange={handleChange}
                                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-amber-500/20"
                            />
                        </div>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">S/</span>
                            <input 
                                type="number" 
                                step="0.01"
                                onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                                name="monto_detraccion"
                                value={formData.monto_detraccion || 0}
                                onChange={(e) => handleNumericChange("monto_detraccion", e.target.value)}
                                className="w-full pl-8 pr-3 py-2 bg-amber-50 border border-amber-100 rounded-lg text-xs font-bold text-amber-700 outline-none"
                                placeholder="Monto Detracción"
                            />
                        </div>
                    </div>
                </div>

                {/* Saldo Section */}
                <div className="p-4 bg-white rounded-xl border-2 border-slate-200 shadow-md flex flex-col justify-center relative overflow-hidden">
                    <div className={cn(
                        "absolute top-0 left-0 w-1.5 h-full",
                        (formData.saldo || 0) > 0 ? "bg-red-500" : "bg-emerald-500"
                    )}></div>
                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-tighter mb-2 ml-2">3. Saldo Pendiente</p>
                    <div className="relative ml-2">
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 text-lg font-black text-slate-300">S/</span>
                        <div className={cn(
                            "w-full pl-8 pr-4 py-3 rounded-lg text-3xl font-black outline-none",
                            (formData.saldo || 0) > 0 ? "text-red-600" : "text-emerald-600"
                        )}>
                            {(formData.saldo || 0).toFixed(2)}
                        </div>
                    </div>
                </div>
            </div>
        )}

        <div className={cn("space-y-1", formData.estado === "ANULADO" ? "md:col-span-2" : "md:col-span-3")}>
          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Observaciones</label>
          <input 
            type="text"
            name="observacion"
            list="suggestions-obs"
            value={formData.observacion || ""}
            onChange={handleChange}
            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none"
            placeholder="Añadir notas internas..."
          />
          <datalist id="suggestions-obs">
            {metadata.observaciones.map((obs, i) => (
              <option key={i} value={obs} />
            ))}
          </datalist>
        </div>
      </div>

      {message.text && (
        <div className={cn(
          "p-3 rounded-xl text-sm font-bold animate-in zoom-in-95",
          message.type === "success" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
        )}>
          {message.text}
        </div>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
        <div className="flex gap-2">
          {!isNew && (
            <>
              {formData.estado !== "ANULADO" && (
                <>
                  <button 
                    type="button"
                    onClick={handleRegisterFinance}
                    className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20 text-xs"
                  >
                    <Wallet size={16} />
                    PASAR A FINANZAS
                  </button>
                  <button 
                    type="button"
                    onClick={handleAnular}
                    className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 text-amber-600 font-bold rounded-xl hover:bg-amber-100 transition-all border border-amber-200 text-xs"
                  >
                    <Ban size={16} />
                    ANULAR
                  </button>
                </>
              )}
              <button 
                type="button"
                onClick={handleDelete}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-600 font-bold rounded-xl hover:bg-red-100 transition-all border border-red-200 text-xs"
              >
                <Trash2 size={16} />
                ELIMINAR
              </button>
            </>
          )}
        </div>
        
        <div className="flex gap-3">
          <button 
            type="button"
            onClick={onCancel}
            className="px-6 py-2.5 text-slate-500 font-bold hover:text-slate-700 transition-colors"
          >
            Cancelar
          </button>
          <button 
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-8 py-2.5 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 shadow-lg shadow-slate-900/20 transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? <Loader2 size={18} /> : <Save size={18} />}
            GUARDAR CAMBIOS
          </button>
        </div>
      </div>
    </form>
  );
};

const Loader2 = ({ size, className }: { size: number, className?: string }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
);

export default FacturaEditForm;
