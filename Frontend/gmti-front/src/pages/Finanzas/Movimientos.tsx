import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { formatCurrency, cn } from "@/lib/utils";
import { 
  Plus, 
  Pencil, 
  Trash2, 
  Search, 
  Calendar,
  User,
  LayoutGrid,
  ExternalLink
} from "lucide-react";
import type { Movimiento, Deuda, GastoFijo } from "@/types";
import { useNavigate } from "react-router-dom";

const Movimientos: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<Movimiento[]>([]);
  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [gastosFijos, setGastosFijos] = useState<GastoFijo[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<'Todos' | 'Ingreso' | 'Egreso'>('Todos');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    fecha: new Date().toISOString().split('T')[0],
    concepto: "",
    tipo: 'Ingreso' as 'Ingreso' | 'Egreso',
    monto: "",
    medio: "BCP",
    responsable: ""
  });

  const fetchMovimientos = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from('movimientos').select('*');
      
      if (typeFilter !== 'Todos') {
        query = query.eq('tipo', typeFilter);
      }
      
      if (searchTerm) {
        query = query.or(`concepto.ilike.%${searchTerm}%,responsable.ilike.%${searchTerm}%,medio.ilike.%${searchTerm}%`);
      }

      const { data: result } = await query.order('fecha', { ascending: false });
      setData(result || []);
    } catch (error) {
      console.error("Error fetching movimientos:", error);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, typeFilter]);

  useEffect(() => {
    fetchMovimientos();
    // Pre-fetch suggestions
    supabase.from('deudas').select('*').then(({ data }) => setDeudas(data || []));
    supabase.from('gastos_fijos').select('*').then(({ data }) => setGastosFijos(data || []));
  }, [fetchMovimientos]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { 
      ...form, 
      monto: Number(form.monto), 
      categoria: "manual" 
    };

    try {
      if (editingId) {
        await supabase.from('movimientos').update(payload).eq('id', editingId);
      } else {
        await supabase.from('movimientos').insert([payload]);
      }
      setIsModalOpen(false);
      resetForm();
      fetchMovimientos();
    } catch (error) {
      console.error("Error saving movimiento:", error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Eliminar este movimiento?")) return;
    const { error } = await supabase.from('movimientos').delete().eq('id', id);
    if (error) {
        console.error("Error deleting:", error);
        alert("No se pudo eliminar el movimiento: " + error.message);
    } else {
        fetchMovimientos();
    }
  };

  const resetForm = () => {
    setForm({
      fecha: new Date().toISOString().split('T')[0],
      concepto: "",
      tipo: 'Ingreso',
      monto: "",
      medio: "BCP",
      responsable: ""
    });
    setEditingId(null);
  };

  const openEdit = (m: Movimiento) => {
    setForm({
      fecha: m.fecha,
      concepto: m.concepto,
      tipo: m.tipo,
      monto: m.monto.toString(),
      medio: m.medio,
      responsable: m.responsable
    });
    setEditingId(m.id);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Movimientos de Caja</h1>
          <p className="text-slate-500 font-medium">Gestión integral de ingresos y egresos internos</p>
        </div>
        <button 
          onClick={() => { resetForm(); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg shadow-brand-primary/20 hover:bg-brand-accent transition-all active:scale-95"
        >
          <Plus size={20} />
          NUEVO MOVIMIENTO
        </button>
      </div>

      {/* FILTROS */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-6 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Buscar por concepto, responsable o medio..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <select 
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm font-bold text-slate-700"
          >
            <option value="Todos">Todos los tipos</option>
            <option value="Ingreso">Solo Ingresos</option>
            <option value="Egreso">Solo Egresos</option>
          </select>
        </div>
      </div>

      {/* TABLA */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Fecha</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Concepto</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Tipo</th>
              <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Monto</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Medio</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Responsable</th>
              <th className="px-6 py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary mx-auto"></div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-500 font-medium">
                  No se encontraron movimientos
                </td>
              </tr>
            ) : (
              data.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="text-slate-400" size={14} />
                      <span className="text-sm font-bold text-slate-600">{m.fecha}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {m.categoria === 'rendicion' && (
                        <div className="p-1 bg-indigo-50 text-indigo-600 rounded" title="De Rendición">
                          <LayoutGrid size={12} />
                        </div>
                      )}
                      <span className="text-sm font-bold text-slate-900 line-clamp-1">{m.concepto}</span>
                      {m.categoria === 'rendicion' && (
                        <button 
                          onClick={() => navigate(`/finanzas/rendiciones/${m.referencia_id}`)}
                          className="text-indigo-400 hover:text-indigo-600 transition-colors"
                        >
                          <ExternalLink size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider",
                      m.tipo === 'Ingreso' ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                    )}>
                      {m.tipo}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className={cn(
                      "text-sm font-black italic",
                      m.tipo === 'Ingreso' ? "text-emerald-600" : "text-rose-600"
                    )}>
                      {m.tipo === 'Ingreso' ? '+' : '-'}{formatCurrency(m.monto)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-[10px] font-black text-slate-500 bg-slate-100 px-2 py-1 rounded uppercase tracking-widest">{m.medio}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <User className="text-slate-400" size={14} />
                      <span className="text-sm font-medium text-slate-600">{m.responsable}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <button 
                        onClick={() => openEdit(m)}
                        className="p-2 text-blue-400 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-all"
                        title="Editar"
                      >
                        <Pencil size={18} />
                      </button>
                      <button 
                        onClick={() => handleDelete(m.id)}
                        className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all"
                        title="Eliminar"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                  {editingId ? "Editar Movimiento" : "Nuevo Movimiento"}
                </h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Registro de caja</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-8 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha</label>
                  <input 
                    type="date" 
                    required
                    value={form.fecha}
                    onChange={e => setForm({...form, fecha: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Tipo</label>
                  <div className="flex p-1 bg-slate-100 rounded-xl">
                    {(['Ingreso', 'Egreso'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setForm({...form, tipo: t})}
                        className={cn(
                          "flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all",
                          form.tipo === t ? "bg-white text-brand-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Conceptos Sugeridos</label>
                <select 
                  onChange={(e) => setForm({ ...form, concepto: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold text-slate-600"
                >
                  <option value="">Personalizado...</option>
                  <optgroup label="DEUDAS">
                    {deudas.map(d => (
                      <option key={`d-${d.id}`} value={`Pago deuda acreedor: ${d.acreedor}`}>
                        Pago a {d.acreedor}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="GASTOS FIJOS">
                    {gastosFijos.map(g => (
                      <option key={`g-${g.id}`} value={`Pago ${g.descripcion.toLowerCase()}: ${g.nombre}`}>
                        {g.nombre} ({g.descripcion})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Monto (S/)</label>
                <input 
                  type="number" 
                  onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()} 
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={form.monto}
                  onChange={e => setForm({...form, monto: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xl focus:ring-2 focus:ring-brand-primary/20 transition-all font-black text-slate-900 placeholder:text-slate-300"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Descripción / Concepto</label>
                <input 
                  type="text" 
                  required
                  placeholder="Ej: Pago de alquiler oficina"
                  value={form.concepto}
                  onChange={e => setForm({...form, concepto: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Medio de Pago</label>
                  <select 
                    value={form.medio}
                    onChange={e => setForm({...form, medio: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  >
                    <option>BCP</option>
                    <option>SCOTIABANK</option>
                    <option>INTERBANK</option>
                    <option>BBVA</option>
                    <option>EFECTIVO</option>
                    <option>OTROS</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Responsable</label>
                  <input 
                    type="text" 
                    placeholder="Nombre"
                    value={form.responsable}
                    onChange={e => setForm({...form, responsable: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                </div>
              </div>

              <button 
                type="submit"
                className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-xl shadow-slate-200 transition-all active:scale-[0.98] mt-4"
              >
                {editingId ? "GUARDAR CAMBIOS" : "REGISTRAR MOVIMIENTO"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Movimientos;
