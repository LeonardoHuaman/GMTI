import React from 'react';
import { cn } from '@/lib/utils';

interface Column<T> {
  header: string;
  accessor: keyof T | ((item: T) => React.ReactNode);
  className?: string;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  total?: number;
  currentPage?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  onRowClick?: (item: T) => void;
  className?: string;
}

export function Table<T>({ 
  columns, 
  data, 
  total = 0,
  currentPage = 1,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  onRowClick, 
  className 
}: TableProps<T>) {
  const totalPages = Math.ceil(total / pageSize);
  const [jumpPage, setJumpPage] = React.useState(currentPage.toString());

  React.useEffect(() => {
    setJumpPage(currentPage.toString());
  }, [currentPage]);

  const handleJump = () => {
    const p = parseInt(jumpPage);
    if (!isNaN(p) && p >= 1 && p <= totalPages) {
      onPageChange?.(p);
    } else {
      setJumpPage(currentPage.toString());
    }
  };

  return (
    <div className="space-y-4">
      <div className={cn("overflow-x-auto rounded-xl border border-slate-200 bg-brand-surface shadow-sm", className)}>
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200">
            <tr>
              {columns.map((col, idx) => (
                <th key={idx} className={cn("px-6 py-4", col.className)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12 text-center text-slate-400">
                  No hay datos disponibles
                </td>
              </tr>
            ) : (
              data.map((item, rowIdx) => (
                <tr 
                  key={rowIdx}
                  onClick={() => onRowClick?.(item)}
                  className={cn(
                    "text-slate-700 hover:bg-slate-50/50 transition-colors group",
                    onRowClick && "cursor-pointer"
                  )}
                >
                  {columns.map((col, colIdx) => (
                    <td key={colIdx} className={cn("px-6 py-4 text-sm", col.className)}>
                      {typeof col.accessor === 'function' 
                        ? col.accessor(item) 
                        : (item[col.accessor] as React.ReactNode)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {onPageChange && (
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-2 px-1">
          <div className="flex items-center gap-3 text-sm text-slate-500 font-medium">
            <span>Mostrar</span>
            <select 
              value={pageSize}
              onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
              className="bg-white border border-slate-200 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-all cursor-pointer shadow-sm"
            >
              {[10, 20, 50, 100].map(size => (
                <option key={size} value={size}>{size} filas</option>
              ))}
            </select>
            <span className="text-slate-400">Total: {total}</span>
          </div>

          <div className="flex items-center gap-1.5 md:gap-2">
            <button 
              disabled={currentPage === 1}
              onClick={() => onPageChange?.(1)}
              className="p-2 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              title="Primera página"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/></svg>
            </button>
            <button 
              disabled={currentPage === 1}
              onClick={() => onPageChange(currentPage - 1)}
              className="p-2 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              title="Página anterior"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            
            <div className="text-sm font-bold text-slate-600 px-1 md:px-3 whitespace-nowrap flex items-center gap-2">
              <span className="hidden sm:inline">Página</span> 
              <input
                type="number"
                min={1}
                max={totalPages || 1}
                value={jumpPage}
                onChange={(e) => setJumpPage(e.target.value)}
                onBlur={handleJump}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleJump();
                  }
                }}
                className="w-12 md:w-16 px-1 md:px-2 py-1 text-center border border-slate-200 rounded-lg bg-white focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-all font-bold text-brand-primary"
              />
              <span>de {totalPages || 1}</span>
            </div>

            <button 
              disabled={currentPage === totalPages || totalPages === 0}
              onClick={() => onPageChange(currentPage + 1)}
              className="p-2 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              title="Página siguiente"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
            </button>
            <button 
              disabled={currentPage === totalPages || totalPages === 0}
              onClick={() => onPageChange?.(totalPages)}
              className="p-2 border border-slate-200 rounded-lg bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              title="Última página"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m13 17 5-5-5-5"/><path d="m6 17 5-5-5-5"/></svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
