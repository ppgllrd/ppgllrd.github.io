import { useState } from 'react';
import type { VisualizerEngineHandle } from '../../core/types';
import type { SetViewOptions } from './layout';
import { initialSet, setModel, setSnapshot, type SetMeta, type SetOperation, type SetState } from './model';

const field = 'rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-950';
const button = 'rounded bg-sky-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40';
export function SetToolbar({ state, engine, value, setValue, busy, canUndo, undo }: {
  state: SetState; engine: VisualizerEngineHandle<SetState, SetMeta, SetViewOptions>;
  value: string; setValue: (value: string) => void; busy: boolean; canUndo: boolean; undo: () => void;
}) {
  const [other, setOther] = useState(''), [capacity, setCapacity] = useState('8'), [instant, setInstant] = useState(false);
  const parse = (input: string, single = false, allowEmpty = false): number[] | null => {
    const parts = input.trim().split(/[\s,;]+/).filter(Boolean);
    if (!parts.length && !allowEmpty) { engine.setStatus('Please enter an integer first.'); return null; }
    if (single && parts.length !== 1) { engine.setStatus('Contains accepts a single integer.'); return null; }
    for (const part of parts) {
      if (!/^-?\d+$/.test(part) || Number(part) < -9999 || Number(part) > 99999) {
        engine.setStatus(`Invalid integer "${part}": values must be between -9999 and 99999.`); return null;
      }
    }
    return parts.map(Number);
  };
  const apply = (action: 'insert' | 'delete' | 'contains' | 'iterate' | SetOperation) => {
    if (engine.isBusy()) return;
    const merge = action === 'union' || action === 'intersection' || action === 'difference';
    const values = action === 'iterate' ? [] : parse(merge ? other : value, action === 'contains', merge);
    if (!values) return;
    const model = setModel(state);
    if (merge) model.merge(action, values);
    else if (action === 'iterate') model.iterate();
    else for (const number of values) model[action](number);
    const changed = merge || action === 'insert' || action === 'delete' && model.result().items.length !== state.items.length;
    engine.runOperation(model.snapshots, { instant, recordHistory: changed, prevStateForHistory: state, logText: action });
    if (action === 'insert' || action === 'delete') setValue('');
  };
  const fresh = (random: boolean) => {
    const n = Number(capacity);
    if (state.kind === 'sortedarrayset' && (!/^\d+$/.test(capacity) || n < 1 || n > 64)) {
      engine.setStatus('Initial capacity must be between 1 and 64.'); return;
    }
    const cap = state.kind === 'sortedarrayset' ? n : 8, values = new Set<number>();
    const count = random ? state.kind === 'sortedarrayset' ? Math.min(cap, Math.max(1, Math.ceil(Math.random() * cap * 2 / 3))) : 3 + Math.floor(Math.random() * 4) : 0;
    while (values.size < count) values.add(1 + Math.floor(Math.random() * Math.max(25, count * 3 + 5)));
    const next = initialSet(state.kind, [...values], cap);
    engine.runOperation([setSnapshot(next, random ? 'Generated random set.' : 'Created empty set.')],
      { instant: true, recordHistory: true, prevStateForHistory: state, logText: random ? 'Random' : 'New' });
  };
  return <div className="flex flex-wrap items-center gap-1.5 text-xs">
    <label>Value <input className={`${field} w-28`} value={value} onChange={e => setValue(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') apply('insert'); }} placeholder="1, 2, 3" /></label>
    <button className={button} disabled={busy} onClick={() => apply('insert')}>Insert</button>
    <button className={button} disabled={busy} onClick={() => apply('delete')}>Delete</button>
    <button className={button} disabled={busy} onClick={() => apply('contains')}>Contains</button>
    <button className={button} disabled={busy} onClick={() => apply('iterate')}>Iterate</button>
    <label>Other set <input className={`${field} w-28`} value={other} onChange={e => setOther(e.target.value)} placeholder="1, 2, 3" /></label>
    {(['union', 'intersection', 'difference'] as const).map(action =>
      <button key={action} className={button} disabled={busy} onClick={() => apply(action)}>{action[0].toUpperCase() + action.slice(1)}</button>)}
    {state.kind === 'sortedarrayset' && <label>Capacity <input className={`${field} w-14`} value={capacity}
      onChange={e => setCapacity(e.target.value)} type="number" min="1" max="64" /></label>}
    <button className={button} disabled={busy} onClick={() => fresh(false)}>New</button>
    <button className={button} disabled={busy} onClick={() => fresh(true)}>Random</button>
    <button className={button} disabled={busy} onClick={() => {
      const model = setModel(state); model.clear();
      engine.runOperation(model.snapshots, { instant, recordHistory: state.items.length > 0,
        prevStateForHistory: state, logText: 'Clear' });
    }}>Clear</button>
    <label><input type="checkbox" checked={instant} onChange={e => setInstant(e.target.checked)} /> Instant</label>
    <button className={button} disabled={busy || !canUndo} onClick={undo}>Undo</button>
  </div>;
}
