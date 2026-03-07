import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { formatCurrency, cn } from "@/lib/utils";
import { 
  Plus, 
  Pencil, 
  CreditCard, 
  ArrowRight
} from "lucide-react";
import type { Deuda } from "@/types";

const Deudas: React.FC = () => {
  const [data, setData] = useState<Deuda[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedDeuda, setSelectedDeuda] = useState<Deuda | null>(null);

  const [form, setForm] = useState({
    acreedor: "",
    monto_original: "",
    interes: "0",
    periodicidad: "Pago único",
    prioridad: "Media" as 'Baja' | 'Media' | 'Alta',
    estado: "activa" as 'activa' | 'pagada'
  });

  const [payForm, setPayForm] = useState({
    monto: "",
    interes_pagado: "0",
    fecha: new Date().toISOString().split('T')[0],
    medio: "BCP",
    observacion: ""
  });

  const fetchDeudas = useCallback(async () => {
    setLoading(true);
    const { data: result } = await supabase.from('deudas').select('*').order('created_at', { ascending: false });
    setData(result || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDeudas();
  }, [fetchDeudas]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { 
      ...form, 
      monto_original: Number(form.monto_original), 
      interes: Number(form.interes) 
    };

    if (editingId) {
      await supabase.from('deudas').update(payload).eq('id', editingId);
    } else {
      await supabase.from('deudas').insert([payload]);
    }
    setIsModalOpen(false);
    resetForm();
    fetchDeudas();
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeuda) return;

    const payload = {
      deuda_id: selectedDeuda.id,
      ...payForm,
      monto: Number(payForm.monto),
      interes_pagado: Number(payForm.interes_pagado)
    };

    // This insert will trigger the movement creation in the backend (Postgres Trigger)
    const { error } = await supabase.from('pagos_deuda').insert([payload]);
    
    if (!error) {
      setIsPayModalOpen(false);
      setPayForm({
        monto: "",
        interes_pagado: "0",
        fecha: new Date().toISOString().split('T')[0],
        medio: "BCP",
        observacion: ""
      });
      fetchDeudas();
    }
  };

  const resetForm = () => {
    setForm({
      acreedor: "",
      monto_original: "",
      interes: "0",
      periodicidad: "Pago único",
      prioridad: "Media",
      estado: "activa"
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Control de Deudas</h1>
          <p className="text-slate-500 font-medium">Gestión de obligaciones y compromisos de pago</p>
        </div>
        <button 
          onClick={() => { resetForm(); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white font-bold rounded-xl shadow-lg hover:bg-slate-800 transition-all active:scale-95"
        >
          <Plus size={20} />
          NUEVA DEUDA
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          Array(3).fill(0).map((_, i) => (
            <div key={i} className="bg-white p-6 rounded-2xl border border-slate-100 animate-pulse">
              <div className="h-4 bg-slate-100 rounded w-1/2 mb-4"></div>
              <div className="h-8 bg-slate-100 rounded mb-4"></div>
              <div className="h-4 bg-slate-100 rounded w-3/4"></div>
            </div>
          ))
        ) : data.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300">
            <CreditCard className="mx-auto text-slate-300 mb-4" size={48} />
            <p className="text-slate-500 font-bold uppercase tracking-widest text-sm">No hay deudas registradas</p>
          </div>
        ) : (
          data.map((d) => (
            <div key={d.id} className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden relative group">
              <div className={cn(
                "absolute top-0 left-0 w-1.5 h-full",
                d.prioridad === 'Alta' ? "bg-rose-500" : d.prioridad === 'Media' ? "bg-amber-500" : "bg-blue-500"
              )} />
              
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-black text-slate-900 tracking-tight">{d.acreedor}</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{d.periodicidad}</p>
                  </div>
                  <div className={cn(
                    "px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest",
                    d.estado === 'activa' ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"
                  )}>
                    {d.estado}
                  </div>
                </div>

                <div className="mb-6">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Monto Pendiente</p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-slate-900 tracking-tighter">{formatCurrency(d.monto_original)}</span>
                    <span className="text-xs font-bold text-rose-500">+{d.interes}% int.</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-6">
                  <div className={cn(
                    "px-2 py-1 rounded-md text-[9px] font-bold uppercase",
                    d.prioridad === 'Alta' ? "bg-rose-50 text-rose-600" : "bg-slate-50 text-slate-600"
                  )}>
                    Prioridad {d.prioridad}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => { setSelectedDeuda(d); setPayForm({...payForm, monto: d.monto_original.toString()}); setIsPayModalOpen(true); }}
                    className="flex-1 bg-brand-primary text-white py-2.5 rounded-xl font-bold text-xs hover:bg-brand-accent transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowRight size={14} />
                    PAGAR
                  </button>
                  <button 
                    onClick={() => { setForm({
                      acreedor: d.acreedor,
                      monto_original: d.monto_original.toString(),
                      interes: d.interes.toString(),
                      periodicidad: d.periodicidad,
                      prioridad: d.prioridad,
                      estado: d.estado
                    }); setEditingId(d.id); setIsModalOpen(true); }}
                    className="p-2.5 bg-slate-50 text-slate-400 hover:text-brand-primary hover:bg-brand-primary/5 rounded-xl transition-all"
                  >
                    <Pencil size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* MODAL DEUDA */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                {editingId ? "Editar Deuda" : "Nueva Obligación"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Acreedor / Entidad</label>
                <input 
                  type="text" required
                  placeholder="Ej: Banco BCP, Préstamo socio..."
                  value={form.acreedor}
                  onChange={e => setForm({...form, acreedor: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-brand-primary/20 transition-all"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Monto Original</label>
                  <input 
                    type="number" required
                    onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                    placeholder="0.00"
                    value={form.monto_original}
                    onChange={e => setForm({...form, monto_original: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Interés (%)</label>
                  <input 
                    type="number"
                    onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                    value={form.interes}
                    onChange={e => setForm({...form, interes: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Prioridad</label>
                  <select 
                    value={form.prioridad}
                    onChange={e => setForm({...form, prioridad: e.target.value as any})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  >
                    <option>Baja</option>
                    <option>Media</option>
                    <option>Alta</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Estado</label>
                  <select 
                    value={form.estado}
                    onChange={e => setForm({...form, estado: e.target.value as any})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  >
                    <option value="activa">Activa</option>
                    <option value="pagada">Pagada</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl mt-4">
                {editingId ? "GUARDAR CAMBIOS" : "REGISTRAR DEUDA"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PAGO */}
      {isPayModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">Registrar Pago</h2>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Acreedor: {selectedDeuda?.acreedor}</p>
              </div>
              <button onClick={() => setIsPayModalOpen(false)}>
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            <form onSubmit={handlePay} className="p-8 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Monto Capital</label>
                  <input 
                    type="number" required
                    onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                    value={payForm.monto}
                    onChange={e => setPayForm({...payForm, monto: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Interés Pagado</label>
                  <input 
                    type="number"
                    onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                    value={payForm.interes_pagado}
                    onChange={e => setPayForm({...payForm, interes_pagado: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha</label>
                  <input 
                    type="date" required
                    value={payForm.fecha}
                    onChange={e => setPayForm({...payForm, fecha: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Medio</label>
                  <select 
                    value={payForm.medio}
                    onChange={e => setPayForm({...payForm, medio: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  >
                    <option>BCP</option>
                    <option>SCOTIABANK</option>
                    <option>EFECTIVO</option>
                    <option>OTROS</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Observación</label>
                <textarea 
                  value={payForm.observacion}
                  onChange={e => setPayForm({...payForm, observacion: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium h-24"
                />
              </div>
              <button type="submit" className="w-full py-4 bg-brand-primary text-white font-black rounded-2xl shadow-lg shadow-brand-primary/20 mt-4 uppercase tracking-widest text-xs">
                Sincronizar Pago con Movimientos
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Deudas;
