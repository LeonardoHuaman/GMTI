import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { Plus, Search, Pencil, Trash2, X, Users, Phone, Mail, MapPin } from "lucide-react";

interface Client {
  id: string;
  name: string;
  contact: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

const formDefault = {
  name:     "",
  contact:  "",
  email:    "",
  phone:    "",
  address:  "",
  notes:    "",
};

const ClientesInventario: React.FC = () => {
  const [clients, setClients]       = useState<Client[]>([]);
  const [loading, setLoading]       = useState(true);
  const [search,  setSearch]        = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId,   setEditingId]   = useState<string | null>(null);
  const [form,        setForm]        = useState({ ...formDefault });
  const [saving,      setSaving]      = useState(false);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("clients").select("*").order("name");
      if (search) query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
      const { data, error } = await query;
      if (error) throw error;
      setClients(data || []);
    } catch (err) {
      console.error("Error fetching clients:", err);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => { fetchClients(); }, [fetchClients]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name:    form.name,
        contact: form.contact || null,
        email:   form.email   || null,
        phone:   form.phone   || null,
        address: form.address || null,
        notes:   form.notes   || null,
      };
      if (editingId) {
        await supabase.from("clients").update(payload).eq("id", editingId);
      } else {
        await supabase.from("clients").insert([payload]);
      }
      closeModal();
      fetchClients();
    } catch (err: any) {
      alert("Error al guardar: " + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (client: Client) => {
    await supabase.from("clients").update({ is_active: !client.is_active }).eq("id", client.id);
    fetchClients();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este cliente? Solo es posible si no tiene alquileres asociados.")) return;
    const { error } = await supabase.from("clients").delete().eq("id", id);
    if (error) alert("No se pudo eliminar: " + error.message);
    else fetchClients();
  };

  const openEdit = (c: Client) => {
    setForm({
      name:    c.name,
      contact: c.contact  || "",
      email:   c.email    || "",
      phone:   c.phone    || "",
      address: c.address  || "",
      notes:   c.notes    || "",
    });
    setEditingId(c.id);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setForm({ ...formDefault });
    setEditingId(null);
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clientes</h1>
          <p className="text-slate-500 font-medium">Directorio de clientes para alquiler de equipos</p>
        </div>
        <button
          onClick={() => { closeModal(); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg shadow-brand-primary/20 hover:bg-brand-accent transition-all active:scale-95"
        >
          <Plus size={20} />
          NUEVO CLIENTE
        </button>
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Buscar por nombre, email o teléfono..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
          />
        </div>
      </div>

      {/* Grid of cards */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary" />
        </div>
      ) : clients.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
          <Users size={48} className="mx-auto mb-4 text-slate-200" />
          <p className="text-slate-400 font-medium">No se encontraron clientes</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clients.map((c) => (
            <div
              key={c.id}
              className={cn(
                "bg-white rounded-2xl border shadow-sm p-6 flex flex-col gap-4 hover:shadow-md transition-shadow",
                c.is_active ? "border-slate-200" : "border-slate-100 opacity-60"
              )}
            >
              {/* Top row */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-primary/10 text-brand-primary rounded-xl flex items-center justify-center font-black text-sm shrink-0">
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-black text-slate-900 leading-tight">{c.name}</p>
                    {c.contact && (
                      <p className="text-xs text-slate-400 font-medium">{c.contact}</p>
                    )}
                  </div>
                </div>
                <span className={cn(
                  "px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0",
                  c.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                )}>
                  {c.is_active ? "Activo" : "Inactivo"}
                </span>
              </div>

              {/* Info */}
              <div className="space-y-2">
                {c.email && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Mail size={13} className="text-slate-400 shrink-0" />
                    <span className="font-medium truncate">{c.email}</span>
                  </div>
                )}
                {c.phone && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Phone size={13} className="text-slate-400 shrink-0" />
                    <span className="font-medium">{c.phone}</span>
                  </div>
                )}
                {c.address && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <MapPin size={13} className="text-slate-400 shrink-0" />
                    <span className="font-medium truncate">{c.address}</span>
                  </div>
                )}
                {c.notes && (
                  <p className="text-xs text-slate-400 font-medium italic line-clamp-2">{c.notes}</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => handleToggleActive(c)}
                  className={cn(
                    "flex-1 py-2 text-xs font-black uppercase tracking-widest rounded-xl border transition-all",
                    c.is_active
                      ? "border-slate-200 text-slate-500 hover:bg-slate-50"
                      : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                  )}
                >
                  {c.is_active ? "Desactivar" : "Activar"}
                </button>
                <button
                  onClick={() => openEdit(c)}
                  className="p-2 text-blue-400 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-all"
                >
                  <Pencil size={16} />
                </button>
                <button
                  onClick={() => handleDelete(c.id)}
                  className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                  {editingId ? "Editar Cliente" : "Nuevo Cliente"}
                </h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Directorio de arrendatarios</p>
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-4 overflow-y-auto custom-scrollbar">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Nombre / Razón Social *</label>
                <input
                  type="text"
                  required
                  placeholder="Empresa SA o Juan Pérez"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Persona de Contacto</label>
                <input
                  type="text"
                  placeholder="Nombre del contacto principal"
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Teléfono</label>
                  <input
                    type="tel"
                    placeholder="+51 999 999 999"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Email</label>
                  <input
                    type="email"
                    placeholder="correo@empresa.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Dirección</label>
                <input
                  type="text"
                  placeholder="Av. Principal 123, Lima"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Notas</label>
                <textarea
                  rows={3}
                  placeholder="Información adicional..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.98] mt-2 disabled:opacity-50"
              >
                {saving ? "Guardando..." : editingId ? "GUARDAR CAMBIOS" : "REGISTRAR CLIENTE"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientesInventario;
