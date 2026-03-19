import React, { useEffect, useState, useRef } from 'react';
import { Bell, AlertCircle, Info, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import type { GastoFijo } from '@/types';

export const Notifications: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [gastosVencidos, setGastosVencidos] = useState<GastoFijo[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchGastos = async () => {
      const { data, error } = await supabase
        .from('gastos_fijos')
        .select('*')
        .eq('estado', 'activo');

      if (error) {
        console.error("Error fetching notifications:", error);
        return;
      }

      const today = new Date();
      // Dia actual mes
      const currentDay = today.getDate();
      
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const nextDay = tomorrow.getDate();

      if (data) {
        const porVencer = data.filter(g => {
          const isDue = g.dia_pago === currentDay || g.dia_pago === nextDay;
          if (!isDue) return false;
          
          const dismissKey = `dismissed_noti_${g.id}_${today.getMonth()}_${today.getFullYear()}`;
          return !localStorage.getItem(dismissKey);
        });
        // Order by priority: today first, tomorrow next
        porVencer.sort((a, b) => {
          const aIsToday = a.dia_pago === currentDay ? 0 : 1;
          const bIsToday = b.dia_pago === currentDay ? 0 : 1;
          return aIsToday - bIsToday;
        });

        setGastosVencidos(porVencer);
      }
    };

    fetchGastos();

    // Check again every hour
    const interval = setInterval(fetchGastos, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const dismissNotification = (id: number) => {
    const date = new Date();
    const dismissKey = `dismissed_noti_${id}_${date.getMonth()}_${date.getFullYear()}`;
    localStorage.setItem(dismissKey, 'true');
    setGastosVencidos(prev => prev.filter(g => g.id !== id));
  };

  const today = new Date().getDate();

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        title="Buzón de notificaciones"
        className="relative p-2 text-slate-600 hover:text-brand-primary hover:bg-slate-100 rounded-full transition-colors flex items-center justify-center outline-none focus:ring-2 focus:ring-brand-primary/50"
      >
        <Bell size={22} className={gastosVencidos.length > 0 ? "text-brand-primary" : ""} />
        {gastosVencidos.length > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 text-[10px] font-bold text-white items-center justify-center">
              {gastosVencidos.length}
            </span>
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden transform origin-top-right transition-all">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h3 className="font-bold text-slate-800 text-sm">Recordatorios</h3>
            <span className="text-xs font-semibold bg-brand-primary/10 text-brand-primary px-2 py-0.5 rounded-full">
              {gastosVencidos.length} pagos
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {gastosVencidos.length === 0 ? (
              <div className="py-8 text-center text-slate-500 flex flex-col items-center">
                <Bell className="mb-2 text-slate-300" size={24} />
                <p className="text-sm font-medium">Bandeja al día</p>
                <p className="text-xs">No hay pagos programados próximos.</p>
              </div>
            ) : (
              <div className="space-y-1">
                {gastosVencidos.map(g => {
                  const isToday = g.dia_pago === today;
                  return (
                    <div 
                      key={g.id} 
                      className={cn(
                        "p-3 rounded-xl flex gap-3 items-start border-l-4 transition-colors",
                        isToday ? "bg-red-50 border-red-500 hover:bg-red-100" : "bg-amber-50 border-amber-500 hover:bg-amber-100"
                      )}
                    >
                      <div className={cn("mt-0.5", isToday ? "text-red-500" : "text-amber-500")}>
                        {isToday ? <AlertCircle size={18} /> : <Info size={18} />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <p className={cn("text-xs font-bold leading-tight", isToday ? "text-red-800" : "text-amber-800")}>
                            {isToday ? "¡Pago vence HOY!" : "Pago vence MAÑANA"}
                          </p>
                          <button 
                            onClick={(e) => { e.stopPropagation(); dismissNotification(g.id); }}
                            className="text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors hover:bg-black/5"
                            title="Descartar notificación"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-0.5">{g.nombre}</p>
                        <p className="text-[11px] text-slate-600 mt-1 line-clamp-1">{g.descripcion}</p>
                        <div className="mt-2 flex items-center justify-between text-[11px] font-semibold">
                          <span className={cn("px-2 py-0.5 rounded-full", isToday ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700")}>
                            S/ {g.monto_base.toFixed(2)}
                          </span>
                          <span className="text-slate-500 bg-white px-2 py-0.5 rounded-md shadow-sm border border-slate-200">
                            Día {g.dia_pago}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
