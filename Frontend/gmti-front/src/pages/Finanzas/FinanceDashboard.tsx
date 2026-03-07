import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { formatCurrency } from "@/lib/utils";
import { TrendingUp, TrendingDown, Wallet, AlertCircle, ArrowUpRight, ArrowDownRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Deuda, Movimiento } from "@/types";

const FinanceDashboard: React.FC = () => {
  const [stats, setStats] = useState({
    saldo: 0,
    ingresos: 0,
    egresos: 0,
    deudasPrioritarias: [] as Deuda[],
    recientes: [] as Movimiento[]
  });
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch ingresos and egresos from movimientos
      const { data: movimientos } = await supabase
        .from('movimientos')
        .select('*');

      const ingresos = movimientos?.filter(m => m.tipo === 'Ingreso').reduce((sum, m) => sum + Number(m.monto), 0) || 0;
      const egresos = movimientos?.filter(m => m.tipo === 'Egreso').reduce((sum, m) => sum + Number(m.monto), 0) || 0;
      
      const { data: deudas } = await supabase
        .from('deudas')
        .select('*')
        .eq('estado', 'activa')
        .eq('prioridad', 'Alta');

      const { data: recientes } = await supabase
        .from('movimientos')
        .select('*')
        .order('fecha', { ascending: false })
        .limit(5);

      setStats({
        saldo: ingresos - egresos,
        ingresos,
        egresos,
        deudasPrioritarias: deudas || [],
        recientes: recientes || []
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const cards = [
    {
      title: "Saldo Total",
      value: stats.saldo,
      icon: Wallet,
      color: "blue",
      description: "Balance neto disponible"
    },
    {
      title: "Total Ingresos",
      value: stats.ingresos,
      icon: TrendingUp,
      color: "emerald",
      description: "Acumulado histórico"
    },
    {
      title: "Total Egresos",
      value: stats.egresos,
      icon: TrendingDown,
      color: "rose",
      description: "Acumulado histórico"
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Control Financiero</h1>
          <p className="text-slate-500 font-medium">Resumen ejecutivo de finanzas internas</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map((card, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
            <div className="flex items-center justify-between mb-4">
              <div className={cn(
                "p-2.5 rounded-xl transition-colors",
                card.color === 'blue' ? "bg-blue-50 text-blue-600" :
                card.color === 'emerald' ? "bg-emerald-50 text-emerald-600" :
                "bg-rose-50 text-rose-600"
              )}>
                <card.icon size={22} />
              </div>
              <div className={cn(
                "px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider",
                card.color === 'blue' ? "bg-blue-100/50 text-blue-700" :
                card.color === 'emerald' ? "bg-emerald-100/50 text-emerald-700" :
                "bg-rose-100/50 text-rose-700"
              )}>
                {card.color === 'emerald' ? <ArrowUpRight size={12} className="inline mr-1" /> : 
                 card.color === 'rose' ? <ArrowDownRight size={12} className="inline mr-1" /> : null}
                Real-time
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1">{card.title}</p>
              <h3 className="text-3xl font-black text-slate-900 tracking-tight">
                {formatCurrency(card.value)}
              </h3>
              <p className="mt-2 text-xs text-slate-500 font-medium">{card.description}</p>
            </div>
            <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500 opacity-50" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Deudas Prioritarias */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-rose-100 text-rose-600 rounded-lg">
                <AlertCircle size={18} />
              </div>
              <h3 className="font-bold text-slate-900">Deudas Prioritarias (Alta)</h3>
            </div>
          </div>
          <div className="p-2 flex-1">
            {stats.deudasPrioritarias.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-12 text-slate-400">
                <p className="text-sm font-medium">No hay deudas urgentes pendientes</p>
              </div>
            ) : (
              <div className="space-y-1">
                {stats.deudasPrioritarias.map(d => (
                  <div key={d.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                    <div>
                      <p className="font-bold text-slate-900">{d.acreedor}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{d.periodicidad}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-rose-600">{formatCurrency(d.monto_original)}</p>
                      <p className="text-[10px] text-slate-400 font-medium italic">Interés: {d.interes}%</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Movimientos Recientes */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                <Clock size={18} />
              </div>
              <h3 className="font-bold text-slate-900">Movimientos Recientes</h3>
            </div>
          </div>
          <div className="p-2 flex-1">
            {stats.recientes.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-12 text-slate-400">
                <p className="text-sm font-medium">No hay movimientos registrados</p>
              </div>
            ) : (
              <div className="space-y-1">
                {stats.recientes.map(m => (
                  <div key={m.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "p-2 rounded-lg",
                        m.tipo === 'Ingreso' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                      )}>
                        {m.tipo === 'Ingreso' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-sm line-clamp-1">{m.concepto}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{m.fecha}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={cn(
                        "font-black text-sm",
                        m.tipo === 'Ingreso' ? "text-emerald-600" : "text-rose-600"
                      )}>
                        {m.tipo === 'Ingreso' ? '+' : '-'}{formatCurrency(m.monto)}
                      </p>
                      <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest">{m.medio}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FinanceDashboard;
