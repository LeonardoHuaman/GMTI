import React, { useState, useEffect } from "react";
import { RefreshCw, Save, ShieldCheck, Key } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

const SunatSettings: React.FC = () => {
  const [config, setConfig] = useState({
    client_id: "",
    client_secret: "",
    ruc: "",
    user_sol: "",
    pass_sol: ""
  });
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });
  const [periodo, setPeriodo] = useState(new Date().toISOString().slice(0, 7).replace("-", "")); // YYYYMM

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await supabase.from('sunat_config').select('*').eq('id', 'default').single();
        if (data) {
          setConfig(prev => ({ ...prev, ...data }));
        }
      } catch (err) {
        console.error("Error fetching config", err);
      }
    };
    fetchConfig();
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setMessage({ text: "", type: "" });
    try {
      const { error } = await supabase.from('sunat_config').upsert({ id: 'default', ...config });
      if (error) throw error;
      setMessage({ text: "Configuración guardada correctamente", type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message || "Error al guardar configuración", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setMessage({ text: "Sincronizando con SUNAT SIRE...", type: "info" });
    try {
      // Point to Supabase Edge Function (to be created)
      const { data, error } = await supabase.functions.invoke('sunat-sire-sync', {
        body: { periodo }
      });
      
      if (error) throw error;

      if (data.status === "success") {
        setMessage({ text: `Sincronización exitosa: ${data.count} registros procesados`, type: "success" });
      } else {
        setMessage({ text: data.message, type: "error" });
      }
    } catch (err: any) {
      setMessage({ text: err.message || "Error en la conexión con Supabase Functions", type: "error" });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-brand-primary/10 rounded-lg text-brand-primary">
            <Key size={20} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Credenciales SUNAT API</h3>
            <p className="text-sm text-slate-500 font-medium">Configura el Client ID y Secret del portal SOL</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Client ID</label>
            <input 
              type="text" 
              value={config.client_id}
              onChange={e => setConfig({...config, client_id: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-mono"
              placeholder="Ej: a1b2c3d4..."
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Client Secret</label>
            <input 
              type="password" 
              value={config.client_secret}
              onChange={e => setConfig({...config, client_secret: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all font-mono"
              placeholder="••••••••••••"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">RUC</label>
            <input 
              type="text" 
              value={config.ruc}
              onChange={e => setConfig({...config, ruc: e.target.value})}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all"
              placeholder="2060..."
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Usuario SOL</label>
                <input 
                type="text" 
                value={config.user_sol}
                onChange={e => setConfig({...config, user_sol: e.target.value})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all"
                placeholder="MODDATOS"
                />
            </div>
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">Clave SOL</label>
                <input 
                type="password" 
                value={config.pass_sol}
                onChange={e => setConfig({...config, pass_sol: e.target.value})}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all"
                placeholder="••••••••"
                />
            </div>
          </div>
        </div>

        <button 
          onClick={handleSave}
          disabled={loading}
          className="mt-6 w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? <RefreshCw className="animate-spin" size={18} /> : <Save size={18} />}
          GUARDAR CREDENCIALES
        </button>
      </div>

      <div className="bg-linear-to-br from-indigo-600 to-brand-primary rounded-2xl p-6 text-white shadow-lg overflow-hidden relative group">
        <div className="relative z-10">
            <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-white/20 rounded-lg backdrop-blur-md">
                    <ShieldCheck size={20} />
                </div>
                <h3 className="text-lg font-bold">Sincronización SIRE</h3>
            </div>
            <p className="text-blue-100 text-sm mb-6 max-w-sm">
                Conéctate directamente con la plataforma SIRE de SUNAT para descargar la propuesta de ventas del mes.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
                <input 
                    type="text" 
                    value={periodo}
                    onChange={e => setPeriodo(e.target.value)}
                    className="flex-1 px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder:text-blue-200/50 focus:bg-white/20 focus:outline-none transition-all font-bold"
                    placeholder="YYYYMM (Ej: 202310)"
                />
                <button 
                    onClick={handleSync}
                    disabled={syncing || !config.client_id}
                    className="px-6 py-3 bg-white text-brand-primary font-black rounded-xl hover:bg-blue-50 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                    {syncing ? <RefreshCw className="animate-spin" size={20} /> : <RefreshCw size={20} />}
                    SINCRONIZAR AHORA
                </button>
            </div>
        </div>
        <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-white/5 rounded-full blur-3xl group-hover:scale-125 transition-transform duration-700" />
      </div>

      {message.text && (
        <div className={cn(
          "p-4 rounded-xl border animate-in slide-in-from-top-2",
          message.type === 'success' ? "bg-emerald-50 border-emerald-100 text-emerald-700" : 
          message.type === 'error' ? "bg-red-50 border-red-100 text-red-700" :
          "bg-blue-50 border-blue-100 text-blue-700"
        )}>
          <p className="text-sm font-bold flex items-center gap-2">
            {message.text}
          </p>
        </div>
      )}
    </div>
  );
};

export default SunatSettings;
