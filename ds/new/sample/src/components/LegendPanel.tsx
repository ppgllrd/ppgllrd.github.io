import { useEffect, useState } from 'react';
import type { LegendSampleItem } from '../core/types';

interface LegendPanelProps {
  items: LegendSampleItem[];
}

export function LegendPanel({ items }: LegendPanelProps) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (e: MediaQueryListEvent) => setCollapsed(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <aside
      aria-label="Visualization Legend"
      className="absolute top-3.5 left-3.5 z-10 w-56 max-w-[calc(100vw-2rem)] rounded-md border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-2.5 py-2 text-xs text-slate-800 dark:text-slate-100"
    >
      <div className={`flex items-center justify-between gap-3 font-semibold ${collapsed ? '' : 'mb-1.5'}`}>
        <span>Legend</span>
        <button
          type="button"
          onClick={() => setCollapsed(c => !c)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand legend' : 'Collapse legend'}
          className="rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          {collapsed ? '+' : '−'}
        </button>
      </div>

      {!collapsed && (
        <div className="space-y-1">
          {items.map(item => (
            <div key={item.id} className="flex items-center gap-2 leading-tight">
              <LegendSwatch item={item} />
              <span className="text-[11.5px] text-slate-700 dark:text-slate-200">{item.label}</span>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}

function LegendSwatch({ item }: { item: LegendSampleItem }) {
  switch (item.swatchKind) {
    case 'avlCircle':
      return (
        <span className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#66BB6A] bg-[#B0F9B0] text-[10px] font-bold text-[#E60000]">
          V
          <span className="absolute -top-1 -left-1 flex h-3 w-3 items-center justify-center rounded-full border border-[#2E7D32] bg-white text-[7px] text-[#2E7D32]">
            0
          </span>
          <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full border border-[#1976D2] bg-white text-[7px] text-[#1976D2]">
            H
          </span>
        </span>
      );
    case 'avlStruct':
      return (
        <span className="inline-flex shrink-0 items-center text-[8px] font-bold leading-none">
          <span className="flex h-3.5 w-3 items-center justify-center bg-[#A8F5A8] text-[#E60000]">V</span>
          <span className="flex h-3.5 w-2.5 items-center justify-center text-[#1565C0] dark:text-[#58A6FF]">←</span>
          <span className="inline-flex h-3.5 gap-[1px]">
            <span className="flex w-2 items-center justify-center bg-[#D69EFF]">
              <span className="h-1 w-1 rounded-full bg-[#1565C0]" />
            </span>
            <span className="flex w-2.5 items-center justify-center bg-[#FFF95B] text-[#C60000]">H</span>
            <span className="flex w-2 items-center justify-center bg-[#9BF7FF]">
              <span className="h-1 w-1 rounded-full bg-[#1565C0]" />
            </span>
            <span className="flex w-2 items-center justify-center bg-[#9BF7FF]">
              <span className="h-1 w-1 rounded-full bg-[#1565C0]" />
            </span>
          </span>
        </span>
      );
    case 'colorBox':
      return (
        <span
          className="inline-block h-3.5 w-3.5 shrink-0 rounded-[3px] border"
          style={{ backgroundColor: item.color, borderColor: item.borderColor }}
        />
      );
    case 'ptrBox':
      return (
        <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border border-[#0097A7] dark:border-[#26C6DA] bg-[#91F4F4] dark:bg-[#0D4F5C]" />
      );
    case 'ptrNull':
      return (
        <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border border-[#0097A7] dark:border-[#26C6DA] bg-[#91F4F4] dark:bg-[#0D4F5C]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1565C0] dark:bg-[#58A6FF]" />
        </span>
      );
    case 'ptrArrow':
      return (
        <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border border-[#0097A7] dark:border-[#26C6DA] bg-[#91F4F4] dark:bg-[#0D4F5C] text-[10px] font-extrabold text-[#1565C0] dark:text-[#58A6FF]">
          →
        </span>
      );
    case 'dot':
      return (
        <span
          className="inline-block h-3 w-3 shrink-0 rounded-full"
          style={{
            backgroundColor: item.color,
            border: item.borderColor ? `1px solid ${item.borderColor}` : undefined
          }}
        />
      );
    case 'line':
      return (
        <span
          className={`inline-block w-3.5 shrink-0 rounded-sm ${item.thick ? 'h-1' : 'h-[3px]'}`}
          style={{ backgroundColor: item.color }}
        />
      );
    case 'symbol':
      return (
        <span
          className="inline-flex w-3.5 shrink-0 items-center justify-center text-sm font-bold leading-none"
          style={{ color: item.color }}
        >
          {item.symbol}
        </span>
      );
  }
}
