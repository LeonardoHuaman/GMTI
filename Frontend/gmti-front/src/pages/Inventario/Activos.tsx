import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  QrCode,
  MapPin,
  Package,
  X,
  ArrowRightLeft,
  Wrench,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";

interface Product { id: string; name: string; brand: string | null; model: string | null; }
interface Location { id: string; name: string; }
interface Asset {
  id: string;
  asset_code: string;
  product_id: string;
  serial_number: string | null;
  status: string;
  current_location_id: string | null;
  purchase_date: string | null;
  purchase_price: number | null;
  notes: string | null;
  created_at: string;
  // joined
  product_name?: string;
  product_brand?: string;
  product_model?: string;
  category_name?: string;
  current_location?: string;
}

const STATUS_META: Record<string, { label: string; color: string; dot: string }> = {
  disponible:    { label: "Disponible",    color: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  alquilado:     { label: "Alquilado",     color: "bg-amber-50 text-amber-700",     dot: "bg-amber-500" },
  mantenimiento: { label: "Mantenimiento", color: "bg-orange-50 text-orange-700",   dot: "bg-orange-500" },
  dañado:        { label: "Dañado",        color: "bg-rose-50 text-rose-700",       dot: "bg-rose-500" },
  retirado:      { label: "Retirado",      color: "bg-slate-100 text-slate-500",    dot: "bg-slate-400" },
};

const STATUSES = Object.keys(STATUS_META);

const formDefault = {
  asset_code: "",
  product_id: "",
  serial_number: "",
  status: "disponible",
  current_location_id: "",
  purchase_date: "",
  purchase_price: "",
  notes: "",
};

const Activos: React.FC = () => {
  const [assets, setAssets]       = useState<Asset[]>([]);
  const [products, setProducts]   = useState<Product[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");

  const [isModalOpen, setIsModalOpen]    = useState(false);
  const [isMoveOpen, setIsMoveOpen]      = useState(false);
  const [editingId, setEditingId]        = useState<string | null>(null);
  const [movingAsset, setMovingAsset]    = useState<Asset | null>(null);
  const [moveToLocation, setMoveToLocation] = useState("");
  const [moveNotes, setMoveNotes]        = useState("");
  const [form, setForm]                  = useState({ ...formDefault });
  const [saving, setSaving]              = useState(false);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("assets")
        .select(`
          id, asset_code, serial_number, status, purchase_date, purchase_price, notes, created_at, product_id, current_location_id,
          products(name, brand, model, product_categories(name)),
          locations(name)
        `)
        .order("created_at", { ascending: false });

      if (statusFilter !== "Todos") query = query.eq("status", statusFilter);
      if (search) query = query.or(`asset_code.ilike.%${search}%,serial_number.ilike.%${search}%`);

      const { data, error } = await query;
      if (error) throw error;

      setAssets(
        (data || []).map((a: any) => ({
          ...a,
          product_name:  a.products?.name,
          product_brand: a.products?.brand,
          product_model: a.products?.model,
          category_name: a.products?.product_categories?.name,
          current_location: a.locations?.name,
        }))
      );
    } catch (err) {
      console.error("Error fetching assets:", err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const fetchCatalogs = async () => {
    const [pRes, lRes] = await Promise.all([
      supabase.from("products").select("id, name, brand, model").eq("is_asset", true).order("name"),
      supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
    ]);
    setProducts(pRes.data || []);
    setLocations(lRes.data || []);
  };

  useEffect(() => {
    fetchCatalogs();
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        asset_code: form.asset_code || undefined,
        product_id: form.product_id,
        serial_number: form.serial_number || null,
        status: form.status,
        current_location_id: form.current_location_id || null,
        purchase_date: form.purchase_date || null,
        purchase_price: form.purchase_price ? Number(form.purchase_price) : null,
        notes: form.notes || null,
      };

      if (!payload.asset_code) delete payload.asset_code;

      if (editingId) {
        await supabase.from("assets").update(payload).eq("id", editingId);
      } else {
        await supabase.from("assets").insert([payload]);
      }
      closeModal();
      fetchAssets();
    } catch (err) {
      console.error("Error saving asset:", err);
      alert("Error al guardar el activo. Verifica los datos.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este activo permanentemente? Esta acción no se puede deshacer.")) return;
    const { error } = await supabase.from("assets").delete().eq("id", id);
    if (error) alert("No se pudo eliminar: " + error.message);
    else fetchAssets();
  };

  const handleTransfer = async () => {
    if (!movingAsset || !moveToLocation) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc("transfer_asset", {
        p_asset_id:       movingAsset.id,
        p_to_location_id: moveToLocation,
        p_notes:          moveNotes || null,
      });
      if (error) throw error;
      setIsMoveOpen(false);
      setMovingAsset(null);
      setMoveToLocation("");
      setMoveNotes("");
      fetchAssets();
    } catch (err: any) {
      alert("Error al transferir: " + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleMaintenance = async (asset: Asset) => {
    if (!confirm(`¿Enviar ${asset.asset_code} a mantenimiento?`)) return;
    const { error } = await supabase.rpc("send_to_maintenance", { p_asset_id: asset.id });
    if (error) alert("Error: " + error.message);
    else fetchAssets();
  };

  const handleDamage = async (asset: Asset) => {
    if (!confirm(`¿Marcar ${asset.asset_code} como dañado?`)) return;
    const { error } = await supabase.rpc("mark_asset_damaged", { p_asset_id: asset.id });
    if (error) alert("Error: " + error.message);
    else fetchAssets();
  };

  const handleRetire = async (asset: Asset) => {
    if (!confirm(`¿Retirar definitivamente ${asset.asset_code}? Esta acción es irreversible.`)) return;
    const { error } = await supabase.rpc("retire_asset", { p_asset_id: asset.id });
    if (error) alert("Error: " + error.message);
    else fetchAssets();
  };

  const openEdit = (a: Asset) => {
    setForm({
      asset_code:          a.asset_code,
      product_id:          a.product_id,
      serial_number:       a.serial_number || "",
      status:              a.status,
      current_location_id: a.current_location_id || "",
      purchase_date:       a.purchase_date || "",
      purchase_price:      a.purchase_price?.toString() || "",
      notes:               a.notes || "",
    });
    setEditingId(a.id);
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
          <h1 className="text-2xl font-bold text-slate-900">Activos</h1>
          <p className="text-slate-500 font-medium">Gestión individual de equipos y herramientas</p>
        </div>
        <button
          onClick={() => { closeModal(); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg shadow-brand-primary/20 hover:bg-brand-accent transition-all active:scale-95"
        >
          <Plus size={20} />
          NUEVO ACTIVO
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-6 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Buscar por código AST-... o N° de serie..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm font-bold text-slate-700"
          >
            <option value="Todos">Todos los estados</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_META[s].label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse min-w-[900px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {["Código",  "Producto", "N° Serie", "Estado", "Ubicación", "F. Compra", "Acciones"].map((h) => (
                <th key={h} className="px-5 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary mx-auto" />
                </td>
              </tr>
            ) : assets.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-16 text-center">
                  <Package size={40} className="mx-auto mb-3 text-slate-200" />
                  <p className="text-slate-400 font-medium">No se encontraron activos</p>
                </td>
              </tr>
            ) : (
              assets.map((a) => {
                const meta = STATUS_META[a.status] ?? { label: a.status, color: "bg-slate-100 text-slate-500", dot: "bg-slate-400" };
                return (
                  <tr key={a.id} className="hover:bg-slate-50/60 transition-colors group">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <QrCode size={14} className="text-slate-300 group-hover:text-brand-primary transition-colors" />
                        <span className="text-sm font-black text-slate-900 tracking-tight">{a.asset_code}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-bold text-slate-900 line-clamp-1">{a.product_name}</p>
                      <p className="text-[10px] text-slate-400 font-medium">{[a.product_brand, a.product_model].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-sm font-medium text-slate-600">{a.serial_number || "—"}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider", meta.color)}>
                        <span className={cn("w-1.5 h-1.5 rounded-full", meta.dot)} />
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-sm text-slate-600">
                        <MapPin size={12} className="text-slate-300" />
                        <span className="font-medium">{a.current_location || "Sin asignar"}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-sm font-medium text-slate-600">{a.purchase_date || "—"}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1">
                        {/* Transfer */}
                        <button
                          onClick={() => { setMovingAsset(a); setIsMoveOpen(true); }}
                          className="p-2 text-indigo-400 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg transition-all"
                          title="Transferir / Mover"
                        >
                          <ArrowRightLeft size={16} />
                        </button>
                        {/* Maintenance */}
                        {["disponible","dañado"].includes(a.status) && (
                          <button
                            onClick={() => handleMaintenance(a)}
                            className="p-2 text-orange-400 hover:bg-orange-50 hover:text-orange-600 rounded-lg transition-all"
                            title="Enviar a Mantenimiento"
                          >
                            <Wrench size={16} />
                          </button>
                        )}
                        {/* Damage */}
                        {a.status === "disponible" && (
                          <button
                            onClick={() => handleDamage(a)}
                            className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all"
                            title="Marcar como Dañado"
                          >
                            <AlertTriangle size={16} />
                          </button>
                        )}
                        {/* Retire */}
                        {a.status !== "alquilado" && a.status !== "retirado" && (
                          <button
                            onClick={() => handleRetire(a)}
                            className="p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 rounded-lg transition-all"
                            title="Retirar Activo"
                          >
                            <RotateCcw size={16} />
                          </button>
                        )}
                        {/* Edit */}
                        <button
                          onClick={() => openEdit(a)}
                          className="p-2 text-blue-400 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-all"
                          title="Editar"
                        >
                          <Pencil size={16} />
                        </button>
                        {/* Delete */}
                        <button
                          onClick={() => handleDelete(a.id)}
                          className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all"
                          title="Eliminar"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                  {editingId ? "Editar Activo" : "Registrar Activo"}
                </h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">
                  {editingId ? "Modificar datos del equipo" : "Deja el código en blanco para auto-generarlo"}
                </p>
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-5 overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-2 gap-4">
                {/* Custom Code */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Código Personalizado Opcional</label>
                  <input
                    type="text"
                    placeholder="Auto-generado si vacío..."
                    value={form.asset_code}
                    onChange={(e) => setForm({ ...form, asset_code: e.target.value })}
                    disabled={!!editingId}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium disabled:opacity-50"
                  />
                </div>
                {/* Product */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Producto / Modelo *</label>
                  <select
                    required
                    value={form.product_id}
                    onChange={(e) => setForm({ ...form, product_id: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  >
                    <option value="">Seleccionar producto...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.brand ? `(${p.brand}` : ""}{p.model ? ` ${p.model})` : p.brand ? ")" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Serial */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">N° de Serie</label>
                  <input
                    type="text"
                    placeholder="SN-XXXXXXXXX"
                    value={form.serial_number}
                    onChange={(e) => setForm({ ...form, serial_number: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                  />
                </div>
                {/* Status */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Estado</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{STATUS_META[s].label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Location */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Ubicación Actual</label>
                <select
                  value={form.current_location_id}
                  onChange={(e) => setForm({ ...form, current_location_id: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                >
                  <option value="">Sin ubicación asignada</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Purchase Date */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha de Compra</label>
                  <input
                    type="date"
                    value={form.purchase_date}
                    onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                  />
                </div>
                {/* Price */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Precio Compra (S/)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={form.purchase_price}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Notas</label>
                <textarea
                  rows={3}
                  placeholder="Observaciones adicionales..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-xl shadow-slate-200 transition-all active:scale-[0.98] mt-2 disabled:opacity-50"
              >
                {saving ? "Guardando..." : editingId ? "GUARDAR CAMBIOS" : "REGISTRAR ACTIVO"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TRANSFER MODAL */}
      {isMoveOpen && movingAsset && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-indigo-50 border-b border-indigo-100 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Transferir Activo</h2>
                <p className="text-xs text-indigo-600 font-bold uppercase tracking-widest">{movingAsset.asset_code}</p>
              </div>
              <button onClick={() => setIsMoveOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>
            <div className="p-8 space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Ubicación Actual</label>
                <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 flex items-center gap-2">
                  <MapPin size={14} className="text-slate-400" />
                  {movingAsset.current_location || "Sin ubicación"}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Destino *</label>
                <select
                  required
                  value={moveToLocation}
                  onChange={(e) => setMoveToLocation(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                >
                  <option value="">Seleccionar ubicación...</option>
                  {locations.filter((l) => l.id !== movingAsset.current_location_id).map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Motivo / Notas</label>
                <textarea
                  rows={2}
                  placeholder="Razón del traslado..."
                  value={moveNotes}
                  onChange={(e) => setMoveNotes(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium resize-none"
                />
              </div>
              <button
                onClick={handleTransfer}
                disabled={saving || !moveToLocation}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm uppercase tracking-widest rounded-2xl transition-all active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-indigo-200"
              >
                {saving ? "Transfiriendo..." : "CONFIRMAR TRANSFERENCIA"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Activos;
