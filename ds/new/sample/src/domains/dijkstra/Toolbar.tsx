import { useState } from 'react';
import { copyGraph, GRAPH_PRESETS, randomGraph, type Graph } from './model';

const field = 'rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-900 dark:text-slate-100';
const button = 'rounded bg-sky-700 px-2 py-1 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40';
export function DijkstraToolbar({ graph, setGraph, source, setSource, optimized, locked, start, reset, setStatus }: {
  graph: Graph; setGraph: (graph: Graph) => void; source: string; setSource: (s: string) => void;
  optimized: boolean; locked: boolean; start: () => void; reset: () => void; setStatus: (s: string) => void;
}) {
  const [u, setU] = useState(''), [v, setV] = useState(''), [weight, setWeight] = useState('4');
  const [label, setLabel] = useState(''), [x, setX] = useState('380'), [y, setY] = useState('200');
  const ids = Object.keys(graph.nodes);
  const update = (next: Graph) => {
    setGraph(next);
    if (!Object.hasOwn(next.nodes, source)) setSource(Object.keys(next.nodes)[0] ?? '');
  };
  const saveNode = () => {
    const id = label.trim(), px = Number(x), py = Number(y);
    if (!/^[a-zA-Z0-9_]{1,12}$/.test(id) || !Number.isFinite(px) || !Number.isFinite(py) || !x.trim() || !y.trim()) {
      setStatus('Enter a vertex label (letters, digits or underscore) and finite X/Y coordinates.'); return;
    }
    const next = copyGraph(graph); next.nodes[id] = { x: px, y: py }; update(next); setLabel('');
  };
  const saveEdge = () => {
    const n = Number(weight);
    if (!Object.hasOwn(graph.nodes, u) || !Object.hasOwn(graph.nodes, v) || u === v ||
      !/^\d+$/.test(weight) || n < 1 || n > 999) {
      setStatus('Choose distinct vertices and an integer weight between 1 and 999.'); return;
    }
    const next = copyGraph(graph), index = next.edges.findIndex(e => e.u === u && e.v === v || !next.directed && e.u === v && e.v === u);
    if (index >= 0) next.edges[index].w = n; else next.edges.push({ u, v, w: n });
    update(next);
  };
  return <div className="space-y-1.5 text-xs">
    <div className="flex flex-wrap items-center gap-2">
      {optimized && <>
        <label>Graph <select className={field} disabled={locked} defaultValue="sample" onChange={e => {
          const next = copyGraph(GRAPH_PRESETS[e.target.value]); next.directed = graph.directed; update(next);
        }}><option value="sample">Sample</option><option value="dense">Dense</option><option value="sparse">Sparse</option>
          <option value="diamond">Equal Costs</option><option value="disconnected">Disconnected</option></select></label>
        <button type="button" className={button} disabled={locked} onClick={() => update(randomGraph(graph.directed))}>Random</button>
        <label><input type="checkbox" checked={graph.directed} disabled={locked} onChange={e => {
          const next = copyGraph(graph); next.directed = e.target.checked;
          if (!next.directed) { const seen = new Set<string>(); next.edges = next.edges.filter(edge => {
            const key = [edge.u, edge.v].sort().join('\0'); if (seen.has(key)) return false; seen.add(key); return true;
          }); }
          update(next);
        }} /> Directed</label>
      </>}
      <label>Source <select className={field} disabled={locked} value={source} onChange={e => setSource(e.target.value)}>
        {!ids.length && <option value="">No vertices</option>}{ids.map(id => <option key={id} value={id}>{id}</option>)}
      </select></label>
      <button type="button" className={`${button} bg-emerald-700`} disabled={locked || !ids.length} onClick={start}>Start</button>
      <button type="button" className={`${button} bg-rose-700`} onClick={reset}>Reset</button>
    </div>
    {optimized && <div className="flex flex-wrap items-center gap-2">
      <span className="font-bold">Graph editor</span>
      <label>Vertex <input className={`${field} w-20`} disabled={locked} value={label} onChange={e => setLabel(e.target.value)} placeholder="label" /></label>
      <label>X <input className={`${field} w-16`} disabled={locked} value={x} onChange={e => setX(e.target.value)} type="number" /></label>
      <label>Y <input className={`${field} w-16`} disabled={locked} value={y} onChange={e => setY(e.target.value)} type="number" /></label>
      <button type="button" className={button} disabled={locked} onClick={saveNode}>Add / Move Node</button>
      <button type="button" className={button} disabled={locked || !label || !Object.hasOwn(graph.nodes, label)} onClick={() => {
        const next = copyGraph(graph); delete next.nodes[label]; next.edges = next.edges.filter(e => e.u !== label && e.v !== label); update(next); setLabel('');
      }}>Delete Node</button>
      <label>From <select className={field} disabled={locked} value={u} onChange={e => setU(e.target.value)}><option value="">—</option>{ids.map(id => <option key={id}>{id}</option>)}</select></label>
      <label>To <select className={field} disabled={locked} value={v} onChange={e => setV(e.target.value)}><option value="">—</option>{ids.map(id => <option key={id}>{id}</option>)}</select></label>
      <label>Weight <input className={`${field} w-16`} type="number" min="1" max="999" disabled={locked} value={weight} onChange={e => setWeight(e.target.value)} /></label>
      <button type="button" className={button} disabled={locked} onClick={saveEdge}>Add / Edit Edge</button>
      <button type="button" className={button} disabled={locked} onClick={() => {
        const next = copyGraph(graph); const before = next.edges.length;
        next.edges = next.edges.filter(e => !(e.u === u && e.v === v || !next.directed && e.u === v && e.v === u));
        if (next.edges.length === before) { setStatus('Select an existing edge to delete.'); return; }
        update(next);
      }}>Delete Edge</button>
    </div>}
  </div>;
}
