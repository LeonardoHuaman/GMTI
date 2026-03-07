import React, { useEffect, useState, useCallback, Fragment } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { formatCurrency, cn } from "@/lib/utils";
import { 
  Plus, 
  Trash2, 
  Pencil, 
  Save, 
  ArrowLeft,
  CloudUpload,
  RefreshCw,
  LayoutGrid,
  CheckCircle2,
  AlertCircle,
  Wallet
} from "lucide-react";
import type { Rendicion, RendicionDetalle } from "@/types";

const RendicionDetallePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<Rendicion | null>(null);
  const [titulo, setTitulo] = useState("");
  const [editing, setEditing] = useState<Record<number, boolean>>({});
  const [editCache, setEditCache] = useState<Record<number, Partial<RendicionDetalle>>>({});
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [availableMovimientos, setAvailableMovimientos] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [nuevoIngreso, setNuevoIngreso] = useState({
    descripcion: "",
    monto: "",
    medio: "",
    responsable: "",
    movimiento_id: null as number | null
  });

  const [nuevoEgreso, setNuevoEgreso] = useState({
    descripcion: "",
    monto: "",
    medio: "",
    responsable: ""
  });

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const { data: rendicion } = await supabase
      .from('rendiciones_cuenta')
      .select('*, detalles:rendicion_detalles(*)')
      .eq('id', id)
      .single();

    if (rendicion) {
      setData(rendicion);
      setTitulo(rendicion.titulo);
    }
    setLoading(false);
    fetchAvailableMovimientos();
  }, [id]);

  const fetchAvailableMovimientos = async () => {
    try {
      // Get IDs already used in any rendition
      const { data: used } = await supabase
        .from('rendicion_detalles')
        .select('movimiento_id')
        .not('movimiento_id', 'is', null);
      
      const usedIds = used?.map(u => u.movimiento_id) || [];

      // Fetch "Ingreso" movements not yet used, excluding those already from renditions
      let query = supabase
        .from('movimientos')
        .select('*')
        .eq('tipo', 'Ingreso')
        .neq('categoria', 'rendicion');
      
      if (usedIds.length > 0) {
        query = query.not('id', 'in', `(${usedIds.join(',')})`);
      }

      const { data: movs } = await query;
      setAvailableMovimientos(movs || []);
    } catch (err) {
      console.error("Error fetching suggestions", err);
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  const saveTitulo = async () => {
    if (!id || titulo === data?.titulo) return;
    await supabase.from('rendiciones_cuenta').update({ titulo }).eq('id', id);
  };

  const startEdit = (f: RendicionDetalle) => {
    setEditing(prev => ({ ...prev, [f.id]: true }));
    setEditCache(prev => ({
      ...prev,
      [f.id]: {
        descripcion: f.descripcion,
        monto: f.monto,
        medio: f.medio,
        responsable: f.responsable,
      },
    }));
  };

  const saveEdit = async (idFila: number) => {
    const cache = editCache[idFila];
    if (!cache) return;

    await supabase.from('rendicion_detalles').update(cache).eq('id', idFila);
    setEditing(prev => ({ ...prev, [idFila]: false }));
    load();
  };

  const eliminarFila = async (idFila: number) => {
    if (!confirm("¿Eliminar fila?")) return;
    await supabase.from('rendicion_detalles').delete().eq('id', idFila);
    load();
  };

  const agregar = async (tipo: 'Ingreso' | 'Egreso') => {
    const payload = tipo === "Ingreso" ? nuevoIngreso : nuevoEgreso;
    if (!payload.descripcion || !payload.monto || !id) return;

    await supabase.from('rendicion_detalles').insert([{
      rendicion_id: parseInt(id),
      tipo,
      descripcion: payload.descripcion,
      monto: Number(payload.monto),
      medio: (payload as any).medio || "",
      responsable: (payload as any).responsable || "",
      movimiento_id: (payload as any).movimiento_id || null,
      es_sugerido: !!(payload as any).movimiento_id
    }]);

    load();
    if (tipo === "Ingreso") {
      setNuevoIngreso({ descripcion: "", monto: "", medio: "", responsable: "", movimiento_id: null });
    } else {
      setNuevoEgreso({ descripcion: "", monto: "", medio: "", responsable: "" });
    }
  };

  const syncMovimientos = async () => {
    if (!id) return;
    setActionLoading(true);
    const action = data?.publicada ? "actualizar_rendicion_publicada" : "publicar_rendicion";
    
    if (!confirm(`¿Deseas ${data?.publicada ? 'actualizar' : 'publicar'} los movimientos de esta rendición?`)) {
      setActionLoading(false);
      return;
    }

    try {
      const { data: result, error } = await supabase.rpc(action, { p_rendicion_id: parseInt(id) });
      if (error) throw error;
      
      const res = result as any;
      if (res.success) {
        alert(res.message);
        load();
      } else {
        alert(res.message);
      }
    } catch (err: any) {
      alert("Error al sincronizar: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
    </div>
  );

  if (!data) return <p className="text-center py-12 text-slate-500 font-bold uppercase tracking-widest">Rendición no encontrada</p>;

  const detalles = data.detalles || [];
  const ingresos = detalles.filter(d => d.tipo === "Ingreso");
  const egresos = detalles.filter(d => d.tipo === "Egreso");
  const totalIngresos = ingresos.reduce((s, i) => s + (Number(i.monto) || 0), 0);
  const totalEgresos = egresos.reduce((s, e) => s + (Number(e.monto) || 0), 0);
  const saldo = totalIngresos - totalEgresos;

  const renderTabla = (tipo: 'Ingreso' | 'Egreso', filas: RendicionDetalle[]) => (
    <div className="overflow-hidden">
      <datalist id="bancos-sugeridos">
        <option value="BCP" />
        <option value="SCOTIABANK" />
        <option value="INTERBANK" />
        <option value="BBVA" />
        <option value="EFECTIVO" />
      </datalist>
      <table className="w-full border-collapse">
        <thead className="bg-slate-50/50">
          <tr>
            <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Descripción</th>
            <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Medio</th>
            <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Responsable</th>
            <th className="w-32 text-right px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Monto (S/)</th>
            <th className="w-24 px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {filas.map((f) => {
            const cache = editCache[f.id] || {
              descripcion: f.descripcion,
              monto: f.monto,
              medio: f.medio,
              responsable: f.responsable,
            };
            const isEditing = !!editing[f.id];

            return (
              <Fragment key={f.id}>
                <tr className={cn(
                  "hover:bg-slate-50/30 transition-colors group",
                  isEditing && "bg-brand-primary/5"
                )}>
                  <td className="px-4 py-3">
                    <input
                      placeholder="Descripción"
                      className={cn(
                        "w-full bg-transparent font-bold outline-none transition-all min-w-[120px]",
                        isEditing ? "text-brand-primary border-b border-brand-primary/20" : "text-slate-700"
                      )}
                      disabled={!isEditing}
                      value={cache.descripcion}
                      onChange={(e) => setEditCache(ec => ({
                        ...ec,
                        [f.id]: { ...cache, descripcion: e.target.value },
                      }))}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      placeholder="Medio"
                      list="bancos-sugeridos"
                      className={cn(
                        "w-full bg-transparent font-bold outline-none transition-all min-w-[80px]",
                        isEditing ? "text-brand-primary border-b border-brand-primary/20" : "text-slate-600 appearance-none"
                      )}
                      disabled={!isEditing}
                      value={cache.medio || ""}
                      onChange={(e) => setEditCache(ec => ({
                        ...ec,
                        [f.id]: { ...cache, medio: e.target.value },
                      }))}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      placeholder="Responsable"
                      className={cn(
                        "w-full bg-transparent font-bold outline-none transition-all min-w-[100px]",
                        isEditing ? "text-brand-primary border-b border-brand-primary/20" : "text-slate-600"
                      )}
                      disabled={!isEditing}
                      value={cache.responsable || ""}
                      onChange={(e) => setEditCache(ec => ({
                        ...ec,
                        [f.id]: { ...cache, responsable: e.target.value },
                      }))}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <input
                      type="number"
                onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                      className={cn(
                        "w-full bg-transparent font-black text-right outline-none min-w-[80px]",
                        isEditing ? "text-brand-primary border-b border-brand-primary/20" : 
                        tipo === 'Ingreso' ? "text-emerald-600" : "text-rose-600"
                      )}
                      disabled={!isEditing}
                      value={cache.monto}
                      onChange={(e) => setEditCache(ec => ({
                        ...ec,
                        [f.id]: { ...cache, monto: Number(e.target.value) },
                      }))}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {!isEditing ? (
                        <button onClick={() => startEdit(f)} className="p-1.5 text-blue-400 hover:bg-blue-50 rounded-lg"><Pencil size={16} /></button>
                      ) : (
                        <button onClick={() => saveEdit(f.id)} className="p-1.5 text-emerald-400 hover:bg-emerald-50 rounded-lg"><Save size={16} /></button>
                      )}
                      <button onClick={() => eliminarFila(f.id)} className="p-1.5 text-rose-400 hover:bg-rose-50 rounded-lg"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              </Fragment>
            );
          })}
          {/* NUEVA FILA */}
          <tr className="bg-slate-50/30">
            <td className="px-4 py-4">
              <input
                placeholder="Nueva descripción..."
                className="w-full bg-transparent font-bold outline-none text-brand-primary border-b border-dashed border-brand-primary/30 min-w-[120px]"
                value={tipo === "Ingreso" ? nuevoIngreso.descripcion : nuevoEgreso.descripcion}
                onChange={(e) => tipo === "Ingreso"
                  ? setNuevoIngreso({ ...nuevoIngreso, descripcion: e.target.value })
                  : setNuevoEgreso({ ...nuevoEgreso, descripcion: e.target.value })
                }
              />
            </td>
            <td className="px-4 py-4">
              <input
                placeholder="Medio..."
                list="bancos-sugeridos"
                className="w-full bg-transparent font-bold outline-none text-brand-primary border-b border-dashed border-brand-primary/30 min-w-[80px]"
                value={tipo === "Ingreso" ? nuevoIngreso.medio : nuevoEgreso.medio}
                onChange={(e) => tipo === "Ingreso"
                  ? setNuevoIngreso({ ...nuevoIngreso, medio: e.target.value })
                  : setNuevoEgreso({ ...nuevoEgreso, medio: e.target.value })
                }
              />
            </td>
            <td className="px-4 py-4">
              <input
                placeholder="Responsable..."
                className="w-full bg-transparent font-bold outline-none text-brand-primary border-b border-dashed border-brand-primary/30 min-w-[100px]"
                value={tipo === "Ingreso" ? nuevoIngreso.responsable : nuevoEgreso.responsable}
                onChange={(e) => tipo === "Ingreso"
                  ? setNuevoIngreso({ ...nuevoIngreso, responsable: e.target.value })
                  : setNuevoEgreso({ ...nuevoEgreso, responsable: e.target.value })
                }
              />
            </td>
            <td className="px-4 py-4">
              <input
                type="number"
                onFocus={(e) => e.target.select()} onClick={(e) => (e.target as HTMLInputElement).select()}
                placeholder="0.00"
                className="w-full bg-transparent font-black text-right outline-none text-brand-primary border-b border-dashed border-brand-primary/30 min-w-[80px]"
                value={tipo === "Ingreso" ? nuevoIngreso.monto : nuevoEgreso.monto}
                onChange={(e) => tipo === "Ingreso"
                  ? setNuevoIngreso({ ...nuevoIngreso, monto: e.target.value })
                  : setNuevoEgreso({ ...nuevoEgreso, monto: e.target.value })
                }
              />
            </td>
            <td className="px-4 py-4 text-center">
              <button
                onClick={() => agregar(tipo)}
                className="p-2 bg-brand-primary text-white rounded-xl shadow-md shadow-brand-primary/20 hover:scale-110 transition-transform active:scale-95"
              >
                <Plus size={18} />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      
      {tipo === "Ingreso" && availableMovimientos.length > 0 && (
        <div className="p-4 bg-emerald-50/50 border-t border-emerald-100">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-2">
              <RefreshCw size={12} /> Sugerencias desde Caja (Sin rendir)
            </h4>
            <button 
              onClick={() => setShowSuggestions(!showSuggestions)}
              className="text-[10px] font-bold text-emerald-700 hover:underline"
            >
              {showSuggestions ? "Ocultar" : "Mostrar sugerencias"}
            </button>
          </div>
          
          {showSuggestions && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {availableMovimientos.map(m => (
                <button
                  key={m.id}
                  onClick={() => {
                    setNuevoIngreso(prev => ({ 
                        ...prev,
                        descripcion: m.concepto,
                        monto: m.monto.toString(),
                        medio: m.medio || "",
                        responsable: m.responsable || "",
                        movimiento_id: m.id 
                    }));
                  }}
                  className="flex items-center justify-between p-3 bg-white border border-emerald-100 rounded-xl hover:border-emerald-300 transition-all text-left group"
                >
                  <div className="overflow-hidden mr-2">
                    <p className="text-xs font-bold text-slate-900 truncate">{m.concepto}</p>
                    <p className="text-[9px] text-slate-500 font-medium">{m.medio} • {m.fecha}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-black text-emerald-600">{formatCurrency(m.monto)}</p>
                    <p className="text-[8px] font-black text-emerald-400 opacity-0 group-hover:opacity-100 uppercase tracking-tighter">Usar</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2.5 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-brand-primary transition-all">
            <ArrowLeft size={18} />
          </button>
          <div>
            <input
              className="text-2xl font-black text-slate-900 bg-transparent outline-none border-b border-transparent focus:border-brand-primary/20 transition-all w-full md:w-[400px]"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              onBlur={saveTitulo}
            />
            <div className="flex items-center gap-3 mt-1">
              <div className={cn(
                "px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-widest border",
                data.publicada ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-amber-50 text-amber-700 border-amber-100"
              )}>
                {data.publicada ? "Sincronizada con Caja" : "En Borrador"}
              </div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{data.fecha}</span>
            </div>
          </div>
        </div>
        <button 
          onClick={syncMovimientos}
          disabled={actionLoading}
          className={cn(
            "flex items-center justify-center gap-2 px-6 py-3 font-bold rounded-2xl transition-all shadow-lg active:scale-95 disabled:opacity-50",
            data.publicada 
              ? "bg-slate-900 text-white hover:bg-slate-800 shadow-slate-200" 
              : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-100"
          )}
        >
          {actionLoading ? <RefreshCw className="animate-spin" size={20} /> : data.publicada ? <RefreshCw size={20} /> : <CloudUpload size={20} />}
          {data.publicada ? "ACTUALIZAR EN CAJA" : "PUBLICAR EN MOVIMIENTOS"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
              <h3 className="font-black text-slate-900 text-xs uppercase tracking-widest">Sección de Ingresos</h3>
              <div className="flex items-center gap-2 text-emerald-600 font-black italic">
                {formatCurrency(totalIngresos)}
              </div>
            </div>
            {renderTabla("Ingreso", ingresos)}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
              <h3 className="font-black text-slate-900 text-xs uppercase tracking-widest">Sección de Egresos</h3>
              <div className="flex items-center gap-2 text-rose-600 font-black italic">
                {formatCurrency(totalEgresos)}
              </div>
            </div>
            {renderTabla("Egreso", egresos)}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-6">
          <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl shadow-slate-200 overflow-hidden relative group">
            <div className="relative z-10 flex flex-col items-center py-6">
              <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-md mb-4 border border-white/20">
                <Wallet className="text-white" size={32} />
              </div>
              <p className="text-slate-400 font-black uppercase tracking-[0.2em] text-[10px] mb-1">Balance Actual</p>
              <h2 className={cn(
                "text-5xl font-black tracking-tighter mb-4",
                saldo >= 0 ? "text-white" : "text-rose-400"
              )}>
                {formatCurrency(saldo)}
              </h2>
              <div className="flex items-center gap-2 text-xs font-bold px-3 py-1.5 bg-white/10 rounded-full border border-white/5">
                <LayoutGrid size={12} />
                ID: {data.id}
              </div>
            </div>
            <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-brand-primary/20 rounded-full blur-[80px] pointer-events-none group-hover:scale-125 transition-transform duration-700" />
            <div className="absolute bottom-[-20%] left-[-10%] w-48 h-48 bg-indigo-500/20 rounded-full blur-[60px] pointer-events-none group-hover:scale-125 transition-transform duration-700 delay-100" />
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
             <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
               <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><CheckCircle2 size={18} /></div>
               <div>
                  <h4 className="font-bold text-slate-900">Total Ingresos</h4>
                  <p className="text-2xl font-black text-emerald-600 tracking-tight">{formatCurrency(totalIngresos)}</p>
               </div>
             </div>
             <div className="flex items-center gap-3">
               <div className="p-2 bg-rose-50 text-rose-600 rounded-lg"><AlertCircle size={18} /></div>
               <div>
                  <h4 className="font-bold text-slate-900">Total Egresos</h4>
                  <p className="text-2xl font-black text-rose-600 tracking-tight">{formatCurrency(totalEgresos)}</p>
               </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RendicionDetallePage;
