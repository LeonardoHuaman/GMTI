import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import {
  Package,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRightLeft,
  Users,
  BoxesIcon,
  TrendingUp,
  MapPin,
} from 'lucide-react';

interface Summary {
  total_assets: number;
  disponible: number;
  alquilado: number;
  mantenimiento: number;
  dañado: number;
  retirado: number;
  active_rentals: number;
  late_rentals: number;
  low_stock_items: number;
}

interface RecentMovement {
  movement_id: string;
  movement_type: string;
  from_location: string | null;
  to_location: string | null;
  previous_status: string | null;
  new_status: string | null;
  notes: string | null;
  created_at: string;
}

interface LateRental {
  id: string;
  rental_number: string;
  asset_code: string;
  product_name: string;
  client_name: string;
  expected_return_date: string;
}

const MOVEMENT_LABELS: Record<string, { label: string; color: string }> = {
  transfer: { label: 'Transferencia', color: 'bg-blue-50 text-blue-700' },
  rental: { label: 'Alquiler', color: 'bg-amber-50 text-amber-700' },
  return: { label: 'Devolución', color: 'bg-emerald-50 text-emerald-700' },
  maintenance: { label: 'Mantenimiento', color: 'bg-orange-50 text-orange-700' },
  retirement: { label: 'Retiro', color: 'bg-slate-100 text-slate-600' },
  damage: { label: 'Daño', color: 'bg-rose-50 text-rose-700' },
  initial: { label: 'Registro', color: 'bg-indigo-50 text-indigo-700' },
};

