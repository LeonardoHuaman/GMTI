import React, { useEffect, useState } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { 
  TrendingUp, 
  FileText, 
  AlertCircle, 
  CheckCircle2, 
  Clock,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/lib/supabase';

const Dashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [chartsLoading, setChartsLoading] = useState(false);
  const [timeRange, setTimeRange] = useState<'6m' | '12m' | 'year' | '2y' | '3y' | '4y' | '5y' | '10y'>('6m');
  const [stats, setStats] = useState({
    total: 0,
    paid: 0,
    pending: 0,
    annulled: 0,
    revenue: 0,
    serviceCount: 0,
    salesCount: 0
  });

  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    const fetchDashboardStats = async () => {
      // Only show full page loading on first load
      if (!chartData.length) setLoading(true);
      setChartsLoading(true);
      try {
        const { data: allData, error } = await supabase
          .from('control_administrativo')
          .select('importe_total, estado, clasificacion, fecha');
          
        if (error) throw error;

        if (allData) {
          const totalRevenue = allData.reduce((acc, curr) => acc + (curr.importe_total || 0), 0);
          const revenue = Number(totalRevenue.toFixed(2));
          const paid = allData.filter(f => f.estado === 'COBRADO').length;
          const pending = allData.filter(f => f.estado === 'POR COBRAR').length;
          const annulled = allData.filter(f => f.estado === 'ANULADO').length;
          const services = allData.filter(f => f.clasificacion === 'SERVICIO').length;
          const sales = allData.filter(f => f.clasificacion === 'VENTA').length;

          setStats(prev => ({
            ...prev,
            total: allData.length,
            paid,
            pending,
            annulled,
            revenue,
            serviceCount: services,
            salesCount: sales
          }));

          // Generate chart data locally based on timeRange
          const monthsNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
          const chartDataPoints: any[] = [];
          const now = new Date();
          
          let pointsCount = 6;
          let startMonth = now.getMonth();
          let startYear = now.getFullYear();

          if (timeRange === '12m') {
            pointsCount = 12;
          } else if (timeRange === 'year') {
            pointsCount = now.getMonth() + 1; // From Jan to current month
            startMonth = now.getMonth();
          } else if (timeRange === '2y') {
            pointsCount = 24;
          } else if (timeRange === '3y') {
            pointsCount = 36;
          } else if (timeRange === '4y') {
            pointsCount = 48;
          } else if (timeRange === '5y') {
            pointsCount = 60;
          } else if (timeRange === '10y') {
            pointsCount = 120;
          }

          for (let i = pointsCount - 1; i >= 0; i--) {
            const d = new Date(startYear, startMonth - i, 1);
            const mName = monthsNames[d.getMonth()];
            const mNum = d.getMonth() + 1;
            const yNum = d.getFullYear();
            
            const monthData = allData.filter(f => {
              const fDate = new Date(f.fecha);
              return (fDate.getUTCMonth() + 1) === mNum && fDate.getUTCFullYear() === yNum;
            });

            const mRevenue = monthData.reduce((acc, curr) => acc + (curr.importe_total || 0), 0);
            const mServices = monthData.filter(f => f.clasificacion === 'SERVICIO').length;
            const mSales = monthData.filter(f => f.clasificacion === 'VENTA').length;

            chartDataPoints.push({
              name: (timeRange !== '6m' && timeRange !== 'year') ? `${mName} ${yNum.toString().slice(-2)}` : mName,
              revenue: Number(mRevenue.toFixed(2)),
              services: mServices,
              sales: mSales
            });
          }
          
          // Small artificial delay if it's too fast to improve UX feedback
          setTimeout(() => {
            setChartData(chartDataPoints);
            setChartsLoading(false);
          }, chartData.length ? 500 : 0);
        }
      } catch (err) {
        console.error("Error fetching dashboard stats", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardStats();

    // Optional: Realtime subscription for dashboard
    const channel = supabase
      .channel('dashboard-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'control_administrativo' }, () => fetchDashboardStats())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [timeRange]); // Dependency on timeRange

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(val);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-10 h-10 text-brand-primary animate-spin" />
        <p className="text-slate-500 mt-4 font-medium italic">Sincronizando datos administrativos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Panel de Control</h1>
          <p className="text-slate-500 mt-1 text-sm md:text-base">Resumen general de operaciones y finanzas de GMTI</p>
        </div>
        <button 
          onClick={() => window.print()}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 hover:border-brand-primary/50 transition-all font-bold text-sm shadow-sm active:scale-95"
        >
          <FileText size={18} className="text-brand-primary" />
          Imprimir Reporte
        </button>
      </div>

      {/* Header for PRINT only */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-8">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">REPORTE ADMINISTRATIVO - GMTI</h1>
            <p className="text-slate-600 text-sm mt-1">Generado el: {new Date().toLocaleString('es-PE')}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-slate-900">GMTI SYSTEM</p>
            <p className="text-xs text-slate-500">Panel de Control</p>
          </div>
        </div>
      </div>

      {/* Stats Cards - Hidden in Print */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 print:hidden">
        <StatCard 
          title="Ingresos Totales" 
          value={formatCurrency(stats.revenue)} 
          icon={TrendingUp} 
          color="brand"
        />
        <StatCard 
          title="Facturas Emitidas" 
          value={(stats.total ?? 0).toString()} 
          icon={FileText} 
          color="emerald"
        />
        <StatCard 
          title="Pagos Pendientes" 
          value={(stats.pending ?? 0).toString()} 
          icon={Clock} 
          color="amber"
        />
        <StatCard 
          title="Anuladas" 
          value={(stats.annulled ?? 0).toString()} 
          icon={AlertCircle} 
          color="red"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-brand-surface border border-slate-200 p-6 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-slate-900">Análisis Temporal</h3>
            <select 
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as any)}
              className="bg-slate-50 text-slate-600 text-sm border border-slate-200 rounded-lg px-3 py-1 focus:ring-1 focus:ring-brand-primary outline-none font-bold"
            >
              <option value="6m">Últimos 6 meses</option>
              <option value="12m">Último año</option>
              <option value="year">Este año ({new Date().getFullYear()})</option>
              <option value="2y">Últimos 2 años</option>
              <option value="3y">Últimos 3 años</option>
              <option value="4y">Últimos 4 años</option>
              <option value="5y">Últimos 5 años</option>
              <option value="10y">Últimos 10 años</option>
            </select>
          </div>
          <div className="h-[300px] w-full relative">
            {chartsLoading && (
              <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center rounded-xl animate-in fade-in duration-300">
                <Loader2 className="w-8 h-8 text-brand-primary animate-spin" />
              </div>
            )}
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#035799" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#035799" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `S/ ${val}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ color: '#0f172a' }}
                  formatter={(value: any) => [formatCurrency(Number(value) || 0), "Ingresos"]}
                />
                <Area type="monotone" dataKey="revenue" stroke="#035799" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-brand-surface border border-slate-200 p-6 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-slate-900">Volumen por Clasificación</h3>
            <div className="flex gap-2">
              <span className="flex items-center gap-1 text-xs text-slate-500">
                <div className="w-2 h-2 rounded-full bg-brand-primary" /> Servicios
              </span>
              <span className="flex items-center gap-1 text-xs text-slate-500">
                <div className="w-2 h-2 rounded-full bg-indigo-400" /> Ventas
              </span>
            </div>
          </div>
          <div className="h-[300px] w-full relative">
            {chartsLoading && (
              <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center rounded-xl animate-in fade-in duration-300">
                <Loader2 className="w-8 h-8 text-brand-primary animate-spin" />
              </div>
            )}
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{fill: '#f1f5f9'}}
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px' }}
                  itemStyle={{ fontSize: '10px', fontWeight: 'bold' }}
                />
                <Bar dataKey="services" name="Servicios" fill="#035799" radius={[4, 4, 0, 0]} barSize={25} />
                <Bar dataKey="sales" name="Ventas" fill="#818cf8" radius={[4, 4, 0, 0]} barSize={25} />
                <Bar dataKey="count" fill="transparent" name="" legendType="none" /> 
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Distribution Cards - Hidden in Print */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:hidden">
        <div className="bg-linear-to-br from-brand-primary to-brand-accent p-6 rounded-2xl text-white shadow-lg shadow-brand-primary/20 overflow-hidden relative group">
          <div className="relative z-10">
            <h4 className="text-blue-100 font-medium mb-1 uppercase text-xs tracking-wider">Total Servicios</h4>
            <div className="flex items-end justify-between">
              <span className="text-3xl md:text-4xl font-bold">{stats.serviceCount}</span>
              <div className="p-2 md:p-3 bg-white/20 rounded-xl backdrop-blur-md">
                <CheckCircle2 size={24} />
              </div>
            </div>
          </div>
          <div className="absolute top-[-20%] right-[-10%] w-32 h-32 bg-white/10 rounded-full blur-3xl group-hover:scale-150 transition-transform" />
        </div>

        <div className="bg-linear-to-br from-[#1e3a8a] to-brand-primary p-6 rounded-2xl text-white shadow-lg shadow-blue-900/10 overflow-hidden relative group">
          <div className="relative z-10">
            <h4 className="text-blue-100 font-bold mb-1 uppercase text-xs tracking-wider">Total Ventas</h4>
            <div className="flex items-end justify-between">
              <span className="text-3xl md:text-4xl font-black">{stats.salesCount}</span>
              <div className="p-2 md:p-3 bg-white/20 rounded-xl backdrop-blur-md">
                <TrendingUp size={24} />
              </div>
            </div>
          </div>
          <div className="absolute top-[-20%] right-[-10%] w-32 h-32 bg-white/10 rounded-full blur-3xl group-hover:scale-150 transition-transform" />
        </div>
      </div>
    </div>
  );
};

interface StatCardProps {
  title: string;
  value: string;
  icon: any;
  color: 'brand' | 'emerald' | 'amber' | 'red';
}

const StatCard: React.FC<StatCardProps> = ({ title, value, icon: Icon, color }) => {
  const colors = {
    brand: "text-brand-primary bg-brand-primary/10 border-brand-primary/20",
    emerald: "text-emerald-600 bg-emerald-50 border-emerald-100",
    amber: "text-amber-600 bg-amber-50 border-amber-100",
    red: "text-red-600 bg-red-50 border-red-100",
  }[color];

  return (
    <div className="bg-brand-surface border border-slate-200 p-4 md:p-6 rounded-2xl hover:border-brand-primary/30 transition-all shadow-sm group">
      <div className="flex justify-between items-start">
        <div className={cn("p-2 rounded-lg border", colors)}>
          <Icon size={18} />
        </div>
      </div>
      <div className="mt-4">
        <p className="text-slate-500 text-xs md:text-sm font-medium">{title}</p>
        <h3 className="text-xl md:text-2xl font-bold text-slate-900 mt-1 group-hover:text-brand-primary transition-colors">{value}</h3>
      </div>
    </div>
  );
};

export default Dashboard;
