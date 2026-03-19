import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { Plus, Search, Pencil, Trash2, X, AlertTriangle, BoxesIcon } from "lucide-react";

interface Product  { id: string; name: string; brand: string | null; sku: string | null; }
interface Location { id: string; name: string; }
interface StockItem {
  id: string;
  product_id: string;
  location_id: string;
  quantity: number;
  min_stock: number;
  unit: string;
  updated_at: string;
  // joined
  product_name:  string;
  brand:         string | null;
  sku:           string | null;
  category_name: string;
  location_name: string;
  below_minimum: boolean;
}

const formDefault = {
  product_id:  "",
  location_id: "",
  quantity:    "0",
  min_stock:   "0",
  unit:        "unidad",
};

const UNITS = ["unidad", "caja", "paquete", "litro", "metro", "kilogramo", "par", "rollo", "bolsa"];

const Stock: React.FC = () => {
  const [items,     setItems]     = useState<StockItem[]>([]);
  const [products,  setProducts]  = useState<Product[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState("");
  const [showLow,   setShowLow]   = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [adjustModal, setAdjustModal] = useState<StockItem | null>(null);
  const [editingId,   setEditingId]   = useState<string | null>(null);
  const [form,        setForm]        = useState({ ...formDefault });
  const [adjustQty,   setAdjustQty]  = useState("0");
  const [saving,      setSaving]      = useState(false);

  const fetchStock = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("stock_summary").select("*").order("product_name");
      if (search)   query = query.or(`product_name.ilike.%${search}%,sku.ilike.%${search}%`);
      if (showLow)  query = query.eq("below_minimum", true);

      const { data, error } = await query;
      if (error) throw error;
      setItems(data || []);
    } catch (err) {
      console.error("Error fetching stock:", err);
    } finally {
      setLoading(false);
    }
  }, [search, showLow]);

  const fetchCatalogs = async () => {
    const [pRes, lRes] = await Promise.all([
      supabase.from("products").select("id, name, brand, sku").eq("is_asset", false).order("name"),
      supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
    ]);
    setProducts(pRes.data || []);
    setLocations(lRes.data || []);
  };

  useEffect(() => { fetchCatalogs(); }, []);
  useEffect(() => { fetchStock(); }, [fetchStock]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await supabase.from("stock_items").update({
          quantity:  Number(form.quantity),
          min_stock: Number(form.min_stock),
          unit:      form.unit,
        }).eq("id", editingId);
      } else {
        await supabase.from("stock_items").insert([{
          product_id:  form.product_id,
          location_id: form.location_id,
          quantity:    Number(form.quantity),
          min_stock:   Number(form.min_stock),
          unit:        form.unit,
        }]);
      }
      closeModal();
      fetchStock();
    } catch (err: any) {
      alert("Error: " + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleAdjust = async () => {
    if (!adjustModal) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc("adjust_stock", {
        p_product_id:  adjustModal.product_id,
        p_location_id: adjustModal.location_id,
        p_quantity:    Number(adjustQty),
      });
      if (error) throw error;
      setAdjustModal(null);
      setAdjustQty("0");
      fetchStock();
    } catch (err: any) {
      alert("Error al ajustar stock: " + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este registro de stock?")) return;
    const { error } = await supabase.from("stock_items").delete().eq("id", id);
    if (error) alert("Error: " + error.message);
    else fetchStock();
  };

  const openEdit = (item: StockItem) => {
    setForm({
      product_id:  item.product_id,
      location_id: item.location_id,
      quantity:    item.quantity.toString(),
      min_stock:   item.min_stock.toString(),
      unit:        item.unit,
    });
    setEditingId(item.id);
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
          <h1 className="text-2xl font-bold text-slate-900">Stock de Consumibles</h1>
          <p className="text-slate-500 font-medium">Control de inventario por cantidad</p>
        </div>
        <button
          onClick={() => { closeModal(); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg shadow-brand-primary/20 hover:bg-brand-accent transition-all active:scale-95"
        >
          <Plus size={20} />
          AGREGAR STOCK
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-4 items-center">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Buscar por nombre o SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
          />
        </div>
        <button
          onClick={() => setShowLow(!showLow)}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-all",
            showLow
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
          )}
        >
          <AlertTriangle size={16} />
          {showLow ? "Ver todos" : "Solo bajo mínimo"}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {["Producto", "Categoría", "Ubicación", "Cantidad", "Mínimo", "Unidad", "Estado", "Acciones"].map((h) => (
                <th key={h} className="px-5 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr><td colSpan={8} className="py-12 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary mx-auto" />
              </td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={8} className="py-16 text-center">
                <BoxesIcon size={40} className="mx-auto mb-3 text-slate-200" />
                <p className="text-slate-400 font-medium">No se encontraron registros de stock</p>
              </td></tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className={cn("hover:bg-slate-50/60 transition-colors", item.below_minimum && "bg-rose-50/20")}>
                  <td className="px-5 py-4">
                    <p className="text-sm font-bold text-slate-900">{item.product_name}</p>
                    {item.sku && <p className="text-[10px] text-slate-400 font-medium">SKU: {item.sku}</p>}
                    {item.brand && <p className="text-[10px] text-slate-400 font-medium">{item.brand}</p>}
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded uppercase tracking-wider">
                      {item.category_name}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm font-medium text-slate-700">{item.location_name}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn(
                      "text-2xl font-black tracking-tight",
                      item.below_minimum ? "text-rose-600" : "text-slate-900"
                    )}>
                      {item.quantity}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm font-bold text-slate-500">{item.min_stock}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs font-black text-slate-500 bg-slate-100 px-2 py-1 rounded uppercase tracking-wider">
                      {item.unit}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    {item.below_minimum ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700">
                        <AlertTriangle size={10} /> Bajo mínimo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700">
                        OK
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      {/* Adjust */}
                      <button
                        onClick={() => { setAdjustModal(item); setAdjustQty("0"); }}
                        className="px-2.5 py-1.5 text-xs font-black bg-brand-primary/10 text-brand-primary hover:bg-brand-primary hover:text-white rounded-lg transition-all"
                        title="Ajustar cantidad"
                      >
                        +/−
                      </button>
                      <button
                        onClick={() => openEdit(item)}
                        className="p-2 text-blue-400 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-all"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                  {editingId ? "Editar Stock" : "Agregar Stock"}
                </h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Inventario de consumibles</p>
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-5">
              {/* Product */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Producto *</label>
                <select
                  required
                  disabled={!!editingId}
                  value={form.product_id}
                  onChange={(e) => setForm({ ...form, product_id: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold disabled:opacity-60"
                >
                  <option value="">Seleccionar producto...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}{p.brand ? ` (${p.brand})` : ""}</option>
                  ))}
                </select>
              </div>

              {/* Location */}
              {!editingId && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Ubicación *</label>
                  <select
                    required
                    value={form.location_id}
                    onChange={(e) => setForm({ ...form, location_id: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  >
                    <option value="">Seleccionar ubicación...</option>
                    {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Cantidad</label>
                  <input
                    type="number"
                    min="0"
                    value={form.quantity}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xl focus:ring-2 focus:ring-brand-primary/20 transition-all font-black"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Mínimo</label>
                  <input
                    type="number"
                    min="0"
                    value={form.min_stock}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Unidad</label>
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                >
                  {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {saving ? "Guardando..." : editingId ? "GUARDAR CAMBIOS" : "REGISTRAR STOCK"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADJUST MODAL */}
      {adjustModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-brand-primary/5 border-b border-brand-primary/10 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Ajustar Stock</h2>
                <p className="text-xs text-brand-primary font-bold">{adjustModal.product_name} · {adjustModal.location_name}</p>
              </div>
              <button onClick={() => setAdjustModal(null)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>
            <div className="p-8 space-y-6">
              <div className="text-center">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Cantidad Actual</p>
                <p className="text-5xl font-black text-slate-900">{adjustModal.quantity}</p>
                <p className="text-xs text-slate-400 font-medium">{adjustModal.unit}</p>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">
                  Ajuste (positivo = agregar, negativo = restar)
                </label>
                <input
                  type="number"
                  value={adjustQty}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-3xl focus:ring-2 focus:ring-brand-primary/20 transition-all font-black text-center"
                  placeholder="0"
                />
                <p className="text-center text-xs text-slate-400 font-medium">
                  Resultado: <span className="font-black text-slate-900">
                    {Math.max(0, adjustModal.quantity + Number(adjustQty))} {adjustModal.unit}
                  </span>
                </p>
              </div>
              <button
                onClick={handleAdjust}
                disabled={saving || adjustQty === "0" || adjustQty === ""}
                className="w-full py-4 bg-brand-primary hover:bg-brand-accent text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-lg transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {saving ? "Ajustando..." : "APLICAR AJUSTE"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Stock;
