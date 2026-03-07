import React, { useState } from "react";
import { FileUp, Loader2, CheckCircle, AlertCircle, FileText } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface UploadProps {
  onSuccess: () => void;
  onFileParsed?: (data: any) => void;
}

const Upload: React.FC<UploadProps> = ({ onSuccess, onFileParsed }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) {
      setFiles(prev => [...prev, ...selected]);
      setStatus('idle');
      setMessage("");
    }
  };

  const parseXML = (text: string) => {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, "text/xml");
    
    const getTagValue = (parent: Element | Document, tag: string) => {
        const els = parent.getElementsByTagName(tag);
        return els.length > 0 ? els[0].textContent?.trim() : null;
    };

    // 1. Basic Info (Root Level)
    const invoiceId = getTagValue(xmlDoc, "cbc:ID");
    const issueDate = getTagValue(xmlDoc, "cbc:IssueDate");

    // 2. Customer Party (Navigate deep to avoid mixups with Invoice ID)
    let customerId = "";
    let customerName = "Cliente Desconocido";
    
    const customerPartyArr = xmlDoc.getElementsByTagName("cac:AccountingCustomerParty");
    if (customerPartyArr.length > 0) {
        const party = customerPartyArr[0].getElementsByTagName("cac:Party")[0];
        if (party) {
            // RUC/DNI
            const ident = party.getElementsByTagName("cac:PartyIdentification")[0];
            if (ident) customerId = getTagValue(ident, "cbc:ID") || "";
            
            // Registration Name
            const legal = party.getElementsByTagName("cac:PartyLegalEntity")[0];
            if (legal) customerName = getTagValue(legal, "cbc:RegistrationName") || "Cliente Desconocido";
        }
    }

    // 3. Amounts (LegalMonetaryTotal is most accurate for totals)
    let payableAmount = 0;
    let taxAmount = 0;
    
    const monetaryTotalArr = xmlDoc.getElementsByTagName("cac:LegalMonetaryTotal");
    if (monetaryTotalArr.length > 0) {
        payableAmount = parseFloat(getTagValue(monetaryTotalArr[0], "cbc:PayableAmount") || "0");
    }

    const taxTotalArr = xmlDoc.getElementsByTagName("cac:TaxTotal");
    if (taxTotalArr.length > 0) {
        taxAmount = parseFloat(getTagValue(taxTotalArr[0], "cbc:TaxAmount") || "0");
    }

    const subTotal = Math.round((payableAmount - taxAmount) * 100) / 100;

    // 4. Description (From first line)
    let description = "Importado vía XML";
    const invoiceLineArr = xmlDoc.getElementsByTagName("cac:InvoiceLine");
    if (invoiceLineArr.length > 0) {
        const item = invoiceLineArr[0].getElementsByTagName("cac:Item")[0];
        if (item) description = getTagValue(item, "cbc:Description") || description;
    }

    const clasificacion = invoiceId?.startsWith('F') ? 'VENTA' : 'SERVICIO';

    return {
        nro_comprobante: invoiceId,
        fecha: issueDate,
        ruc: customerId,
        cliente: customerName,
        descripcion: description,
        sub_total: subTotal,
        igv: taxAmount,
        importe_total: payableAmount,
        estado: "POR COBRAR",
        clasificacion: clasificacion,
        saldo: payableAmount,
        tipo: "VARIOS"
    };
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setStatus('uploading');
    
    try {
      const file = files[0]; // Process the first one for the modal flow
      const text = await file.text();
      const data = parseXML(text);

      if (!data.nro_comprobante) {
          throw new Error("El archivo XML no tiene un formato válido de factura SUNAT.");
      }

      if (onFileParsed) {
          onFileParsed(data);
          setStatus('idle');
          setFiles([]);
      } else {
          // Fallback to direct upload if no parser prop
          const { error: upsertError } = await supabase
              .from('control_administrativo')
              .upsert(data, { onConflict: 'nro_comprobante' });

          if (upsertError) throw upsertError;
          setStatus('success');
          setMessage("Archivo procesado con éxito.");
          setTimeout(() => onSuccess(), 1500);
      }
    } catch (err: any) {
      console.error(err);
      setStatus('error');
      setMessage(err.message || "Error al procesar el archivo");
    }
  };

  return (
    <div className="space-y-6">
      <div 
        className={cn(
          "relative group flex flex-col items-center justify-center p-10 border-2 border-dashed rounded-2xl transition-all",
          files.length > 0 ? "border-brand-primary bg-brand-primary/5" : "border-slate-200 hover:border-brand-primary/50 bg-slate-50/50",
          status === 'error' && "border-red-500 bg-red-50",
          status === 'success' && "border-emerald-500 bg-emerald-50"
        )}
      >
        <input 
          type="file" 
          accept=".xml" 
          multiple
          onChange={handleFileChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />
        
        {status === 'idle' && (
          <>
            <div className="p-4 bg-white border border-slate-100 shadow-sm rounded-2xl mb-4 group-hover:scale-110 transition-transform">
              <FileUp className="text-brand-primary" size={32} />
            </div>
            <p className="text-slate-900 font-bold text-lg">
              {files.length > 0 ? `${files.length} archivos seleccionados` : "Selecciona archivos XML"}
            </p>
            <p className="text-slate-500 text-sm mt-1 font-medium">
              Puedes seleccionar varios archivos a la vez
            </p>
          </>
        )}

        {status === 'uploading' && (
          <>
            <Loader2 className="animate-spin text-brand-primary mb-4" size={40} />
            <p className="text-slate-900 font-bold">Procesando {files.length} comprobantes...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle className="text-emerald-500 mb-4 animate-in zoom-in" size={40} />
            <p className="text-slate-900 font-bold">{message}</p>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle className="text-red-500 mb-4" size={40} />
            <p className="text-slate-900 font-bold">Error en la carga</p>
            <p className="text-red-600 font-medium text-sm">{message}</p>
          </>
        )}
      </div>

      {files.length > 0 && status !== 'success' && (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-sm">
                        <FileText className="text-slate-400" size={18} />
                        <div className="flex-1 overflow-hidden">
                            <p className="text-slate-900 text-xs truncate font-bold">{f.name}</p>
                        </div>
                    </div>
                ))}
            </div>
            
            <button 
                onClick={handleUpload}
                disabled={status === 'uploading'}
                className="w-full flex items-center justify-center gap-2 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg shadow-brand-primary/20 hover:bg-brand-accent transition-all active:scale-95 disabled:opacity-50"
            >
                {status === 'uploading' ? <Loader2 className="animate-spin" size={20} /> : <FileUp size={20} />}
                PROCESAR COMPROBANTES
            </button>
        </div>
      )}

    </div>
  );
};

export default Upload;
