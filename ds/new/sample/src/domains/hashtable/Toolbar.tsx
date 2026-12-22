import { useState } from 'react';
import type { VisualizerEngineHandle } from '../../core/types';
import type { TableViewOptions } from './layout';
import { emptyTable, snapshotTable, tableModel, type DeleteMode, type TableMeta, type TableState } from './model';

const field = 'rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-900 dark:text-slate-100';
const button = 'rounded bg-sky-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40';
export function TableToolbar({ state, engine, input, setInput, busy, canUndo, instant, setInstant, undo, cap, setCap }: {
  state: TableState; engine: VisualizerEngineHandle<TableState, TableMeta, TableViewOptions>;
  input: string; setInput: (s: string) => void; busy: boolean; canUndo: boolean; instant: boolean; setInstant: (b: boolean) => void; undo: () => void;
  cap: number; setCap: (cap: number) => void;
}) {
  const linear = state.kind === 'linearprobing';
  const [mode, setMode] = useState<DeleteMode>('rehashCluster');
  const parse = (single: boolean) => {
    const keys = input.trim().split(/[\s,;]+/).filter(Boolean);
    if (!keys.length) { engine.setStatus('Please enter a key first.'); return null; }
    if (single && keys.length !== 1) { engine.setStatus('Search accepts a single key.'); return null; }
    const long = keys.find(k => k.length > 6);
    if (long) { engine.setStatus(`Key "${long}" is too long (max 6 chars).`); return null; }
    return keys;
  };
  const run = (action: 'insert' | 'delete' | 'search') => {
    if (engine.isBusy()) return;
    const keys = parse(action === 'search'); if (!keys) return;
    const model = tableModel(state);
    for (const key of keys) {
      if (action === 'insert') model.insert(key);
      else if (action === 'delete') model.delete(key, mode);
      else model.search(key);
    }
    const result = model.result();
    const changed = JSON.stringify(result.table) !== JSON.stringify(state.table) || result.capacity !== state.capacity;
    engine.runOperation(model.snapshots, { instant, recordHistory: action !== 'search' && changed,
      prevStateForHistory: state, logText: `${action}: ${keys.join(', ')}` });
    if (action !== 'search') setInput('');
  };
  const show = (next: TableState, text: string) => {
    engine.runOperation([snapshotTable(state), snapshotTable(next, { text })], {
      instant: true, recordHistory: state.size > 0, prevStateForHistory: state, logText: text
    });
  };
  return <div className="flex flex-wrap items-center gap-1.5">
    <label className="sr-only" htmlFor="hash-table-key">Key(s)</label>
    <input id="hash-table-key" className={`${field} w-36`} value={input} onChange={e => setInput(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') run('insert'); }} placeholder="e.g. A, 42, cat" />
    <button className={`${button} bg-emerald-700`} disabled={busy} onClick={() => run('insert')}>Insert</button>
    <button className={`${button} bg-rose-700`} disabled={busy} onClick={() => run('delete')}>Delete</button>
    <button className={button} disabled={busy} onClick={() => run('search')}>Search</button>
    <label>Cap <select className={field} disabled={busy} value={cap} onChange={e => {
      const next = Number(e.target.value); setCap(next); show(emptyTable(state.kind, next, state.maxLoadFactor), `Table reset (capacity ${next}).`);
    }}>{(linear ? [7, 11, 17] : [5, 7, 11]).map(v => <option key={v}>{v}</option>)}</select></label>
    <label>Max α <select className={field} disabled={busy} value={state.maxLoadFactor} onChange={e => {
      const load = Number(e.target.value), model = tableModel(state); model.reconfigureLoad(load);
      const next = model.result();
      engine.runOperation(model.snapshots, { instant, recordHistory: next.capacity !== state.capacity, prevStateForHistory: state,
        logText: `Max α -> ${load}` });
    }}>{(linear ? [0.5, 0.75, 0.9] : [0.75, 1, 1.5, 2]).map(v => <option key={v} value={v}>{v}</option>)}</select></label>
    {linear && <label>Del <select className={field} disabled={busy} value={mode} onChange={e => setMode(e.target.value as DeleteMode)}>
      <option value="rehashCluster">Rehash Cluster</option><option value="backward">Backward Shift</option>
    </select></label>}
    <button className={`${button} bg-amber-700`} disabled={busy} onClick={() => {
      const next = emptyTable(state.kind, cap, state.maxLoadFactor), model = tableModel(next);
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!?+-*&%$'.split('');
      for (let i = chars.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [chars[i], chars[j]] = [chars[j], chars[i]]; }
      const count = linear ? Math.max(3, Math.min(10, Math.floor(cap * state.maxLoadFactor)))
        : Math.max(5, Math.min(11, Math.floor(cap * state.maxLoadFactor)));
      chars.slice(0, count).forEach(key => model.insert(key));
      engine.runOperation(model.snapshots, { instant, recordHistory: state.size > 0, prevStateForHistory: state, logText: 'Random Fill' });
    }}>Random Fill</button>
    <label><input type="checkbox" checked={instant} onChange={e => setInstant(e.target.checked)} /> Instant</label>
    <button className={`${button} bg-violet-700`} disabled={busy || !canUndo} onClick={undo}>Undo</button>
    <button className={`${button} bg-slate-600`} disabled={busy} onClick={() => show(emptyTable(state.kind, state.capacity, state.maxLoadFactor), 'Table cleared.')}>Clear</button>
  </div>;
}
