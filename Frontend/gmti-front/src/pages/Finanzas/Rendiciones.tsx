import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { formatCurrency, cn } from "@/lib/utils";
import { 
  Plus, 
  Trash2, 
  CheckCircle2,
  Clock,
  ChevronRight
} from "lucide-react";
import type { Rendicion } from "@/types";
import { useNavigate } from "react-router-dom";

const Rendiciones: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<Rendicion[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    titulo: "",
    fecha: new Date().toISOString().split('T')[0],
    observacion: ""
  });

  const fetchRendiciones = useCallback(async () => {
    setLoading(true);
    // Fetch rendiciones and calculate saldo manually since it's a list
    const { data: rendiciones } = await supabase
      .from('rendiciones_cuenta')
      .select('*, rendicion_detalles(monto, tipo)')
      .order('fecha', { ascending: false });

    if (rendiciones) {
      const mapped = rendiciones.map((r: any) => {
        const ingresos = r.rendicion_detalles.filter((d: any) => d.tipo === 'Ingreso').reduce((s: number, d: any) => s + Number(d.monto), 0);
        const egresos = r.rendicion_detalles.filter((d: any) => d.tipo === 'Egreso').reduce((s: number, d: any) => s + Number(d.monto), 0);
        return {
          ...r,
          saldo: ingresos - egresos
        };
      });
      setData(mapped);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchRendiciones();
  }, [fetchRendiciones]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data: result, error } = await supabase.from('rendiciones_cuenta').insert([form]).select().single();
    if (result && !error) {
      navigate(`/finanzas/rendiciones/${result.id}`);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Eliminar esta rendición y todos sus detalles?")) return;
    await supabase.from('rendiciones_cuenta').delete().eq('id', id);
    fetchRendiciones();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Rendición de Cuentas</h1>
          <p className="text-slate-500 font-medium">Control modular de flujos por proyectos o periodos</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg hover:bg-brand-accent transition-all active:scale-95"
        >
          <Plus size={20} />
          CREAR RENDICIÓN
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full border-collapse min-w-[600px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Estado</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Título</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Fecha Propuesta</th>
              <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Balance (S/)</th>
              <th className="px-6 py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 text-sm">
            {loading ? (
              Array(3).fill(0).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-16"></div></td>
                  <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-32"></div></td>
                  <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-16"></div></td>
                  <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-20 ml-auto"></div></td>
                  <td className="px-6 py-4"></td>
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-500 font-medium italic">
                  No hay rendiciones pendientes
                </td>
              </tr>
            ) : (
              data.map((r) => (
                <tr 
                  key={r.id} 
                  className="hover:bg-slate-50/50 transition-all cursor-pointer group"
                  onClick={() => navigate(`/finanzas/rendiciones/${r.id}`)}
                >
                  <td className="px-6 py-4">
                    {r.publicada ? (
                      <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-[10px] uppercase">
                        <CheckCircle2 size={14} /> Sincronizada
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-amber-500 font-bold text-[10px] uppercase">
                        <Clock size={14} /> Borrador
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900">{r.titulo}</p>
                    <p className="text-[10px] font-medium text-slate-400">{r.observacion || "Sin observación"}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-bold text-slate-600">{r.fecha}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className={cn(
                      "font-black text-lg tracking-tight",
                      (r.saldo || 0) >= 0 ? "text-slate-900" : "text-rose-600"
                    )}>
                      {formatCurrency(r.saldo || 0)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-3 translate-x-4 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all">
                      <button 
                         onClick={(e) => { e.stopPropagation(); handleDelete(r.id); }}
                         className="p-2 text-rose-400 hover:bg-rose-50 rounded-lg transition-all"
                      >
                        <Trash2 size={18} />
                      </button>
                      <ChevronRight size={20} className="text-slate-300" />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL CREAR */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Nueva Rendición</h2>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Abre un nuevo modulo de control</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Título de la Carpeta</label>
                <input 
                  type="text" required
                  placeholder="Ej: Operación Mina - Enero 2024"
                  value={form.titulo}
                  onChange={e => setForm({...form, titulo: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-brand-primary/20 transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha de Referencia</label>
                <input 
                  type="date" required
                  value={form.fecha}
                  onChange={e => setForm({...form, fecha: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Observación Corta</label>
                <input 
                  type="text" 
                  placeholder="Detalles adicionales..."
                  value={form.observacion}
                  onChange={e => setForm({...form, observacion: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium"
                />
              </div>
              <button 
                type="submit"
                className="w-full py-4 bg-brand-primary text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-brand-primary/20 transition-all active:scale-[0.98] mt-4"
              >
                CREAR Y EMPEZAR A CARGAR
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Rendiciones;
