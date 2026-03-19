import React, { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { formatCurrency, cn } from "@/lib/utils";
import {
  Plus,
  Search,
  CheckCircle2,
  X,
  CalendarDays,
  User,
  QrCode,
  RotateCcw,
} from "lucide-react";

interface Client { id: string; name: string; }
interface Asset  { id: string; asset_code: string; product_name?: string; status?: string; }
interface Location { id: string; name: string; }

interface Rental {
  id: string;
  rental_number: string;
  status: string;
  start_date: string;
  expected_return_date: string;
  actual_return_date: string | null;
  rental_price: number | null;
  deposit: number | null;
  notes: string | null;
  asset_code: string;
  product_name: string;
  product_brand: string | null;
  client_name: string;
  client_phone: string | null;
  is_late: boolean;
}

const STATUS_META: Record<string, { label: string; color: string }> = {
  active:    { label: "Activo",     color: "bg-emerald-50 text-emerald-700" },
  returned:  { label: "Devuelto",   color: "bg-slate-100 text-slate-600" },
  late:      { label: "Vencido",    color: "bg-rose-50 text-rose-700" },
  cancelled: { label: "Cancelado",  color: "bg-slate-100 text-slate-400" },
};

const formDefault = {
  client_id:             "",
  asset_id:              "",
  expected_return_date:  "",
  rental_price:          "",
  deposit:               "",
  notes:                 "",
};

const Alquileres: React.FC = () => {
  const [rentals,    setRentals]    = useState<Rental[]>([]);
  const [clients,    setClients]    = useState<Client[]>([]);
  const [assets,     setAssets]     = useState<Asset[]>([]);
  const [locations,  setLocations]  = useState<Location[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");

  const [isModalOpen,  setIsModalOpen]  = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [returningRental, setReturningRental] = useState<Rental | null>(null);
  const [returnLocation,  setReturnLocation]  = useState("");
  const [returnNotes,     setReturnNotes]     = useState("");
  const [form,    setForm]    = useState({ ...formDefault });
  const [saving,  setSaving]  = useState(false);

  const fetchRentals = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("rental_history").select("*").order("created_at", { ascending: false });
      if (statusFilter !== "Todos") {
        if (statusFilter === "late") query = query.eq("is_late", true);
        else query = query.eq("status", statusFilter);
      }
      if (search) {
        query = query.or(`rental_number.ilike.%${search}%,asset_code.ilike.%${search}%,client_name.ilike.%${search}%`);
      }
      const { data, error } = await query;
      if (error) throw error;
      setRentals(data || []);
    } catch (err) {
      console.error("Error fetching rentals:", err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const fetchCatalogs = async () => {
    const [cRes, aRes, lRes] = await Promise.all([
      supabase.from("clients").select("id, name").eq("is_active", true).order("name"),
      supabase.from("assets").select("id, asset_code, products(name)").eq("status", "disponible").order("asset_code"),
      supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
    ]);
    setClients(cRes.data || []);
    setAssets(
      (aRes.data || []).map((a: any) => ({
        id: a.id,
        asset_code: a.asset_code,
        product_name: a.products?.name,
      }))
    );
    setLocations(lRes.data || []);
  };

  useEffect(() => {
    fetchCatalogs();
  }, []);

  useEffect(() => {
    fetchRentals();
  }, [fetchRentals]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.expected_return_date) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc("rent_asset", {
        p_asset_id:             form.asset_id,
        p_client_id:            form.client_id,
        p_expected_return_date: form.expected_return_date,
        p_rental_price:         form.rental_price ? Number(form.rental_price) : null,
        p_deposit:              form.deposit ? Number(form.deposit) : null,
        p_notes:                form.notes || null,
      });
      if (error) throw error;
      setIsModalOpen(false);
      setForm({ ...formDefault });
      fetchRentals();
      fetchCatalogs();
    } catch (err: any) {
      alert("Error al crear alquiler: " + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleReturn = async () => {
    if (!returningRental || !returnLocation) return;
    setSaving(true);
    try {
      const { error } = await supabase.rpc("return_asset", {
        p_rental_id:      returningRental.id,
        p_to_location_id: returnLocation,
        p_notes:          returnNotes || null,
      });
      if (error) throw error;
      setIsReturnOpen(false);
      setReturningRental(null);
      setReturnLocation("");
      setReturnNotes("");
      fetchRentals();
      fetchCatalogs();
    } catch (err: any) {
      alert("Error al registrar devolución: " + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Alquileres</h1>
          <p className="text-slate-500 font-medium">Gestión de contratos de arrendamiento de equipos</p>
        </div>
        <button
          onClick={() => { setForm({ ...formDefault }); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg shadow-brand-primary/20 hover:bg-brand-accent transition-all active:scale-95"
        >
          <Plus size={20} />
          NUEVO ALQUILER
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-6 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Buscar por N° alquiler, código activo o cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700"
          >
            <option value="Todos">Todos los estados</option>
            <option value="active">Activos</option>
            <option value="late">Vencidos</option>
            <option value="returned">Devueltos</option>
            <option value="cancelled">Cancelados</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse min-w-[900px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              {["N° Alquiler", "Activo", "Cliente", "Inicio", "Vence", "Monto", "Estado", "Acciones"].map((h) => (
                <th key={h} className="px-5 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary mx-auto" />
                </td>
              </tr>
            ) : rentals.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-16 text-center">
                  <CalendarDays size={40} className="mx-auto mb-3 text-slate-200" />
                  <p className="text-slate-400 font-medium">No se encontraron alquileres</p>
                </td>
              </tr>
            ) : (
              rentals.map((r) => {
                const meta = STATUS_META[r.status] ?? { label: r.status, color: "bg-slate-100 text-slate-600" };
                const isLate = r.is_late;
                return (
                  <tr key={r.id} className={cn("hover:bg-slate-50/60 transition-colors group", isLate && r.status !== "returned" && "bg-rose-50/30")}>
                    <td className="px-5 py-4">
                      <span className="text-sm font-black text-slate-900 tracking-tight">{r.rental_number}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <QrCode size={12} className="text-slate-300" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">{r.asset_code}</p>
                          <p className="text-[10px] text-slate-400 font-medium line-clamp-1">{r.product_name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5">
                        <User size={12} className="text-slate-400" />
                        <div>
                          <p className="text-sm font-bold text-slate-800">{r.client_name}</p>
                          {r.client_phone && <p className="text-[10px] text-slate-400 font-medium">{r.client_phone}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-sm font-medium text-slate-600">{r.start_date}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={cn("text-sm font-bold", isLate && r.status === "active" ? "text-rose-600" : "text-slate-600")}>
                        {r.expected_return_date}
                        {isLate && r.status === "active" && (
                          <span className="ml-1.5 text-[9px] font-black bg-rose-100 text-rose-600 px-1.5 py-0.5 rounded uppercase">Vencido</span>
                        )}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-sm font-black text-slate-900 italic">
                        {r.rental_price ? formatCurrency(r.rental_price) : "—"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={cn("px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider", meta.color)}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {(r.status === "active" || r.status === "late") && (
                        <button
                          onClick={() => { setReturningRental(r); setIsReturnOpen(true); }}
                          title="Registrar Devolución"
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg transition-all"
                        >
                          <RotateCcw size={14} />
                          Devolver
                        </button>
                      )}
                      {r.status === "returned" && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                          <CheckCircle2 size={14} className="text-emerald-500" />
                          {r.actual_return_date}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* NEW RENTAL MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="px-8 py-6 bg-amber-50 border-b border-amber-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Nuevo Alquiler</h2>
                <p className="text-xs text-amber-600 font-bold uppercase tracking-widest">Contrato de arrendamiento</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-5 overflow-y-auto custom-scrollbar">
              {/* Client */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Cliente *</label>
                <select
                  required
                  value={form.client_id}
                  onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                >
                  <option value="">Seleccionar cliente...</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* Asset */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Activo a Alquilar *</label>
                <select
                  required
                  value={form.asset_id}
                  onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                >
                  <option value="">Seleccionar equipo disponible...</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>{a.asset_code} — {a.product_name}</option>
                  ))}
                </select>
                {assets.length === 0 && (
                  <p className="text-[10px] text-amber-600 font-bold ml-1">⚠ No hay activos disponibles para alquiler</p>
                )}
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha Inicio</label>
                  <input
                    type="date"
                    value={new Date().toISOString().split("T")[0]}
                    disabled
                    className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl text-sm font-bold text-slate-500 cursor-not-allowed"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Fecha Devolución *</label>
                  <input
                    type="date"
                    required
                    min={new Date(Date.now() + 86400000).toISOString().split("T")[0]}
                    value={form.expected_return_date}
                    onChange={(e) => setForm({ ...form, expected_return_date: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                </div>
              </div>

              {/* Price & Deposit */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Precio Alquiler (S/)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={form.rental_price}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, rental_price: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Depósito (S/)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={form.deposit}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, deposit: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Notas / Condiciones</label>
                <textarea
                  rows={2}
                  placeholder="Condiciones especiales del alquiler..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving || assets.length === 0}
                className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-xl transition-all active:scale-[0.98] mt-2 disabled:opacity-50"
              >
                {saving ? "Registrando..." : "REGISTRAR ALQUILER"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* RETURN MODAL */}
      {isReturnOpen && returningRental && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-emerald-50 border-b border-emerald-100 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Registrar Devolución</h2>
                <p className="text-xs text-emerald-600 font-bold uppercase tracking-widest">{returningRental.rental_number} · {returningRental.asset_code}</p>
              </div>
              <button onClick={() => setIsReturnOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>
            <div className="p-8 space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Destino del equipo *</label>
                <select
                  required
                  value={returnLocation}
                  onChange={(e) => setReturnLocation(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-bold"
                >
                  <option value="">Seleccionar ubicación...</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Observaciones</label>
                <textarea
                  rows={3}
                  placeholder="Estado del equipo al recibir, daños, etc..."
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-medium resize-none"
                />
              </div>
              <button
                onClick={handleReturn}
                disabled={saving || !returnLocation}
                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm uppercase tracking-widest rounded-2xl transition-all active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-emerald-200"
              >
                {saving ? "Procesando..." : "CONFIRMAR DEVOLUCIÓN"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Alquileres;
