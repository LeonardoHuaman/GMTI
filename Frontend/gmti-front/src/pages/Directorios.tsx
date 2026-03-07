import React, { useState, useEffect } from "react";
import { Users, Building2, Tag, Plus, Search, Trash2, FolderTree, Settings } from "lucide-react";
import { Table } from "@/components/Table";
import Modal from "@/components/Modal";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type TabType = "clientes" | "bancos" | "categorias";

const Directorios: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>("clientes");
  const [data, setData] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [openModal, setOpenModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  
  const [formData, setFormData] = useState({
    nombre: "",
    ruc_dni: ""
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const table = 
        activeTab === "clientes" ? "clientes" :
        activeTab === "bancos" ? "bancos" :
        "categorias";
        
      const { data: response, error } = await supabase.from(table).select('*').order('nombre', { ascending: true });
      if (error) throw error;
      setData(response || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    setSearchTerm("");
  }, [activeTab]);

  const handleOpenAdd = () => {
    setEditItem(null);
    setFormData({ nombre: "", ruc_dni: "" });
    setOpenModal(true);
  };

  const handleOpenEdit = (item: any) => {
    setEditItem(item);
    setFormData({ 
      nombre: item.nombre, 
      ruc_dni: item.ruc_dni || "" 
    });
    setOpenModal(true);
  };

  const handleSave = async () => {
    if (!formData.nombre) return;
    try {
      const table = 
        activeTab === "clientes" ? "clientes" :
        activeTab === "bancos" ? "bancos" :
        "categorias";
        
      if (editItem) {
        const { error } = await supabase.from(table).update(formData).eq('id', editItem.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from(table).insert([formData]);
        if (error) throw error;
      }

      setOpenModal(false);
      setFormData({ nombre: "", ruc_dni: "" });
      fetchData();
    } catch (err: any) {
      console.error(err);
      alert("Error al guardar registro: " + err.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Está seguro de eliminar este registro?")) return;
    try {
      const table = 
        activeTab === "clientes" ? "clientes" :
        activeTab === "bancos" ? "bancos" :
        "categorias";
        
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      fetchData();
    } catch (err: any) {
      console.error(err);
      alert("Error al eliminar: " + err.message);
    }
  };

  const filtered = data.filter(item => {
    const search = searchTerm.toLowerCase();
    const nameMatch = item.nombre?.toLowerCase().includes(search);
    const rucMatch = item.ruc_dni?.includes(search);
    return nameMatch || rucMatch;
  });

  const columns = [
    ...(activeTab === "clientes" ? [{
      header: "RUC / DNI",
      accessor: (c: any) => <span className="font-mono text-xs font-bold text-slate-500">{c.ruc_dni}</span>
    }] : []),
    {
      header: activeTab === "clientes" ? "Razón Social" : activeTab === "bancos" ? "Nombre del Banco" : "Categoría / Tipo",
      accessor: (item: any) => <span className="font-bold text-slate-900">{item.nombre}</span>
    },
    {
      header: "Acciones",
      accessor: (item: any) => (
        <div className="flex items-center gap-2">
          <button 
            onClick={(e) => { e.stopPropagation(); handleOpenEdit(item); }}
            className="p-2 text-slate-400 hover:text-brand-primary hover:bg-brand-primary/5 rounded-lg transition-all"
            title="Editar"
          >
            <Settings size={18} />
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
            title="Eliminar"
          >
            <Trash2 size={18} />
          </button>
        </div>
      )
    }
  ];

  const tabs = [
    { id: "clientes", label: "Clientes", icon: Users },
    { id: "bancos", label: "Bancos", icon: Building2 },
    { id: "categorias", label: "Categorías", icon: Tag },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <FolderTree className="text-brand-primary" />
            Directorios
          </h1>
          <p className="text-slate-500 mt-1 text-sm md:text-base">Gestión unificada de entidades y categorías</p>
        </div>
        <button 
          onClick={handleOpenAdd}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-primary text-white font-bold rounded-xl hover:bg-brand-accent shadow-lg shadow-brand-primary/20 transition-all active:scale-95"
        >
          <Plus size={20} />
          Nuevo {activeTab === "clientes" ? "Cliente" : activeTab === "bancos" ? "Banco" : "Categoría"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex p-1 bg-slate-100 rounded-2xl w-full max-w-md">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as TabType)}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === tab.id 
                ? "bg-white text-brand-primary shadow-sm" 
                : "text-slate-500 hover:text-slate-900 transition-all"
            )}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative group max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-primary" size={18} />
          <input 
            type="text" 
            placeholder={`Buscar en ${activeTab}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-200 border-dashed animate-pulse">
            <FolderTree className="w-10 h-10 text-slate-300 animate-bounce" />
            <p className="text-slate-400 mt-4 font-medium">Sincronizando registros...</p>
        </div>
      ) : (
        <Table 
            columns={columns} 
            data={filtered} 
            total={filtered.length}
            className="mt-4"
        />
      )}

      <Modal 
        isOpen={openModal} 
        onClose={() => setOpenModal(false)} 
        title={`${editItem ? "Editar" : "Registrar"} ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1, -1)}`}
      >
        <div className="space-y-4">
          {activeTab === "clientes" && (
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">RUC / DNI</label>
              <input 
                type="text" 
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none"
                value={formData.ruc_dni}
                onChange={e => setFormData({...formData, ruc_dni: e.target.value})}
                placeholder="Número de identificación"
              />
            </div>
          )}
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase">
              {activeTab === "clientes" ? "Razón Social" : "Nombre"}
            </label>
            <input 
              type="text" 
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 outline-none"
              value={formData.nombre}
              onChange={e => setFormData({...formData, nombre: e.target.value})}
              placeholder={`Ej. ${activeTab === "clientes" ? "EMPRESA S.A.C." : activeTab === "bancos" ? "BCP" : "POZO A TIERRA"}`}
            />
          </div>
          <button 
            onClick={handleSave}
            className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all mt-4 uppercase tracking-wider text-xs"
          >
            {editItem ? "ACTUALIZAR" : "GUARDAR"} EN DIRECTORIO
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default Directorios;