const InventarioDashboard: React.FC = () => {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [recentMovements, setRecentMovements] = useState<RecentMovement[]>([]);
  const [lateRentals, setLateRentals] = useState<LateRental[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [summaryRes, movRes, lateRes] = await Promise.all([
        supabase.rpc('get_inventory_summary'),
        supabase
          .from('asset_movements')
          .select(
            'id, movement_type, notes, created_at, from_location:from_location_id(name), to_location:to_location_id(name), previous_status, new_status'
          )
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('rental_history')
          .select('id, rental_number, asset_code, product_name, client_name, expected_return_date')
          .eq('is_late', true)
          .limit(5),
      ]);

      if (summaryRes.data && summaryRes.data.length > 0) {
        setSummary(summaryRes.data[0]);
      }

      const movements = (movRes.data || []).map((m: any) => ({
        movement_id: m.id,
        movement_type: m.movement_type,
        from_location: m.from_location?.name ?? null,
        to_location: m.to_location?.name ?? null,
        previous_status: m.previous_status,
        new_status: m.new_status,
        notes: m.notes,
        created_at: m.created_at,
      }));
      setRecentMovements(movements);
      setLateRentals(lateRes.data || []);
    } catch (err) {
      console.error('Error loading inventory dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Realtime subscription
    const channel = supabase
      .channel('inv-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assets' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'asset_movements' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rentals' }, fetchData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const kpiCards = summary
    ? [
        {
          title: 'Total Activos',
          value: summary.total_assets,
          icon: Package,
          color: 'blue',
          desc: 'Unidades registradas',
          sub: null,
        },
        {
          title: 'Disponibles',
          value: summary.disponible,
          icon: CheckCircle2,
          color: 'emerald',
          desc: 'Listos para uso o alquiler',
          sub:
            summary.total_assets > 0
              ? `${Math.round((summary.disponible / summary.total_assets) * 100)}% del total`
              : null,
        },
        {
          title: 'Alquilados',
          value: summary.alquilado,
          icon: Users,
          color: 'amber',
          desc: 'En poder de clientes',
          sub: summary.active_rentals > 0 ? `${summary.active_rentals} contratos activos` : null,
        },
        {
          title: 'Mantenimiento',
          value: summary.mantenimiento,
          icon: Wrench,
          color: 'orange',
          desc: 'En taller / revisión',
          sub: null,
        },
        {
          title: 'Dañados',
          value: summary.dañado,
          icon: AlertTriangle,
          color: 'rose',
          desc: 'Requieren atención urgente',
          sub: null,
        },
        {
          title: 'Stock Bajo',
          value: summary.low_stock_items,
          icon: BoxesIcon,
          color: 'purple',
          desc: 'Consumibles por reponer',
          sub: null,
        },
      ]
    : [];

  const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    orange: 'bg-orange-50 text-orange-600',
    rose: 'bg-rose-50 text-rose-600',
    purple: 'bg-purple-50 text-purple-600',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Control de Inventario</h1>
          <p className="text-slate-500 font-medium">
            Panel de estado en tiempo real de activos y alquileres
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-xl">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-black text-emerald-700 uppercase tracking-widest">
            Live
          </span>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card, i) => (
          <div
            key={i}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow"
          >
            <div
              className={cn('p-2.5 rounded-xl w-fit mb-3 transition-colors', colorMap[card.color])}
            >
              <card.icon size={20} />
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
              {card.title}
            </p>
            <h3 className="text-3xl font-black text-slate-900 tracking-tight">{card.value}</h3>
            <p className="mt-1.5 text-xs text-slate-400 font-medium leading-tight">{card.desc}</p>
            {card.sub && (
              <p className="mt-1 text-[10px] font-bold text-brand-primary">{card.sub}</p>
            )}
            <div className="absolute -bottom-4 -right-4 w-20 h-20 bg-slate-50 rounded-full group-hover:scale-125 transition-transform duration-500 opacity-60" />
          </div>
        ))}
      </div>

      {/* Alert: Late Rentals */}
      {lateRentals.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-rose-100 text-rose-600 rounded-xl">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 className="font-black text-rose-800 uppercase tracking-tight text-sm">
                ⚠ Alquileres Vencidos ({lateRentals.length})
              </h3>
              <p className="text-xs text-rose-600 font-medium">
                Estos activos superaron su fecha de devolución
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {lateRentals.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between bg-white rounded-xl px-4 py-3 border border-rose-100"
              >
                <div className="flex items-center gap-3">
                  <span className="px-2 py-0.5 bg-rose-100 text-rose-700 text-[10px] font-black rounded uppercase">
                    {r.rental_number}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {r.asset_code} — {r.product_name}
                    </p>
                    <p className="text-xs text-slate-500 font-medium">Cliente: {r.client_name}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-black text-rose-600">
                    Venció: {r.expected_return_date}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Movements */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center gap-3 bg-slate-50/50">
            <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
              <ArrowRightLeft size={18} />
            </div>
            <h3 className="font-bold text-slate-900">Movimientos Recientes</h3>
          </div>
          <div className="divide-y divide-slate-50 flex-1">
            {recentMovements.length === 0 ? (
              <div className="flex items-center justify-center py-12 text-slate-400">
                <p className="text-sm font-medium">Sin movimientos registrados</p>
              </div>
            ) : (
              recentMovements.map((m) => {
                const meta = MOVEMENT_LABELS[m.movement_type] ?? {
                  label: m.movement_type,
                  color: 'bg-slate-100 text-slate-600',
                };
                return (
                  <div
                    key={m.movement_id}
                    className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors"
                  >
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0',
                        meta.color
                      )}
                    >
                      {meta.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                        {m.from_location && (
                          <>
                            <MapPin size={10} className="text-slate-400" />
                            <span className="truncate">{m.from_location}</span>
                            <span className="text-slate-300">→</span>
                          </>
                        )}
                        {m.to_location && (
                          <>
                            <MapPin size={10} className="text-brand-primary" />
                            <span className="truncate font-bold text-slate-800">
                              {m.to_location}
                            </span>
                          </>
                        )}
                      </div>
                      {m.notes && (
                        <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                          {m.notes}
                        </p>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 font-medium shrink-0">
                      {new Date(m.created_at).toLocaleDateString('es-PE', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Status Distribution */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center gap-3 bg-slate-50/50">
            <div className="p-2 bg-brand-primary/10 text-brand-primary rounded-lg">
              <TrendingUp size={18} />
            </div>
            <h3 className="font-bold text-slate-900">Distribución por Estado</h3>
          </div>
          <div className="p-5 space-y-3 flex-1">
            {summary &&
              [
                {
                  label: 'Disponible',
                  value: summary.disponible,
                  total: summary.total_assets,
                  color: 'bg-emerald-500',
                },
                {
                  label: 'Alquilado',
                  value: summary.alquilado,
                  total: summary.total_assets,
                  color: 'bg-amber-500',
                },
                {
                  label: 'Mantenimiento',
                  value: summary.mantenimiento,
                  total: summary.total_assets,
                  color: 'bg-orange-500',
                },
                {
                  label: 'Dañado',
                  value: summary.dañado,
                  total: summary.total_assets,
                  color: 'bg-rose-500',
                },
                {
                  label: 'Retirado',
                  value: summary.retirado,
                  total: summary.total_assets,
                  color: 'bg-slate-400',
                },
              ].map((row) => {
                const pct = row.total > 0 ? Math.round((row.value / row.total) * 100) : 0;
                return (
                  <div key={row.label}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-700">{row.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-900">{row.value}</span>
                        <span className="text-[10px] text-slate-400 font-bold">({pct}%)</span>
                      </div>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all duration-700', row.color)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

            {summary && summary.total_assets === 0 && (
              <div className="flex items-center justify-center h-32 text-slate-400">
                <div className="text-center">
                  <Clock size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-medium">No hay activos registrados aún</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InventarioDashboard;
