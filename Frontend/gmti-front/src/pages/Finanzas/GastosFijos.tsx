import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { formatCurrency, cn } from "@/lib/utils";
import { 
  Plus, 
  Pencil, 
  Building2,
  Calendar,
  CheckCircle2,
  Trash2
} from "lucide-react";
import type { GastoFijo } from "@/types";

const GastosFijos: React.FC = () => {
  const [data, setData] = useState<GastoFijo[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedGasto, setSelectedGasto] = useState<GastoFijo | null>(null);

  const [form, setForm] = useState({
    nombre: "",
    descripcion: "SERVICIO", // PLANILLA | SERVICIO | OTROS
    monto_base: "",
    dia_pago: "1",
    periodicidad: "Mensual",
    estado: "activo" as 'activo' | 'inactivo'
  });

  const [payForm, setPayForm] = useState({
    monto: "",
    fecha: new Date().toISOString().split('T')[0],
    medio: "BCP",
    observacion: ""
  });

  const fetchGastos = useCallback(async () => {
    setLoading(true);
    const { data: result } = await supabase.from('gastos_fijos').select('*').order('dia_pago', { ascending: true });
    setData(result || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchGastos();
  }, [fetchGastos]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { 
      ...form, 
      monto_base: Number(form.monto_base), 
      dia_pago: Number(form.dia_pago)
    };

    if (editingId) {
      await supabase.from('gastos_fijos').update(payload).eq('id', editingId);
    } else {
      await supabase.from('gastos_fijos').insert([payload]);
    }
    setIsModalOpen(false);
    resetForm();
    fetchGastos();
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGasto) return;

    const payload = {
      gasto_fijo_id: selectedGasto.id,
      ...payForm,
      monto: Number(payForm.monto)
    };

    const { error } = await supabase.from('pagos_gasto_fijo').insert([payload]);
    
    if (!error) {
      setIsPayModalOpen(false);
      setPayForm({
        monto: "",
        fecha: new Date().toISOString().split('T')[0],
        medio: "BCP",
        observacion: ""
      });
      fetchGastos();
    }
  };

  const resetForm = () => {
    setForm({
      nombre: "",
      descripcion: "SERVICIO",
      monto_base: "",
      dia_pago: "1",
      periodicidad: "Mensual",
      estado: "activo"
    });
    setEditingId(null);
  };

  const handleDeleteGasto = async (id: number) => {
    if (window.confirm("¿Estás seguro de que deseas eliminar este costo fijo? ¡Esta acción no se puede deshacer!")) {
      const { error } = await supabase.from('gastos_fijos').delete().eq('id', id);
      if (!error) {
        fetchGastos();
      } else {
        alert("Hubo un error al eliminar el registro.");
      }
    }
  };


  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Costos Fijos</h1>
          <p className="text-slate-500 font-medium">Planificación de costos operativos recurrentes</p>
        </div>
        <button 
          onClick={() => { resetForm(); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg hover:bg-indigo-700 transition-all active:scale-95"
        >
          <Plus size={20} />
          NUEVO COSTO FIJO
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          Array(3).fill(0).map((_, i) => (
            <div key={i} className="bg-white p-6 rounded-2xl border border-slate-100 animate-pulse">
              <div className="h-4 bg-slate-100 rounded w-1/3 mb-4"></div>
              <div className="h-6 bg-slate-100 rounded mb-4"></div>
              <div className="h-4 bg-slate-100 rounded w-full"></div>
            </div>
          ))
        ) : data.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300">
            <Building2 className="mx-auto text-slate-300 mb-4" size={48} />
            <p className="text-slate-500 font-bold uppercase tracking-widest text-sm">No hay costos fijos configurados</p>
          </div>
        ) : (
          data.map((g) => (
            <div key={g.id} className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden relative group">
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest mb-1 inline-block",
                      g.descripcion === 'PLANILLA' ? "bg-blue-100 text-blue-700" : 
                      g.descripcion === 'SERVICIO' ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-700"
                    )}>
                      {g.descripcion}
                    </span>
                    <h3 className="text-lg font-black text-slate-900 tracking-tight">{g.nombre}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Día de Pago</p>
                    <div className="flex items-center justify-end gap-1 font-black text-brand-primary">
                      <Calendar size={14} />
                      {g.dia_pago}
                    </div>
                  </div>
                </div>

                <div className="mb-6">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Monto Base</p>
                  <p className="text-3xl font-black text-slate-900 tracking-tighter">{formatCurrency(g.monto_base)}</p>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => { setSelectedGasto(g); setPayForm({...payForm, monto: g.monto_base.toString()}); setIsPayModalOpen(true); }}
                    className="flex-1 bg-indigo-600 text-white py-2.5 rounded-xl font-bold text-xs hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 shadow-md shadow-indigo-100"
                  >
                    <CheckCircle2 size={14} />
                    REGISTRAR PAGO
                  </button>
                  <button 
                    onClick={() => { setForm({
                      nombre: g.nombre,
                      descripcion: g.descripcion,
                      monto_base: g.monto_base.toString(),
                      dia_pago: g.dia_pago.toString(),
                      periodicidad: g.periodicidad,
                      estado: g.estado
                    }); setEditingId(g.id); setIsModalOpen(true); }}
                    className="p-2.5 bg-slate-50 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                    title="Editar Costo Fijo"
                  >
                    <Pencil size={18} />
                  </button>
                  <button 
                    onClick={() => handleDeleteGasto(g.id)}
                    className="p-2.5 bg-slate-50 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                    title="Eliminar Costo Fijo"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* MODAL CONFIG */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                {editingId ? "Editar Costo" : "Configurar Costo"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Nombre / Concepto</label>
                <input 
                  type="text" required
                  placeholder="Ej: Alquiler Local, Internet, Planilla Enero..."
                  value={form.nombre}
                  onChange={e => setForm({...form, nombre: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-brand-primary/20 transition-all"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Clasificación</label>
                  <select 
                    value={form.descripcion}
                    onChange={e => setForm({...form, descripcion: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  >
                    <option>PLANILLA</option>
                    <option>SERVICIO</option>
                    <option>OTROS</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Monto Base</label>
                  <input 
                    type="number" required
                    onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                    placeholder="0.00"
                    value={form.monto_base}
                    onChange={e => setForm({...form, monto_base: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Día Estimado (1-31)</label>
                  <input 
                    type="number" min="1" max="31" required
                    onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                    value={form.dia_pago}
                    onChange={e => setForm({...form, dia_pago: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Estado</label>
                  <select 
                    value={form.estado}
                    onChange={e => setForm({...form, estado: e.target.value as any})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                  >
                    <option value="activo">Activo</option>
                    <option value="inactivo">Inactivo</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl mt-4 uppercase tracking-widest text-xs">
                {editingId ? "GUARDAR CAMBIOS" : "GUARDAR CONFIGURACIÓN"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PAGO */}
      {isPayModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="px-8 py-6 bg-indigo-600 text-white flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight">Efectuar Pago</h2>
                <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-200">{selectedGasto?.nombre}</p>
              </div>
              <button onClick={() => setIsPayModalOpen(false)}>
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            <form onSubmit={handlePay} className="p-8 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Monto a Pagar</label>
                <input 
                  type="number" required
                  onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                  value={payForm.monto}
                  onChange={e => setPayForm({...payForm, monto: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-2xl font-black"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha de Pago</label>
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
                    <option>BBVA</option>
                    <option>EFECTIVO</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Observación</label>
                <textarea 
                  value={payForm.observacion}
                  onChange={e => setPayForm({...payForm, observacion: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm h-24"
                />
              </div>
              <button type="submit" className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl shadow-lg mt-4 uppercase tracking-widest text-xs">
                Confirmar y Registrar Movimiento
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GastosFijos;
