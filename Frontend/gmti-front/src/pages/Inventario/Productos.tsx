import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Package,
  Tag,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";

interface Category { id: string; name: string; }
interface Product {
  id: string;
  name: string;
  category_id: string;
  brand: string | null;
  model: string | null;
  sku: string | null;
  description: string | null;
  is_asset: boolean;
  created_at: string;
  // joined
  category_name?: string;
}

const formDefault = {
  name:        "",
  category_id: "",
  brand:       "",
  model:       "",
  sku:         "",
  description: "",
  is_asset:    true,
};

const Productos: React.FC = () => {
  const [products,    setProducts]    = useState<Product[]>([]);
  const [categories,  setCategories]  = useState<Category[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState("");
  const [catFilter,   setCatFilter]   = useState("Todos");
  const [typeFilter,  setTypeFilter]  = useState<"Todos" | "asset" | "stock">("Todos");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId,   setEditingId]   = useState<string | null>(null);
  const [form,        setForm]        = useState({ ...formDefault });
  const [saving,      setSaving]      = useState(false);
  
  // New category state
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("products")
        .select("id, name, category_id, brand, model, sku, description, is_asset, created_at, product_categories(name)")
        .order("name");

      if (search)              query = query.or(`name.ilike.%${search}%,brand.ilike.%${search}%,model.ilike.%${search}%,sku.ilike.%${search}%`);
      if (catFilter !== "Todos") query = query.eq("category_id", catFilter);
      if (typeFilter === "asset") query = query.eq("is_asset", true);
      if (typeFilter === "stock") query = query.eq("is_asset", false);

      const { data, error } = await query;
      if (error) throw error;
      setProducts(
        (data || []).map((p: any) => ({
          ...p,
          category_name: p.product_categories?.name,
        }))
      );
    } catch (err) {
      console.error("Error fetching products:", err);
    } finally {
      setLoading(false);
    }
  }, [search, catFilter, typeFilter]);

  const fetchCategories = async () => {
    const { data } = await supabase.from("product_categories").select("id, name").order("name");
    setCategories(data || []);
  };

  useEffect(() => { fetchCategories(); }, []);
  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let finalCategoryId = form.category_id;

      // Si el usuario está creando una categoría nueva
      if (isAddingCategory && newCatName.trim()) {
        const { data: catData, error: catError } = await supabase
          .from("product_categories")
          .insert([{ name: newCatName.trim() }])
          .select("id")
          .single();
        if (catError) throw catError;
        finalCategoryId = catData.id;
        fetchCategories(); // Refrescar catálogos
      } else if (!finalCategoryId) {
        throw new Error("Debe seleccionar o crear una categoría");
      }

      const payload = {
        name:        form.name,
        category_id: finalCategoryId,
        brand:       form.brand       || null,
        model:       form.model       || null,
        sku:         form.sku         || null,
        description: form.description || null,
        is_asset:    form.is_asset,
      };
      if (editingId) {
        await supabase.from("products").update(payload).eq("id", editingId);
      } else {
        await supabase.from("products").insert([payload]);
      }
      closeModal();
      fetchProducts();
    } catch (err: any) {
      alert("Error al guardar: " + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este producto? Solo es posible si no tiene activos o stock asociado.")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) alert("No se pudo eliminar: " + error.message);
    else fetchProducts();
  };

  const openEdit = (p: Product) => {
    setForm({
      name:        p.name,
      category_id: p.category_id,
      brand:       p.brand       || "",
      model:       p.model       || "",
      sku:         p.sku         || "",
      description: p.description || "",
      is_asset:    p.is_asset,
    });
    setEditingId(p.id);
    setIsAddingCategory(false);
    setNewCatName("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setForm({ ...formDefault });
    setEditingId(null);
    setIsAddingCategory(false);
    setNewCatName("");
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Productos y Modelos</h1>
          <p className="text-slate-500 font-medium">Catálogo de tipos de equipos, herramientas y consumibles</p>
        </div>
        <button
          onClick={() => { closeModal(); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg shadow-brand-primary/20 hover:bg-brand-accent transition-all active:scale-95"
        >
          <Plus size={20} />
          NUEVO PRODUCTO
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-5 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Buscar por nombre, marca, modelo o SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700"
          >
            <option value="Todos">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700"
          >
            <option value="Todos">Todos los tipos</option>
            <option value="asset">Solo Activos</option>
            <option value="stock">Solo Stock</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse min-w-[800px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {["Nombre", "Categoría", "Marca / Modelo", "SKU", "Tipo", "Acciones"].map((h) => (
                <th key={h} className="px-5 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr><td colSpan={6} className="py-12 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary mx-auto" />
              </td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={6} className="py-16 text-center">
                <Package size={40} className="mx-auto mb-3 text-slate-200" />
                <p className="text-slate-400 font-medium">No se encontraron productos</p>
                <p className="text-xs text-slate-400 mt-1">Registra al menos un producto para poder crear activos</p>
              </td></tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60 transition-colors group">
                  <td className="px-5 py-4">
                    <p className="text-sm font-bold text-slate-900">{p.name}</p>
                    {p.description && (
                      <p className="text-[10px] text-slate-400 font-medium line-clamp-1 mt-0.5">{p.description}</p>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-xs font-bold text-brand-primary bg-brand-primary/10 px-2.5 py-1 rounded-lg">
                      {p.category_name}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-sm font-bold text-slate-700">{p.brand || "—"}</p>
                    <p className="text-[10px] text-slate-400 font-medium">{p.model || ""}</p>
                  </td>
                  <td className="px-5 py-4">
                    {p.sku ? (
                      <span className="text-[10px] font-black text-slate-500 bg-slate-100 px-2 py-1 rounded uppercase tracking-widest">
                        {p.sku}
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider",
                      p.is_asset
                        ? "bg-indigo-50 text-indigo-700"
                        : "bg-teal-50 text-teal-700"
                    )}>
                      {p.is_asset ? (
                        <><Tag size={10} /> Activo</>
                      ) : (
                        <><Tag size={10} /> Stock</>
                      )}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEdit(p)}
                        className="p-2 text-blue-400 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-all"
                        title="Editar"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(p.id)}
                        className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all"
                        title="Eliminar"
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

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                  {editingId ? "Editar Producto" : "Nuevo Producto"}
                </h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Catálogo de modelos</p>
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-5 overflow-y-auto custom-scrollbar">
              {/* Name */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Nombre del Producto *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Laptop Dell Latitude 5400"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                />
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between ml-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Categoría *</label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory(!isAddingCategory);
                      setForm({ ...form, category_id: "" });
                      setNewCatName("");
                    }}
                    className="text-[10px] font-black text-brand-primary hover:text-brand-accent transition-colors uppercase"
                  >
                    {isAddingCategory ? "Seleccionar Existente" : "+ Crear Nueva"}
                  </button>
                </div>
                
                {isAddingCategory ? (
                  <input
                    type="text"
                    required
                    placeholder="Escriba la nueva categoría..."
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-brand-primary/40 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                ) : (
                  <select
                    required
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  >
                    <option value="">Seleccionar categoría...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {/* Brand & Model */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Marca</label>
                  <input
                    type="text"
                    placeholder="Dell, HP, Bosch..."
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Modelo</label>
                  <input
                    type="text"
                    placeholder="Latitude 5400, G5 15..."
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                  />
                </div>
              </div>

              {/* SKU */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">SKU / Código interno</label>
                <input
                  type="text"
                  placeholder="PROD-001"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium"
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Descripción</label>
                <textarea
                  rows={2}
                  placeholder="Especificaciones u observaciones adicionales..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium resize-none"
                />
              </div>

              {/* is_asset toggle */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <div>
                  <p className="text-sm font-black text-slate-900">Tipo de control</p>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {form.is_asset
                      ? "Activo individual — cada unidad tiene su propio código AST"
                      : "Stock por cantidad — se controla por cantidad total"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, is_asset: !form.is_asset })}
                  className="transition-colors"
                >
                  {form.is_asset ? (
                    <ToggleRight size={40} className="text-brand-primary" />
                  ) : (
                    <ToggleLeft size={40} className="text-slate-300" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.98] mt-2 disabled:opacity-50"
              >
                {saving ? "Guardando..." : editingId ? "GUARDAR CAMBIOS" : "REGISTRAR PRODUCTO"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Productos;
