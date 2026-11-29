import type { InspectorRow } from '../core/types';

interface InspectorDrawerProps {
  open: boolean;
  title: string;
  rows: InspectorRow[];
  logs: string[];
  onClearLogs: () => void;
}

export function InspectorDrawer({ open, title, rows, logs, onClearLogs }: InspectorDrawerProps) {
  if (!open) return null;

  return (
    <section
      aria-label="Structure Inspector and Operation Log"
      className="flex max-h-44 shrink-0 flex-wrap gap-6 overflow-y-auto border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-xs"
    >
      <div className="min-w-[240px] flex-1">
        <div className="mb-1 font-semibold text-slate-900 dark:text-slate-100">{title}</div>
        <div className="space-y-1 font-mono text-slate-600 dark:text-slate-300">
          {rows.map(row => (
            <div key={row.label} className="break-words">
              <strong className="text-slate-900 dark:text-slate-100">{row.label}:</strong>{' '}
              <span>{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="min-w-[240px] flex-1">
        <div className="mb-1 flex items-center justify-between font-semibold text-slate-900 dark:text-slate-100">
          <span>Operation Log</span>
          <button
            type="button"
            onClick={onClearLogs}
            className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            Clear Log
          </button>
        </div>
        <ol className="m-0 max-h-24 list-decimal space-y-0.5 overflow-y-auto pl-5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
          {logs.length === 0 ? (
            <li className="list-none -ml-5 text-slate-400 dark:text-slate-500">No operations recorded yet.</li>
          ) : (
            logs.map((entry, idx) => <li key={idx}>{entry}</li>)
          )}
        </ol>
      </div>
    </section>
  );
}
