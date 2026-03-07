import React, { useEffect, useState, useCallback, useRef } from "react";
import { Loader2, Search, FileUp, RefreshCw, Filter, ChevronDown, Printer } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "@/lib/supabase";
import { Table } from "@/components/Table";
import Modal from "@/components/Modal";
import Upload from "@/components/Upload";
import SunatSettings from "@/components/SunatSettings";
import FacturaEditForm from "@/components/FacturaEditForm";
import { cn } from "@/lib/utils";
import type { Factura } from "@/types";

const Facturas: React.FC = () => {
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openModalUpload, setOpenModalUpload] = useState(false);
  const [openModalSunat, setOpenModalSunat] = useState(false);
  const [openModalEdit, setOpenModalEdit] = useState(false);
  const [selectedFactura, setSelectedFactura] = useState<Factura | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [clasificacionFilter, setClasificacionFilter] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [hasSaldoFilter, setHasSaldoFilter] = useState(false);
  const [selectedTipos, setSelectedTipos] = useState<string[]>([]);
  const [allTipos, setAllTipos] = useState<string[]>([]);
  const [isTiposOpen, setIsTiposOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isClasificacionOpen, setIsClasificacionOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [observacionSearch, setObservacionSearch] = useState("");
  const [selectedObservaciones, setSelectedObservaciones] = useState<string[]>([]);
  const [allObservaciones, setAllObservaciones] = useState<string[]>([]);
  const [isObservacionOpen, setIsObservacionOpen] = useState(false);
  const [stats, setStats] = useState({ totalRevenue: 0, serviceCount: 0, salesCount: 0 });

  const statusRef = useRef<HTMLDivElement>(null);
  const clasificacionRef = useRef<HTMLDivElement>(null);
  const tiposRef = useRef<HTMLDivElement>(null);
  const observacionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(event.target as Node)) {
        setIsStatusOpen(false);
      }
      if (clasificacionRef.current && !clasificacionRef.current.contains(event.target as Node)) {
        setIsClasificacionOpen(false);
      }
      if (tiposRef.current && !tiposRef.current.contains(event.target as Node)) {
        setIsTiposOpen(false);
      }
      if (observacionRef.current && !observacionRef.current.contains(event.target as Node)) {
        setIsObservacionOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const fetchFacturas = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('control_administrativo')
        .select('*', { count: 'exact' });

      // Apply Filters
      if (searchTerm) {
        query = query.or(`nro_comprobante.ilike.%${searchTerm}%,cliente.ilike.%${searchTerm}%,ruc.ilike.%${searchTerm}%,descripcion.ilike.%${searchTerm}%`);
      }
      if (selectedObservaciones.length > 0) {
        query = query.in('observacion', selectedObservaciones);
      }
      if (statusFilter.length > 0) {
        query = query.in('estado', statusFilter);
      }
      if (clasificacionFilter.length > 0) {
        query = query.in('clasificacion', clasificacionFilter);
      }
      if (selectedTipos.length > 0) {
        query = query.in('tipo', selectedTipos);
      }
      if (startDate) {
        query = query.gte('fecha', startDate);
      }
      if (endDate) {
        query = query.lte('fecha', endDate);
      }
      if (hasSaldoFilter) {
        query = query.gt('saldo', 0);
      }

      const { data, count, error: fetchError } = await query
        .order('fecha', { ascending: false })
        .range(from, to);

      if (fetchError) throw fetchError;
      
      setFacturas(data as Factura[] || []);
      setTotal(count || 0);

      // Fetch official stats using the EXACT same filters logic
      let statsQuery = supabase
        .from('control_administrativo')
        .select('importe_total, clasificacion');

      if (searchTerm) {
        statsQuery = statsQuery.or(`nro_comprobante.ilike.%${searchTerm}%,cliente.ilike.%${searchTerm}%,ruc.ilike.%${searchTerm}%,descripcion.ilike.%${searchTerm}%`);
      }
      if (selectedObservaciones.length > 0) statsQuery = statsQuery.in('observacion', selectedObservaciones);
      if (statusFilter.length > 0) statsQuery = statsQuery.in('estado', statusFilter);
      if (clasificacionFilter.length > 0) statsQuery = statsQuery.in('clasificacion', clasificacionFilter);
      if (selectedTipos.length > 0) statsQuery = statsQuery.in('tipo', selectedTipos);
      if (startDate) statsQuery = statsQuery.gte('fecha', startDate);
      if (endDate) statsQuery = statsQuery.lte('fecha', endDate);
      if (hasSaldoFilter) statsQuery = statsQuery.gt('saldo', 0);
      
      const { data: statsData } = await statsQuery;
      
      if (statsData) {
        const rawRevenue = statsData.reduce((acc, curr) => acc + (curr.importe_total || 0), 0);
        const revenue = Number(rawRevenue.toFixed(2));
        const services = statsData.filter(f => f.clasificacion === 'SERVICIO').length;
        const sales = statsData.filter(f => f.clasificacion === 'VENTA').length;
        setStats({ totalRevenue: revenue, serviceCount: services, salesCount: sales });
      }

    } catch (err: any) {
      console.error(err);
      setError("Error al cargar las facturas");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, searchTerm, statusFilter, clasificacionFilter, startDate, endDate, selectedTipos, selectedObservaciones, hasSaldoFilter]);

  useEffect(() => {
    fetchFacturas();

    // Subscribe to REALTIME changes
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'control_administrativo' },
        () => fetchFacturas()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchFacturas]);

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        // Fetch categories based on frequency in control_administrativo
        const { data } = await supabase
          .from('control_administrativo')
          .select('tipo')
          .not('tipo', 'is', null);
          
        if (data) {
          // Count frequencies locally
          const counts: { [key: string]: number } = {};
          data.forEach(item => {
            if (item.tipo) {
              counts[item.tipo] = (counts[item.tipo] || 0) + 1;
            }
          });
          
          // Sort types by frequency desc
          const sortedTipos = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
          setAllTipos(sortedTipos);
        }

        const { data: dataObs } = await supabase
          .from('control_administrativo')
          .select('observacion')
          .not('observacion', 'is', null)
          .neq('observacion', '');
          
        if (dataObs) {
          const countsObs: { [key: string]: number } = {};
          dataObs.forEach(item => {
            if (item.observacion) {
              const obs = item.observacion.trim();
              if (obs) countsObs[obs] = (countsObs[obs] || 0) + 1;
            }
          });
          const sortedObs = Object.keys(countsObs).sort((a, b) => countsObs[b] - countsObs[a]);
          setAllObservaciones(sortedObs);
        }

      } catch (err) {
        console.error("Error fetching metadata", err);
      }
    };
    fetchMetadata();
  }, [facturas]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, pageSize, statusFilter, clasificacionFilter, startDate, endDate, selectedTipos, selectedObservaciones, hasSaldoFilter]);

  const handleEditClick = (f: Factura) => {
    setSelectedFactura(f);
    setIsNewRecord(false);
    setOpenModalEdit(true);
  };

  const handleFileParsed = (data: any) => {
    setSelectedFactura(data);
    setIsNewRecord(true);
    setOpenModalUpload(false);
    setOpenModalEdit(true);
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "-";
    // Force UTC interpretation for display to match database nominal date
    return new Date(dateStr).toLocaleDateString("es-PE", { timeZone: "UTC" });
  };

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(val);

  const isOnlyAnulado = statusFilter.length === 1 && statusFilter[0] === "ANULADO";

  const handleExportPDF = async () => {
    setLoading(true);
    try {
      // Fetch ALL filtered records for report via Supabase
      let query = supabase
        .from('control_administrativo')
        .select('*');

      if (searchTerm) query = query.or(`nro_comprobante.ilike.%${searchTerm}%,cliente.ilike.%${searchTerm}%,ruc.ilike.%${searchTerm}%,descripcion.ilike.%${searchTerm}%`);
      if (statusFilter.length > 0) query = query.in('estado', statusFilter);
      if (clasificacionFilter.length > 0) query = query.in('clasificacion', clasificacionFilter);
      if (selectedTipos.length > 0) query = query.in('tipo', selectedTipos);
      if (startDate) query = query.gte('fecha', startDate);
      if (endDate) query = query.lte('fecha', endDate);
      if (hasSaldoFilter) query = query.gt('saldo', 0);

      const { data: reportData, error: fetchError } = await query.order('fecha', { ascending: false }).limit(1000);
      
      if (fetchError) throw fetchError;
      if (!reportData) return;
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

      // Header Design
      doc.setFillColor(248, 250, 252); // soft slate bg
      doc.rect(0, 0, 297, 40, "F");
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(22);
      doc.setTextColor(22, 163, 74); // brand-primary green
      doc.text("GMTI - REPORTE DE FACTURACIÓN", 14, 18);

      doc.setFontSize(9);
      doc.setTextColor(100);
      const now = new Date().toLocaleString("es-PE");
      doc.text(`Generado el: ${now}`, 14, 25);

      // Filters summary
      let filtersText = "Filtros aplicados: ";
      if (statusFilter.length) filtersText += `Estado: ${statusFilter.join(", ")} | `;
      if (clasificacionFilter.length) filtersText += `Clase: ${clasificacionFilter.join(", ")} | `;
      if (selectedTipos.length) filtersText += `Categorías: ${selectedTipos.length} selec. | `;
      if (searchTerm) filtersText += `Búsqueda: "${searchTerm}" | `;
      if (startDate || endDate) filtersText += `Rango: ${startDate || '—'} hasta ${endDate || '—'} | `;
      if (hasSaldoFilter) filtersText += `Solo con Saldo Pendiente | `;
      if (!statusFilter.length && !clasificacionFilter.length && !selectedTipos.length && !searchTerm && !startDate && !endDate) filtersText += "Ninguno (Todos los registros)";
      
      doc.setFont("helvetica", "normal");
      doc.text(filtersText, 14, 32, { maxWidth: 270 });

      // Table Setup
      const tableHeaders = isOnlyAnulado 
        ? [["FECHA EMISIÓN", "NRO COMPROBANTE", "CLASIFICACIÓN", "NRO NOTA CRÉDITO", "FECHA NOTA CRÉDITO", "ESTADO"]]
        : [["FECHA", "COMPROBANTE", "CLIENTE / RUC", "CLASIF.", "SUB TOTAL", "IGV", "TOTAL", "ABONO", "DETRAC.", "SALDO", "ESTADO"]];

      const tableRows = reportData.map((f: Factura) => {
        if (isOnlyAnulado) {
          return [
            formatDate(f.fecha),
            f.nro_comprobante,
            f.clasificacion,
            f.nro_ord_serv_nc || '-',
            formatDate(f.fecha_nota_credito),
            f.estado
          ];
        }
        return [
          formatDate(f.fecha),
          f.nro_comprobante,
          f.cliente.substring(0, 30),
          f.clasificacion,
          formatCurrency(f.sub_total || 0).replace("S/", "").trim(),
          formatCurrency(f.igv || 0).replace("S/", "").trim(),
          formatCurrency(f.importe_total || 0).replace("S/", "").trim(),
          formatCurrency(f.monto_comprobante || 0).replace("S/", "").trim(),
          formatCurrency(f.monto_detraccion || 0).replace("S/", "").trim(),
          formatCurrency(f.saldo || 0).replace("S/", "").trim(),
          f.estado
        ];
      });

      autoTable(doc, {
        startY: 42,
        head: tableHeaders,
        body: tableRows,
        theme: "grid",
        headStyles: { fillColor: [22, 163, 74], textColor: 255, fontSize: 8, fontStyle: "bold", halign: "center" },
        bodyStyles: { fontSize: 7, textColor: 50 },
        columnStyles: isOnlyAnulado ? {
            0: { halign: "center" },
            1: { fontStyle: "bold" },
            2: { halign: "center" },
            3: { halign: "center" },
            4: { halign: "center" },
            5: { halign: "center", fontStyle: "bold" }
        } : {
            0: { halign: "center", cellWidth: 18 }, // Fecha
            1: { fontStyle: "bold", cellWidth: 28 },  // Comp
            2: { cellWidth: 45 },                     // Cliente
            3: { halign: "center" },                  // Clas
            4: { halign: "right" },                   // Sub
            5: { halign: "right" },                   // IGV
            6: { halign: "right", fontStyle: "bold" },// Total
            7: { halign: "right" },                   // Abono
            8: { halign: "right" },                   // Detrac
            9: { halign: "right", fontStyle: "bold", textColor: [220, 38, 38] }, // Saldo (Red)
            10: { halign: "center" }                  // Est
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        styles: { cellPadding: 1.5 },
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 9 && !isOnlyAnulado) {
                const val = parseFloat(data.cell.text[0].replace(/,/g, ''));
                if (val <= 0) data.cell.styles.textColor = [22, 163, 74];
            }
        }
      });

      // Stats Summary at the end
      const finalY = (doc as any).lastAutoTable.finalY + 12;
      
      // Page break if summary is too close to bottom
      if (finalY > 165) {
        doc.addPage();
        doc.setFillColor(248, 250, 252);
        doc.rect(0, 0, 297, 20, "F");
        doc.setFontSize(14);
        doc.setTextColor(22, 163, 74);
        doc.text("RESUMEN DEL REPORTE", 14, 12);
      } else {
        // Box for stats - Solid colors for maximum clarity
        doc.setFillColor(240, 253, 244); // ultra light green (f0fdf4)
        doc.setDrawColor(22, 163, 74); // brand green
        doc.setLineWidth(0.5);
        doc.roundedRect(14, finalY, 120, 38, 3, 3, "FD"); // FD = Fill and Draw
        
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.setTextColor(20, 83, 45); // Dark green text
        doc.text("RESUMEN DEL REPORTE", 20, finalY + 10);
        
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59); // Slate-800
        doc.text(`Total Facturado:`, 20, finalY + 18);
        doc.text(formatCurrency(stats.totalRevenue), 65, finalY + 18);
        
        doc.text(`Servicios Procesados:`, 20, finalY + 25);
        doc.text(`${stats.serviceCount} comprobantes`, 65, finalY + 25);
        
        doc.text(`Ventas Procesadas:`, 20, finalY + 32);
        doc.text(`${stats.salesCount} comprobantes`, 65, finalY + 32);
      }

      doc.save(`GMTI_REPORTE_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (err) {
      console.error(err);
      alert("Error generating report");
    } finally {
      setLoading(false);
    }
  };

  const columns = isOnlyAnulado ? [
    { 
      header: "Fecha Emisión", 
      accessor: (f: Factura) => <span className="text-[10px] text-slate-500 font-bold">{formatDate(f.fecha)}</span>
    },
    { 
      header: "Nro Comprobante", 
      accessor: (f: Factura) => <span className="font-mono font-bold text-slate-900">{f.nro_comprobante}</span>
    },
    { 
      header: "Clasificación", 
      accessor: (f: Factura) => (
        <span className={cn(
          "text-[10px] px-2 py-0.5 rounded font-black",
          f.clasificacion === 'SERVICIO' ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600"
        )}>
          {f.clasificacion}
        </span>
      )
    },
    { 
      header: "Nro Nota Crédito", 
      accessor: (f: Factura) => <span className="font-mono font-bold text-slate-900">{f.nro_ord_serv_nc || '-'}</span>
    },
    { 
      header: "Fecha Nota Crédito", 
      accessor: (f: Factura) => (
        <span className="text-[10px] text-slate-500">
          {formatDate(f.fecha_nota_credito)}
        </span>
      )
    },
    { 
      header: "Estado", 
      accessor: (f: Factura) => (
        <div className="flex items-center justify-center min-w-[85px]">
          <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-tight border border-red-200 whitespace-nowrap shadow-xs bg-red-100 text-red-700">
            {f.estado}
          </span>
        </div>
      )
    }
  ] : [
    { 
      header: "Documento", 
      accessor: (f: Factura) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-slate-900">{f.nro_comprobante}</span>
          <span className="text-[10px] text-slate-500">{formatDate(f.fecha)}</span>
        </div>
      )
    },
    { 
      header: "Cliente / RUC", 
      accessor: (f: Factura) => (
        <div className="flex flex-col max-w-[180px]">
          <span className="font-bold text-slate-800 truncate" title={f.cliente}>{f.cliente}</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] text-slate-400 font-mono">{f.ruc}</span>
            <span className={cn(
              "text-[8px] px-1 rounded font-black",
              f.clasificacion === 'SERVICIO' ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600"
            )}>
              {f.clasificacion}
            </span>
          </div>
        </div>
      )
    },
    {
      header: "Descripción / Tipo",
      accessor: (f: Factura) => (
        <div className="flex flex-col gap-0.5 max-w-[200px]">
          {f.tipo && <span className="text-[9px] font-black text-emerald-600 uppercase tracking-tighter">{f.tipo}</span>}
          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed italic" title={f.descripcion}>
            {f.descripcion || 'Sin descripción'}
          </p>
        </div>
      )
    },
    { 
      header: "Importe Total", 
      accessor: (f: Factura) => <span className="font-black text-brand-primary">{formatCurrency(f.importe_total)}</span> 
    },
    { 
        header: "Seguimiento de Pagos", 
        accessor: (f: Factura) => (
          <div className="flex flex-col gap-1 min-w-[140px]">
            <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold text-slate-400 uppercase">Abono:</span>
                <div className="flex flex-col items-end">
                    <span className="text-xs font-bold text-emerald-600">{formatCurrency(f.monto_comprobante || 0)}</span>
                    {f.banco && <span className="text-[8px] font-black text-slate-400 bg-slate-100 px-1 rounded uppercase tracking-tighter">{f.banco}</span>}
                </div>
            </div>
            {f.fecha_abono && <span className="text-[9px] text-emerald-400 text-right">📅 {formatDate(f.fecha_abono)}</span>}
            
            <div className="flex items-center justify-between pt-1 border-t border-slate-100 mt-1">
                <span className="text-[9px] font-bold text-slate-400 uppercase">Detrac:</span>
                <span className="text-xs font-bold text-amber-600">{formatCurrency(f.monto_detraccion || 0)}</span>
            </div>
            {f.fecha_detraccion && <span className="text-[9px] text-amber-400 text-right">📅 {formatDate(f.fecha_detraccion)}</span>}
          </div>
        )
    },
    { 
        header: "Saldo", 
        accessor: (f: Factura) => (
          <div className={cn(
            "font-black text-xs px-2 py-1 rounded-lg text-center shadow-sm min-w-[80px]",
            (f.saldo || 0) > 0 ? "text-red-600 bg-red-50 border border-red-100" : "text-emerald-600 bg-emerald-50 border border-emerald-100"
          )}>
            {formatCurrency(f.saldo || 0)}
          </div>
        )
    },
    { 
      header: "Estado", 
      accessor: (f: Factura) => (
        <div className="flex items-center justify-center min-w-[85px]">
          <span className={cn(
            "px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-tight border whitespace-nowrap shadow-xs",
            f.estado === "COBRADO" ? "bg-emerald-50 text-emerald-600 border-emerald-200" :
            f.estado === "ANULADO" ? "bg-red-50 text-red-600 border-red-200" :
            "bg-amber-50 text-amber-600 border-amber-200"
          )}>
            {f.estado}
          </span>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Facturas</h1>
          <p className="text-slate-500 mt-1 text-sm md:text-base">Gestión administrativa de facturas y comprobantes</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button 
            type="button"
            onClick={handleExportPDF}
            disabled={loading}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 md:px-5 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Printer size={18} />}
            Exportar Reporte
          </button>
          <button 
            onClick={() => setOpenModalSunat(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 md:px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 shadow-lg shadow-slate-900/20 transition-all active:scale-95"
          >
            <RefreshCw size={18} className={cn(loading && "animate-spin")} />
            Sincronizar SIRE
          </button>
          <button 
            onClick={() => setOpenModalUpload(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 md:px-5 py-2.5 bg-brand-primary text-white text-sm font-semibold rounded-xl hover:bg-brand-accent shadow-lg shadow-brand-primary/20 transition-all active:scale-95"
          >
            <FileUp size={18} />
            Cargar XML
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-24 gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm relative z-20">
        <div className="lg:col-span-4 relative group">
          <Loader2 className={cn("absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4", !loading && "hidden")} />
          {!loading && <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-primary" size={18} />}
          <input 
            type="text" 
            placeholder="Buscar comprobante..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-full pl-10 pr-4 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all shadow-inner text-[10px]"
          />
        </div>

        <div className="lg:col-span-4 relative" ref={observacionRef}>
          <button 
            type="button"
            onClick={() => {
              setIsObservacionOpen(!isObservacionOpen);
              setIsStatusOpen(false);
              setIsClasificacionOpen(false);
              setIsTiposOpen(false);
            }}
            className="w-full h-full flex items-center justify-between px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 font-bold focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all text-[10px]"
          >
            <div className="flex items-center gap-2 truncate">
              <span className="truncate">
                {selectedObservaciones.length > 0 ? `${selectedObservaciones.length} SELEC.` : "OBSERVACIÓN"}
              </span>
            </div>
            <ChevronDown size={14} className={cn("text-slate-400 transition-transform", isObservacionOpen && "rotate-180")} />
          </button>
          <span className="absolute -top-1.5 left-2 px-1 bg-white text-[7px] text-slate-400 font-black uppercase tracking-widest pointer-events-none">Observación</span>

          {isObservacionOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 w-[220px] bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-2 animate-in fade-in slide-in-from-top-2">
              <div className="p-1 mb-2">
                <div className="relative">
                  <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text"
                    placeholder="Filtrar observación..."
                    value={observacionSearch}
                    onChange={(e) => setObservacionSearch(e.target.value)}
                    className="w-full pl-8 pr-2 py-1.5 text-[10px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-primary/30"
                  />
                </div>
              </div>
              <div className="max-h-[250px] overflow-y-auto space-y-1 p-1 block-scrollbar">
                <button 
                  onClick={() => {
                    setSelectedObservaciones([]);
                    setObservacionSearch("");
                    setIsObservacionOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-[10px] font-black text-brand-primary hover:bg-brand-primary/5 rounded-lg border-b border-slate-50 mb-1 uppercase tracking-wider"
                >
                  LIMPIAR FILTROS
                </button>
                {allObservaciones
                  .filter(obs => obs.toLowerCase().includes(observacionSearch.toLowerCase()))
                  .map((obs) => {
                  const isSelected = selectedObservaciones.includes(obs);
                  return (
                    <div 
                      key={obs}
                      onClick={() => {
                        setSelectedObservaciones(prev => isSelected ? prev.filter(o => o !== obs) : [...prev, obs]);
                      }}
                      className={cn(
                        "flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-all border text-[10px]",
                        isSelected 
                          ? "bg-brand-primary/5 border-brand-primary/20 text-brand-primary font-bold" 
                          : "hover:bg-slate-50 border-transparent text-slate-600 font-bold"
                      )}
                    >
                      <div className={cn(
                        "w-3 h-3 rounded border flex items-center justify-center transition-all shrink-0",
                        isSelected ? "bg-brand-primary border-brand-primary" : "border-slate-300 bg-white"
                      )}>
                        {isSelected && <div className="w-1 h-1 bg-white rounded-full" />}
                      </div>
                      <span className="truncate" title={obs}>{obs}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Estado */}
        <div className="lg:col-span-3 relative" ref={statusRef}>
          <button 
            type="button"
            onClick={() => {
              setIsStatusOpen(!isStatusOpen);
              setIsClasificacionOpen(false);
              setIsTiposOpen(false);
              setIsObservacionOpen(false);
            }}
            className="w-full h-full flex items-center justify-between px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 font-bold focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all text-[10px]"
          >
            <span className="truncate">
              {statusFilter.length > 0 ? `${statusFilter.length} SELEC.` : "TODOS"}
            </span>
            <ChevronDown size={14} className={cn("text-slate-400 transition-transform", isStatusOpen && "rotate-180")} />
          </button>
          <span className="absolute -top-1.5 left-2 px-1 bg-white text-[7px] text-slate-400 font-black uppercase tracking-widest pointer-events-none">Estados</span>
          
          {isStatusOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-1 animate-in fade-in slide-in-from-top-2">
              <button 
                onClick={() => setStatusFilter([])}
                className="w-full text-left px-3 py-1.5 text-[9px] font-black text-brand-primary hover:bg-brand-primary/5 rounded-lg border-b border-slate-50 mb-1 uppercase tracking-wider"
              >
                LIMPIAR FILTROS
              </button>
              {["COBRADO", "POR COBRAR", "ANULADO"].map((opt) => {
                const isSelected = statusFilter.includes(opt);
                return (
                  <div 
                    key={opt}
                    onClick={() => {
                      setStatusFilter(prev => isSelected ? prev.filter(s => s !== opt) : [...prev, opt]);
                    }}
                    className={cn(
                      "flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-all border text-[9px]",
                      isSelected 
                        ? "bg-brand-primary/5 border-brand-primary/20 text-brand-primary font-bold" 
                        : "hover:bg-slate-50 border-transparent text-slate-600 font-bold"
                    )}
                  >
                    <div className={cn(
                      "w-3 h-3 rounded border flex items-center justify-center transition-all shrink-0",
                      isSelected ? "bg-brand-primary border-brand-primary" : "border-slate-300 bg-white"
                    )}>
                      {isSelected && <div className="w-1 h-1 bg-white rounded-full" />}
                    </div>
                    <span className="truncate uppercase tracking-tight">{opt}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Clasificación */}
        <div className="lg:col-span-3 relative" ref={clasificacionRef}>
          <button 
            type="button"
            onClick={() => {
              setIsClasificacionOpen(!isClasificacionOpen);
              setIsStatusOpen(false);
              setIsTiposOpen(false);
              setIsObservacionOpen(false);
            }}
            className="w-full h-full flex items-center justify-between px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 font-bold focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all text-[10px]"
          >
            <span className="truncate">
              {clasificacionFilter.length > 0 ? `${clasificacionFilter.length} SELEC.` : "TODAS"}
            </span>
            <ChevronDown size={14} className={cn("text-slate-400 transition-transform", isClasificacionOpen && "rotate-180")} />
          </button>
          <span className="absolute -top-1.5 left-2 px-1 bg-white text-[7px] text-slate-400 font-black uppercase tracking-widest pointer-events-none">Clasificación</span>
          
          {isClasificacionOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-1 animate-in fade-in slide-in-from-top-2">
              <button 
                onClick={() => setClasificacionFilter([])}
                className="w-full text-left px-3 py-1.5 text-[9px] font-black text-brand-primary hover:bg-brand-primary/5 rounded-lg border-b border-slate-50 mb-1 uppercase tracking-wider"
              >
                LIMPIAR FILTROS
              </button>
              {["VENTA", "SERVICIO"].map((opt) => {
                const isSelected = clasificacionFilter.includes(opt);
                return (
                  <div 
                    key={opt}
                    onClick={() => {
                      setClasificacionFilter(prev => isSelected ? prev.filter(c => c !== opt) : [...prev, opt]);
                    }}
                    className={cn(
                      "flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-all border text-[9px]",
                      isSelected 
                        ? "bg-brand-primary/5 border-brand-primary/20 text-brand-primary font-bold" 
                        : "hover:bg-slate-50 border-transparent text-slate-600 font-bold"
                    )}
                  >
                    <div className={cn(
                      "w-3 h-3 rounded border flex items-center justify-center transition-all shrink-0",
                      isSelected ? "bg-brand-primary border-brand-primary" : "border-slate-300 bg-white"
                    )}>
                      {isSelected && <div className="w-1 h-1 bg-white rounded-full" />}
                    </div>
                    <span className="truncate uppercase tracking-tight">{opt}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tipos Dropdown */}
        <div className="lg:col-span-4 relative" ref={tiposRef}>
          <button 
            type="button"
            onClick={() => {
              setIsTiposOpen(!isTiposOpen);
              setIsStatusOpen(false);
              setIsClasificacionOpen(false);
              setIsObservacionOpen(false);
            }}
            className="w-full h-full flex items-center justify-between px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 font-bold focus:bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all text-[10px]"
          >
            <div className="flex items-center gap-2 truncate">
              <Filter size={14} className="text-slate-400 shrink-0" />
              <span className="truncate">
                {selectedTipos.length > 0 ? `${selectedTipos.length} SELEC.` : "TODAS"}
              </span>
            </div>
            <ChevronDown size={14} className={cn("text-slate-400 transition-transform", isTiposOpen && "rotate-180")} />
          </button>
          <span className="absolute -top-1.5 left-2 px-1 bg-white text-[7px] text-slate-400 font-black uppercase tracking-widest">Categorías</span>

          {isTiposOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-2 animate-in fade-in slide-in-from-top-2 min-w-[200px]">
              <div className="p-1 mb-2">
                <div className="relative">
                  <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text"
                    placeholder="Filtrar categorías..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className="w-full pl-8 pr-2 py-1.5 text-[10px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-primary/30"
                  />
                </div>
              </div>
              <div className="max-h-[250px] overflow-y-auto space-y-1 p-1 custom-scrollbar">
                <button 
                  onClick={() => {
                    setSelectedTipos([]);
                    setCategorySearch("");
                    setIsTiposOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-[10px] font-black text-brand-primary hover:bg-brand-primary/5 rounded-lg border-b border-slate-50 mb-1 uppercase tracking-wider"
                >
                  LIMPIAR FILTROS
                </button>
                {allTipos
                  .filter(tipo => tipo.toLowerCase().includes(categorySearch.toLowerCase()))
                  .map((tipo) => {
                  const isSelected = selectedTipos.includes(tipo);
                  return (
                    <div 
                      key={tipo}
                      onClick={() => {
                        setSelectedTipos(prev => isSelected ? prev.filter(t => t !== tipo) : [...prev, tipo]);
                      }}
                      className={cn(
                        "flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-all border text-[10px]",
                        isSelected 
                          ? "bg-brand-primary/5 border-brand-primary/20 text-brand-primary font-bold" 
                          : "hover:bg-slate-50 border-transparent text-slate-600 font-bold"
                      )}
                    >
                      <div className={cn(
                        "w-3 h-3 rounded border flex items-center justify-center transition-all shrink-0",
                        isSelected ? "bg-brand-primary border-brand-primary" : "border-slate-300 bg-white"
                      )}>
                        {isSelected && <div className="w-1 h-1 bg-white rounded-full" />}
                      </div>
                      <span className="uppercase tracking-tight truncate">{tipo}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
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

        <div className="lg:col-span-2 h-full">
          <button
            onClick={() => setHasSaldoFilter(!hasSaldoFilter)}
            className={cn(
              "w-full h-full flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border font-black text-[9px] transition-all whitespace-nowrap",
              hasSaldoFilter 
                ? "bg-red-50 border-red-200 text-red-600 shadow-sm" 
                : "bg-slate-50 border-slate-200 text-slate-400 hover:bg-white hover:border-slate-300"
            )}
          >
            <div className={cn("w-2 h-2 rounded-full", hasSaldoFilter ? "bg-red-500 animate-pulse" : "bg-slate-300")} />
            SALDO
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: "Total Facturado", value: stats.totalRevenue, color: "brand" },
          { label: "Servicios", value: stats.serviceCount, color: "emerald", unit: "items" },
          { label: "Ventas", value: stats.salesCount, color: "indigo", unit: "items" },
        ].map((stat, i) => (
          <div key={i} className="bg-brand-surface border border-slate-200 p-6 rounded-2xl shadow-sm">
            <p className="text-slate-500 text-sm font-medium uppercase tracking-wider text-[11px]">{stat.label}</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1">
              {stat.unit === "items" ? stat.value : formatCurrency(stat.value)}
            </h3>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-brand-surface rounded-2xl border border-slate-200 border-dashed shadow-sm">
          <Loader2 className="w-10 h-10 text-brand-primary animate-spin" />
          <p className="text-slate-500 mt-4 font-medium">Obteniendo datos de facturación...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400">
          <p>{error}</p>
        </div>
      ) : (
        <Table 
          columns={columns} 
          data={facturas} 
          total={total}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          onRowClick={handleEditClick}
        />
      )}

      <Modal isOpen={openModalUpload} onClose={() => setOpenModalUpload(false)} title="Cargar XML">
        <Upload 
          onSuccess={() => { setOpenModalUpload(false); fetchFacturas(); }} 
          onFileParsed={handleFileParsed}
        />
      </Modal>
      <Modal isOpen={openModalSunat} onClose={() => setOpenModalSunat(false)} title="Sincronización SUNAT">
        <SunatSettings />
      </Modal>
      <Modal isOpen={openModalEdit} onClose={() => { setOpenModalEdit(false); setIsNewRecord(false); }} title={isNewRecord ? "Revisar y Guardar Comprobante" : "Editar Comprobante"} className="max-w-4xl">
        {selectedFactura && (
          <FacturaEditForm 
            factura={selectedFactura} 
            isNew={isNewRecord}
            onCancel={() => setOpenModalEdit(false)}
            onSuccess={() => { setOpenModalEdit(false); setIsNewRecord(false); fetchFacturas(); }}
          />
        )}
      </Modal>
    </div>
  );
};

export default Facturas;
