import React, { useEffect, useState, useCallback, useRef } from "react";
import { Loader2, Search, ChevronDown, CheckCircle2, FolderCheck, Printer, X, Save, Upload } from "lucide-react";
import Papa from "papaparse";
import { supabase } from "@/lib/supabase";
import { Table } from "@/components/Table";
import { cn } from "@/lib/utils";
import type { Compra } from "@/types";

const ControlCompras: React.FC = () => {
  // Load filters from localStorage
  const savedFilters = JSON.parse(localStorage.getItem('compras_filters') || '{}');
  
  const [compras, setCompras] = useState<Compra[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState(savedFilters.searchTerm || "");
  const [monedaFilter, setMonedaFilter] = useState<string>(savedFilters.monedaFilter || "");
  const [startDate, setStartDate] = useState(savedFilters.startDate || "");
  const [endDate, setEndDate] = useState(savedFilters.endDate || "");
  const [allMissingItems, setAllMissingItems] = useState<Compra[]>([]);
  const [editingCompra, setEditingCompra] = useState<Compra | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Save filters to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('compras_filters', JSON.stringify({
      searchTerm,
      monedaFilter,
      startDate,
      endDate
    }));
  }, [searchTerm, monedaFilter, startDate, endDate]);

  const fetchCompras = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('compras')
        .select('*', { count: 'exact' });

      if (searchTerm) {
        query = query.or(`razon_social.ilike.%${searchTerm}%,numero_cp.ilike.%${searchTerm}%,numero_doc_identidad.ilike.%${searchTerm}%`);
      }

      if (monedaFilter) {
        query = query.eq('moneda', monedaFilter);
      }

      if (startDate) {
        query = query.gte('fecha_emision', startDate);
      }

      if (endDate) {
        query = query.lte('fecha_emision', endDate);
      }

      const { data, count, error: fetchError } = await query
        .order('fecha_emision', { ascending: false })
        .order('created_at', { ascending: false })
        .range(from, to);

      if (fetchError) throw fetchError;
      
      setCompras(data as Compra[] || []);
      setTotal(count || 0);
    } catch (err: any) {
      console.error(err);
      setError("Error al cargar las compras");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, searchTerm, monedaFilter, startDate, endDate]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, monedaFilter, startDate, endDate, pageSize]);

  useEffect(() => {
    fetchCompras();

    const channel = supabase
      .channel('compras-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'compras' },
        () => fetchCompras()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchCompras]);

  const toggleCheck = async (id: string, field: keyof Compra, value: boolean) => {
    // Optimistic update
    setCompras(prev => prev.map(c => c.id === id ? { ...c, [field]: !value } : c));

    try {
      const { error: updateError } = await supabase
        .from('compras')
        .update({ [field]: !value })
        .eq('id', id);

      if (updateError) {
        // Rollback if error
        setCompras(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
        throw updateError;
      }
    } catch (err) {
      console.error("Error updating checklist:", err);
      alert("Error al actualizar");
    }
  };

  const handleSaveEdit = async () => {
    if (!editingCompra) return;
    setIsSaving(true);
    try {
      const { error: updateError } = await supabase
        .from('compras')
        .update({
          fecha_emision: editingCompra.fecha_emision,
          moneda: editingCompra.moneda,
          serie_cdp: editingCompra.serie_cdp,
          numero_cp: editingCompra.numero_cp,
          numero_doc_identidad: editingCompra.numero_doc_identidad,
          razon_social: editingCompra.razon_social,
          bi_gravado_dg: editingCompra.bi_gravado_dg,
          igv_ipm_dg: editingCompra.igv_ipm_dg,
          total_cp: editingCompra.total_cp,
          tipo_cambio: editingCompra.moneda === 'USD' ? editingCompra.tipo_cambio : null
        })
        .eq('id', editingCompra.id);

      if (updateError) throw updateError;
      
      setCompras(prev => prev.map(c => c.id === editingCompra.id ? editingCompra : c));
      setEditingCompra(null);
    } catch (err) {
      console.error("Error saving edit:", err);
      alert("Error al guardar los cambios");
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const data = results.data as any[];
          if (!data || data.length === 0) {
            alert("El archivo CSV está vacío o es inválido.");
            setIsImporting(false);
            return;
          }

          // Consultar todas las filas existentes mediante paginación para no duplicar registros antiguos
          let allExisting: any[] = [];
          let toFetch = true;
          let from = 0;
          const pageSize = 1000;
          while (toFetch) {
            const { data: pageData, error: pageError } = await supabase
              .from('compras')
              .select('numero_cp, serie_cdp, numero_doc_identidad')
              .range(from, from + pageSize - 1);
            
            if (pageError) break;
            if (pageData && pageData.length > 0) {
              allExisting = [...allExisting, ...pageData];
              from += pageSize;
              if (pageData.length < pageSize) toFetch = false;
            } else {
              toFetch = false;
            }
          }
          
          const existingSet = new Set(allExisting.map(r => `${r.numero_cp}-${r.serie_cdp}-${r.numero_doc_identidad}`));

          const payloadToInsert: any[] = [];
          
          for (const row of data) {
             let fechaFormat = row['Fecha de emisión'] || row['Fecha Emisión'] || row['fecha_emision'];
             if (!fechaFormat) continue;

             if (fechaFormat.includes('/')) {
                const parts = fechaFormat.split('/');
                if (parts.length === 3) {
                   const [d, m, y] = parts;
                   if (y.length === 4) {
                      fechaFormat = `${y}-${m}-${d}`;
                   }
                }
             }

             const rawNumCp = row['Nro CP o Doc. Nro Inicial (Rango)'] || row['Nro CP'] || row['Número CP'] || row['numero_cp'] || row['Nro. CP'];
             const numCp = rawNumCp ? rawNumCp.toString().trim().padStart(6, '0') : rawNumCp;
             const serieCdp = row['Serie del CDP'] || row['Serie de comprobante'] || row['Serie'] || row['serie_cdp'];
             const numDoc = row['Nro Doc Identidad'] || row['Número de documento de identidad'] || row['numero_doc_identidad'] || row['Número de RUC'] || row['RUC'];
             
             // Evaluar la razón social del PR0VEEDOR (generalmente "Apellidos Nombres/ Razón  Social" con doble espacio al final, o "Apellidos Nombres/ Razón Social")
             // Evitamos la que dice "o Razón social" (con "o") porque en el CSV de SUNAT es la del cliente.
             const rsKeys = Object.keys(row).filter(k => 
                 (k.toLowerCase().includes('social') || k.toLowerCase().includes('razón') || k.toLowerCase().includes('apellidos')) && 
                 !k.toLowerCase().includes('o razón social')
             );
             const razonSocial = row['Apellidos Nombres/ Razón  Social'] || row['Apellidos Nombres/ Razón Social'] || (rsKeys.length > 0 ? row[rsKeys[0]] : row['razon_social']);

             if (!numCp || !serieCdp || !numDoc) continue; 
             
             const uniqueKey = `${numCp}-${serieCdp}-${numDoc}`;
             if (existingSet.has(uniqueKey)) {
                continue; // fila repetida, ignorar
             }

             const parseMonto = (val: string | number) => {
               if (typeof val === 'number') return val;
               if (!val) return 0;
               const cleaned = val.toString().replace(/,/g, '');
               return parseFloat(cleaned) || 0;
             };

             payloadToInsert.push({
               fecha_emision: fechaFormat,
               serie_cdp: serieCdp,
               numero_cp: numCp,
               numero_doc_identidad: numDoc,
               razon_social: razonSocial || '-',
               bi_gravado_dg: parseMonto(row['BI Gravado DG'] || row['bi_gravado_dg']),
               igv_ipm_dg: parseMonto(row['IGV / IPM DG'] || row['igv_ipm_dg']),
               total_cp: parseMonto(row['Total CP'] || row['total_cp']),
               moneda: row['Moneda'] || row['moneda'] || 'PEN',
               tipo_cambio: parseMonto(row['Tipo de Cambio'] || row['tipo_cambio']) || null
             });
             
             existingSet.add(uniqueKey); // Evitar repetidos internamente en el mismo csv
          }

          if (payloadToInsert.length === 0) {
             alert("No se encontraron registros nuevos válidos para importar. Es probable que todos ya se hayan subido anteriormente.");
             return;
          }

          const { error: insertError } = await supabase.from('compras').insert(payloadToInsert);
          
          if (insertError) {
             alert(`Error al guardar en la BD: \n${insertError.message}`);
          } else {
             alert(`¡Éxito! Se han importado ${payloadToInsert.length} filas nuevas correctamente.`);
             fetchCompras(); // Recargar la tabla
          }

        } catch (err) {
          console.error("Error procesando CSV:", err);
          alert("Ocurrió un error leyendo el archivo.");
        } finally {
          setIsImporting(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      },
      error: (err) => {
        alert("Fallo la lectura del CSV: " + err.message);
        setIsImporting(false);
      }
    });
  };

  const handlePrint = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('compras')
        .select('*')
        .or('has_comprobante.eq.false,in_folder.eq.false');

      if (searchTerm) {
        query = query.or(`razon_social.ilike.%${searchTerm}%,numero_cp.ilike.%${searchTerm}%,numero_doc_identidad.ilike.%${searchTerm}%`);
      }
      if (monedaFilter) {
        query = query.eq('moneda', monedaFilter);
      }
      if (startDate) {
        query = query.gte('fecha_emision', startDate);
      }
      if (endDate) {
        query = query.lte('fecha_emision', endDate);
      }

      const { data, error: printError } = await query
        .order('fecha_emision', { ascending: false })
        .order('created_at', { ascending: false });

      if (printError) throw printError;

      if (!data || data.length === 0) {
        alert("No hay documentos faltantes con los filtros seleccionados.");
        setLoading(false);
        return;
      }

      setAllMissingItems(data as Compra[]);
      
      // Crear un iframe invisible para la impresión
      let iframe = document.getElementById('print-iframe') as HTMLIFrameElement;
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'print-iframe';
        iframe.style.position = 'absolute';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = 'none';
        document.body.appendChild(iframe);
      }

      const html = `
        <html>
          <head>
            <title>Reporte de Faltantes</title>
            <style>
              @page { size: portrait; margin: 1.5cm; }
              body { font-family: sans-serif; padding: 0; margin: 0; color: #1e293b; }
              header { border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
              h1 { font-size: 18pt; margin: 0; text-transform: uppercase; }
              .meta { font-size: 9pt; color: #64748b; margin-top: 5px; }
              table { width: 100%; border-collapse: collapse; }
              th, td { border: 1px solid #000; padding: 6px 8px; font-size: 9pt; text-align: left; line-height: 1.2; }
              th { background-color: #f1f5f9; font-weight: bold; }
              .text-right { text-align: right; }
              .text-red { color: #dc2626; font-weight: bold; }
              .text-green { color: #16a34a; }
              .font-bold { font-weight: bold; }
            </style>
          </head>
          <body>
            <header>
              <h1>Reporte de Compras: Documentos Faltantes</h1>
              <div class="meta">
                Generado: ${new Date().toLocaleString('es-PE')}<br>
                Filtros: ${startDate || 'Inicio'} - ${endDate || 'Hoy'} | Moneda: ${monedaFilter || 'Todas'}<br>
                Total registros: ${data.length}
              </div>
            </header>
            <table>
              <thead>
                <tr>
                  <th style="width: 70px;">Fecha</th>
                  <th style="width: 100px;">Documento</th>
                  <th>Proveedor / RUC</th>
                  <th style="width: 90px;">Monto</th>
                  <th>Faltantes</th>
                </tr>
              </thead>
              <tbody>
                ${(data as Compra[]).map(item => `
                  <tr>
                    <td>${formatDate(item.fecha_emision)}</td>
                    <td class="font-bold">${item.serie_cdp}-${item.numero_cp}</td>
                    <td><div class="font-bold">${item.razon_social}</div><small>${item.numero_doc_identidad}</small></td>
                    <td class="text-right font-bold">${item.moneda} ${item.total_cp.toFixed(2)}</td>
                    <td>
                      <span class="${item.has_comprobante ? 'text-green' : 'text-red'}">Comp: ${item.has_comprobante ? 'SÍ' : 'NO'}</span> | 
                      <span class="${item.in_folder ? 'text-green' : 'text-red'}">Folder: ${item.in_folder ? 'SÍ' : 'NO'}</span>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </body>
        </html>
      `;

      const doc = iframe.contentWindow?.document || iframe.contentDocument;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();

        // Esperar a que el contenido cargue antes de imprimir
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setLoading(false);
        }, 500);
      }

    } catch (err) {
      console.error("Error generating report:", err);
      alert("Error al generar el reporte");
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString("es-PE", { timeZone: "UTC" });
  };

  const formatCurrency = (val: number, moneda: string) => 
    new Intl.NumberFormat("es-PE", { 
        style: "currency", 
        currency: moneda === 'USD' ? 'USD' : 'PEN' 
    }).format(val);

  const columns = [
    { 
      header: "Fecha", 
      accessor: (c: Compra) => <span className="text-[11px] text-slate-500 font-bold">{formatDate(c.fecha_emision)}</span>,
      className: "px-2 py-2 w-[85px]"
    },
    { 
      header: "Documento", 
      accessor: (c: Compra) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-slate-900 text-[12px]">{c.serie_cdp}-{c.numero_cp}</span>
          <span className="text-[10px] text-slate-400 uppercase font-black">{c.moneda}</span>
        </div>
      ),
      className: "px-2 py-2 w-[115px]"
    },
    { 
      header: "Proveedor", 
      accessor: (c: Compra) => (
        <div className="flex flex-col max-w-[200px]">
          <span className="font-bold text-slate-800 truncate text-[12px]" title={c.razon_social}>{c.razon_social}</span>
          <span className="text-[10px] text-slate-400 font-mono font-medium">{c.numero_doc_identidad}</span>
        </div>
      ),
      className: "px-2 py-2"
    },
    { 
      header: "Gravado", 
      accessor: (c: Compra) => <span className="font-medium text-slate-600 font-mono text-[11px]">{formatCurrency(c.bi_gravado_dg, c.moneda)}</span>,
      className: "px-2 py-2 w-[95px] text-right"
    },
    { 
      header: "IGV", 
      accessor: (c: Compra) => <span className="font-medium text-slate-600 font-mono text-[11px]">{formatCurrency(c.igv_ipm_dg, c.moneda)}</span>,
      className: "px-2 py-2 w-[95px] text-right"
    },
    { 
      header: "Total", 
      accessor: (c: Compra) => <span className="font-black text-brand-primary font-mono text-[12px]">{formatCurrency(c.total_cp, c.moneda)}</span>,
      className: "px-2 py-2 w-[110px] text-right"
    },
    { 
      header: "Comp.", 
      accessor: (c: Compra) => (
        <div className="flex justify-center">
          <button 
            onClick={(e) => { e.stopPropagation(); toggleCheck(c.id, 'has_comprobante', c.has_comprobante); }}
            className={cn(
              "p-0.5 rounded transition-all",
              c.has_comprobante ? "text-emerald-600 bg-emerald-50 hover:bg-emerald-100" : "text-slate-200 hover:text-slate-300 bg-slate-50"
            )}
          >
            <CheckCircle2 size={16} />
          </button>
        </div>
      ),
      className: "px-1 py-2 w-[50px] text-center"
    },
    { 
      header: "Detrac.", 
      accessor: (c: Compra) => (
        <div className="flex justify-center">
          <button 
            onClick={(e) => { e.stopPropagation(); toggleCheck(c.id, 'has_detraccion', c.has_detraccion); }}
            className={cn(
              "p-0.5 rounded transition-all",
              c.has_detraccion ? "text-amber-600 bg-amber-50 hover:bg-amber-100" : "text-slate-200 hover:text-slate-300 bg-slate-50"
            )}
          >
            <CheckCircle2 size={16} />
          </button>
        </div>
      ),
      className: "px-1 py-2 w-[55px] text-center"
    },
    { 
      header: "Folder", 
      accessor: (c: Compra) => (
        <div className="flex justify-center">
          <button 
            onClick={(e) => { e.stopPropagation(); toggleCheck(c.id, 'in_folder', c.in_folder); }}
            className={cn(
              "p-0.5 rounded transition-all",
              c.in_folder ? "text-blue-600 bg-blue-50 hover:bg-blue-100" : "text-slate-200 hover:text-slate-300 bg-slate-50"
            )}
          >
            <FolderCheck size={16} />
          </button>
        </div>
      ),
      className: "px-1 py-2 w-[50px] text-center"
    }
  ];

  return (
    <>
      <style>{`
        @media print {
          /* Remplazo total de visibilidad para evitar cortes */
          html, body, #root, .app-container, .main-content, .page-wrapper, main {
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            display: block !important;
            position: relative !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          /* Ocultar elementos innecesarios */
          .no-print, nav, aside, footer, header, button, .lucide {
            display: none !important;
          }

          /* Solo mostrar el reporte */
          .print-report-container {
            display: block !important;
            visibility: visible !important;
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            z-index: 9999 !important;
            background: white !important;
          }

          @page {
            margin: 1.5cm;
            size: portrait;
          }

          .report-header {
            border-bottom: 2px solid #000;
            padding-bottom: 10px;
            margin-bottom: 20px;
          }

          .report-table {
            width: 100%;
            border-collapse: collapse;
          }

          .report-table th, .report-table td {
            border: 1px solid #000;
            padding: 5px 8px;
            font-size: 9pt;
            text-align: left;
            line-break: anywhere;
          }

          .report-table th {
            background-color: #f1f5f9 !important;
            -webkit-print-color-adjust: exact;
          }

          .text-red { color: #d00 !important; font-weight: bold; }
          .text-green { color: #080 !important; }
        }

        /* Ocultar el reporte en pantalla normal */
        .print-report-container {
          display: none;
        }
      `}</style>

      {/* REPORTE PARA IMPRESIÓN */}
      <div className="print-report-container">
        <div className="report-header">
          <h1 style={{fontSize: '18pt', fontWeight: 'bold', textTransform: 'uppercase'}}>Reporte de Compras: Documentos Faltantes</h1>
          <div style={{fontSize: '10pt', color: '#666', marginTop: '5px'}}>
            <p><strong>Generado:</strong> {new Date().toLocaleString('es-PE')}</p>
            <p><strong>Filtros:</strong> {startDate || 'Inicio'} - {endDate || 'Hoy'} | Moneda: {monedaFilter || 'Todas'}</p>
            <p><strong>Total con faltantes:</strong> {allMissingItems.length}</p>
          </div>
        </div>

        <table className="report-table">
          <thead>
            <tr>
              <th style={{width: '70px'}}>Fecha</th>
              <th style={{width: '90px'}}>Documento</th>
              <th>Proveedor / RUC</th>
              <th style={{width: '90px'}}>Monto</th>
              <th>Faltantes</th>
            </tr>
          </thead>
          <tbody>
            {allMissingItems.map((item) => (
              <tr key={item.id}>
                <td>{formatDate(item.fecha_emision)}</td>
                <td><span style={{fontWeight: 'bold'}}>{item.serie_cdp}-{item.numero_cp}</span></td>
                <td>
                  <div style={{fontWeight: 'bold'}}>{item.razon_social}</div>
                  <div style={{fontSize: '8pt'}}>{item.numero_doc_identidad}</div>
                </td>
                <td style={{textAlign: 'right'}}><strong>{item.moneda} {item.total_cp.toFixed(2)}</strong></td>
                <td>
                  <span className={item.has_comprobante ? "text-green" : "text-red"}>
                    {item.has_comprobante ? "Comp: SÍ" : "Comp: NO"}
                  </span>
                  {" | "}
                  <span className={item.in_folder ? "text-green" : "text-red"}>
                    {item.in_folder ? "Folder: SÍ" : "Folder: NO"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-6 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight text-gradient">Control de Compras</h1>
            <p className="text-slate-500 mt-1 text-sm md:text-base">Visualización y control de documentos de compra</p>
          </div>
          <div className="flex flex-col md:flex-row gap-2">
            <input 
              type="file" 
              accept=".csv" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleImportCSV} 
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-all shadow-lg active:scale-95 font-bold text-sm disabled:opacity-70 disabled:active:scale-100"
            >
              {isImporting ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
              {isImporting ? "Cargando..." : "Importar CSV"}
            </button>
            <button 
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-all shadow-lg active:scale-95 font-bold text-sm"
            >
              <Printer size={18} />
              Imprimir Faltantes
            </button>
          </div>
        </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <div className="lg:col-span-6 relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-primary" size={18} />
          <input 
            type="text" 
            placeholder="Buscar por proveedor, RUC or CP..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-full pl-10 pr-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all text-sm"
          />
        </div>

        <div className="lg:col-span-4 grid grid-cols-2 gap-2 h-full">
          <div className="relative">
            <input 
              type="date" 
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-full px-2 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 text-[10px] font-bold focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all"
            />
            <span className="absolute -top-1.5 left-2 px-1 bg-white text-[7px] text-slate-400 font-black uppercase tracking-widest">Desde</span>
          </div>
          <div className="relative">
            <input 
              type="date" 
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full h-full px-2 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 text-[10px] font-bold focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all"
            />
            <span className="absolute -top-1.5 left-2 px-1 bg-white text-[7px] text-slate-400 font-black uppercase tracking-widest">Hasta</span>
          </div>
        </div>

        <div className="lg:col-span-2 relative">
          <select 
            value={monedaFilter}
            onChange={(e) => setMonedaFilter(e.target.value)}
            className="w-full h-full px-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 font-bold focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all appearance-none cursor-pointer text-xs"
          >
            <option value="">MONEDAS</option>
            <option value="PEN">PEN</option>
            <option value="USD">USD</option>
          </select>
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-brand-surface rounded-2xl border border-slate-200 border-dashed shadow-sm">
          <Loader2 className="w-10 h-10 text-brand-primary animate-spin" />
          <p className="text-slate-500 mt-4 font-medium">Obteniendo datos de compras...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-600">
          <p>{error}</p>
        </div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden border border-slate-200 shadow-xl">
          <Table
            columns={columns}
            data={compras}
            total={total}
            currentPage={currentPage}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            onRowClick={(item) => setEditingCompra({ ...item })}
          />
        </div>
      )}

      {/* Modal Edición */}
      {editingCompra && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="p-5 md:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h2 className="text-xl font-bold text-slate-800">
                Editar Compra
              </h2>
              <button 
                onClick={() => setEditingCompra(null)}
                className="p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-600 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-5 md:p-6 overflow-y-auto flex-1 text-left">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Fecha Emisión</label>
                  <input 
                    type="date"
                    value={editingCompra.fecha_emision?.split('T')[0] || ""}
                    onChange={(e) => setEditingCompra({...editingCompra, fecha_emision: e.target.value})}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Moneda {editingCompra.moneda === 'USD' && '& Tipo Cambio'}</label>
                  <div className="flex gap-2">
                    <select 
                      value={editingCompra.moneda || "PEN"}
                      onChange={(e) => setEditingCompra({...editingCompra, moneda: e.target.value})}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none"
                    >
                      <option value="PEN">PEN</option>
                      <option value="USD">USD</option>
                    </select>
                    {editingCompra.moneda === 'USD' && (
                      <input 
                        type="number"
                        step="0.001"
                        placeholder="T.C."
                        value={editingCompra.tipo_cambio || ""}
                        onChange={(e) => setEditingCompra({...editingCompra, tipo_cambio: parseFloat(e.target.value) || undefined})}
                        className="w-24 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none font-mono"
                        title="Tipo de Cambio"
                      />
                    )}
                  </div>
                </div>
                
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Serie CDP</label>
                  <input 
                    type="text"
                    value={editingCompra.serie_cdp || ""}
                    onChange={(e) => setEditingCompra({...editingCompra, serie_cdp: e.target.value})}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">N° CP</label>
                  <input 
                    type="text"
                    value={editingCompra.numero_cp || ""}
                    onChange={(e) => setEditingCompra({...editingCompra, numero_cp: e.target.value})}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">RUC Proveedor</label>
                  <input 
                    type="text"
                    value={editingCompra.numero_doc_identidad || ""}
                    onChange={(e) => setEditingCompra({...editingCompra, numero_doc_identidad: e.target.value})}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none"
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Razón Social</label>
                  <input 
                    type="text"
                    value={editingCompra.razon_social || ""}
                    onChange={(e) => setEditingCompra({...editingCompra, razon_social: e.target.value})}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Gravado</label>
                  <input 
                    type="number"
                    step="0.01"
                    value={editingCompra.bi_gravado_dg || 0}
                    onChange={(e) => {
                      const newGravado = parseFloat(e.target.value) || 0;
                      setEditingCompra({
                        ...editingCompra, 
                        bi_gravado_dg: newGravado,
                        total_cp: Number((newGravado + (editingCompra.igv_ipm_dg || 0)).toFixed(2))
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">IGV</label>
                  <input 
                    type="number"
                    step="0.01"
                    value={editingCompra.igv_ipm_dg || 0}
                    onChange={(e) => {
                      const newIgv = parseFloat(e.target.value) || 0;
                      setEditingCompra({
                        ...editingCompra, 
                        igv_ipm_dg: newIgv,
                        total_cp: Number(((editingCompra.bi_gravado_dg || 0) + newIgv).toFixed(2))
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-primary outline-none font-mono"
                  />
                </div>
                <div className="space-y-1 md:col-span-2 mt-2 pt-2 border-t border-slate-100">
                  <label className="text-xs font-bold text-slate-500 uppercase">Total comprobante</label>
                  <input 
                    type="number"
                    step="0.01"
                    value={editingCompra.total_cp || 0}
                    onChange={(e) => setEditingCompra({...editingCompra, total_cp: parseFloat(e.target.value) || 0})}
                    className="w-full px-4 py-3 border-2 border-brand-primary/20 bg-brand-primary/5 rounded-xl font-bold text-brand-primary text-xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none font-mono transition-colors"
                  />
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50/50">
              <button
                onClick={() => setEditingCompra(null)}
                className="px-6 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-200 transition-colors"
                disabled={isSaving}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={isSaving}
                className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-xl font-bold hover:bg-brand-primary/90 transition-all shadow-md active:scale-95 disabled:opacity-70"
              >
                {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  </>
  );
};

export default ControlCompras;
