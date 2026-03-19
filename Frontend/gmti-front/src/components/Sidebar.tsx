import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  BarChart3, 
  FileText, 
  LogOut, 
  ChevronLeft, 
  ChevronRight,
  LayoutDashboard,
  FolderTree,
  Wallet,
  Receipt,
  CreditCard,
  Building2,
  LayoutGrid,
  Package,
  CalendarDays,
  BoxesIcon,
  Users,
  Tag
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/lib/supabase';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/facturas', icon: FileText, label: 'Facturas' },
    { to: '/directorios', icon: FolderTree, label: 'Directorios' },
  ];

  const financeItems = [
    { to: '/finanzas/resumen', icon: Wallet, label: 'Resumen' },
    { to: '/finanzas/movimientos', icon: Receipt, label: 'Movimientos' },
    { to: '/finanzas/deudas', icon: CreditCard, label: 'Deudas' },
    { to: '/finanzas/gastos-fijos', icon: Building2, label: 'Costos Fijos' },
    { to: '/finanzas/rendiciones', icon: LayoutGrid, label: 'Rendiciones' },
    { to: '/finanzas/control-compras', icon: FileText, label: 'Control Compras' },
  ];

  const inventoryItems = [
    { to: '/inventario/resumen',    icon: BarChart3,     label: 'Resumen' },
    { to: '/inventario/productos',  icon: Tag,           label: 'Productos' },
    { to: '/inventario/activos',    icon: Package,       label: 'Activos' },
    { to: '/inventario/alquileres', icon: CalendarDays,  label: 'Alquileres' },
    { to: '/inventario/stock',      icon: BoxesIcon,     label: 'Stock' },
    { to: '/inventario/clientes',   icon: Users,         label: 'Clientes' },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-60 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside 
        className={cn(
          "h-screen bg-brand-surface border-r border-slate-200 transition-all duration-300 flex flex-col fixed inset-y-0 left-0 lg:relative z-70",
          isCollapsed ? "w-20" : "w-64",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Toggle Button - Only Desktop */}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden lg:flex absolute -right-3 top-10 bg-brand-primary text-white rounded-full p-1 shadow-lg border-2 border-brand-secondary hover:bg-brand-accent transition-colors z-50"
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

      {/* Profile/Logo */}
      <div className="p-6 flex items-center gap-4">
        <div className="w-10 h-10 bg-brand-primary rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-brand-primary/20">
          <BarChart3 className="text-white w-6 h-6" />
        </div>
        {!isCollapsed && (
          <div className="overflow-hidden whitespace-nowrap">
            <h1 className="text-slate-900 font-bold tracking-tight">GMTI System</h1>
            <p className="text-slate-500 text-xs text-ellipsis">Admin Panel</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 mt-4 px-3 space-y-2 overflow-y-auto custom-scrollbar">
        <div className="pt-2 pb-2 px-4">
          {!isCollapsed ? (
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Control Administrativo</p>
          ) : (
            <div className="h-px bg-slate-100 w-full" />
          )}
        </div>

        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) => cn(
              "flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-200 group",
              isActive 
                ? "bg-brand-primary text-white shadow-lg shadow-brand-primary/20" 
                : "text-slate-600 hover:bg-slate-100 hover:text-brand-primary"
            )}
          >
            <item.icon size={22} className={cn("shrink-0", isCollapsed ? "mx-auto" : "")} />
            {(!isCollapsed || (isOpen && window.innerWidth < 1024)) && <span className="font-medium">{item.label}</span>}
          </NavLink>
        ))}

        <div className="pt-4 pb-2 px-4">
          {!isCollapsed ? (
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Control Financiero</p>
          ) : (
            <div className="h-px bg-slate-100 w-full" />
          )}
        </div>

        {financeItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) => cn(
              "flex items-center gap-4 px-4 py-2.5 rounded-xl transition-all duration-200 group",
              isActive 
                ? "bg-slate-900 text-white shadow-lg shadow-slate-200" 
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <item.icon size={20} className={cn("shrink-0", isCollapsed ? "mx-auto" : "")} />
            {(!isCollapsed || (isOpen && window.innerWidth < 1024)) && <span className="text-sm font-bold">{item.label}</span>}
          </NavLink>
        ))}

        <div className="pt-4 pb-2 px-4">
          {!isCollapsed ? (
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Control de Inventario</p>
          ) : (
            <div className="h-px bg-slate-100 w-full" />
          )}
        </div>

        {inventoryItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) => cn(
              "flex items-center gap-4 px-4 py-2.5 rounded-xl transition-all duration-200 group",
              isActive 
                ? "bg-brand-primary text-white shadow-lg shadow-brand-primary/20" 
                : "text-slate-500 hover:bg-slate-100 hover:text-brand-primary"
            )}
          >
            <item.icon size={20} className={cn("shrink-0", isCollapsed ? "mx-auto" : "")} />
            {(!isCollapsed || (isOpen && window.innerWidth < 1024)) && <span className="text-sm font-bold">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="p-3 mt-auto">
        <button
          onClick={handleLogout}
          className={cn(
            "w-full flex items-center gap-4 px-4 py-3 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-xl transition-all",
            isCollapsed && "justify-center"
          )}
        >
          <LogOut size={22} className="shrink-0" />
          {!isCollapsed && <span className="font-medium">Cerrar Sesión</span>}
        </button>
      </div>
      </aside>
    </>
  );
};

export default Sidebar;
