import { factorDescription, factorize, type Dataset, type HashConfig, type HashMode } from './model';

const fieldClass = 'rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-900 dark:text-slate-100';
const buttonClass = 'rounded bg-sky-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40';
export function HashToolbar({ config, setConfig, instant, setInstant, busy, onRun, onReset, historyOpen, setHistoryOpen, historyCount }: {
  config: HashConfig; setConfig: (next: HashConfig) => void; instant: boolean; setInstant: (v: boolean) => void;
  busy: boolean; onRun: () => void; onReset: () => void; historyOpen: boolean; setHistoryOpen: (v: boolean) => void; historyCount: number;
}) {
  const set = (patch: Partial<HashConfig>) => setConfig({ ...config, ...patch });
  const switchMode = (mode: HashMode) => {
    setConfig({ ...config, mode, m: mode === 'MODULAR' ? 101 : mode === 'MAD' ? 70 : 97,
      pattern: 'random', base: 31, dataset: 'unique' });
    onReset();
  };
  const number = (label: string, value: number, patch: (n: number) => Partial<HashConfig>, min: number, max: number) =>
    <label className="flex items-center gap-1">{label}
      <input className={`${fieldClass} w-20`} type="number" min={min} max={max} value={Number.isNaN(value) ? '' : value}
        onChange={e => set(patch(e.target.value === '' ? NaN : Number(e.target.value)))} />
    </label>;
  const patterns = config.mode === 'MAD' ? [70, 2, 5, 7, 10, 14, 35]
    : [...new Set([config.m, ...factorize(config.m).map(f => f.prime), ...(config.m === 101 ? [2, 3, 5, 10, 50, 100] : config.m === 70 ? [2, 5, 7, 10, 14, 35] : [2, 3, 5, 7])])].filter(Number.isFinite);
  return <div className="flex flex-wrap items-center gap-2 text-xs">
    {(['MODULAR', 'MAD', 'POLY'] as const).map(mode => <button key={mode} type="button" disabled={busy}
      aria-pressed={config.mode === mode} className={`${buttonClass} ${config.mode === mode ? 'bg-violet-700' : ''}`}
      onClick={() => switchMode(mode)}>{mode === 'POLY' ? 'Polynomial (Strings)' : mode === 'MAD' ? 'MAD Hashing' : 'Modular Hashing'}</button>)}
    {number('M', config.m, m => ({ m, pattern: 'random' }), 2, 5000)}
    <span>{factorDescription(config.m)}</span>
    {config.mode === 'POLY' ? <>
      <label>Preset <select className={fieldClass} value=""
        onChange={e => { if (e.target.value === 'good') set({ base: 31, m: 97 }); else if (e.target.value === 'bad') set({ base: 20, m: 100 }); else if (e.target.value === 'p1') set({ base: 1, m: 97 }); }}>
        <option value="">Custom</option><option value="good">Good: p=31, M=97</option>
        <option value="bad">Bad: p=20, M=100</option><option value="p1">Order-blind: p=1</option></select></label>
      {number('p', config.base, base => ({ base }), 1, 10000)}
      <label>Dataset <select className={fieldClass} value={config.dataset} onChange={e => set({ dataset: e.target.value as Dataset })}>
        <option value="unique">Unique random words</option><option value="suffix">Shared suffix</option><option value="anagrams">Anagrams</option>
      </select></label>
    </> : <>
      {config.mode === 'MODULAR' && <label>Preset <select className={fieldClass} value=""
        onChange={e => { if (e.target.value) set({ m: Number(e.target.value), pattern: 'random' }); }}>
        <option value="">Custom</option><option value="101">101 (prime)</option><option value="70">70 (composite)</option><option value="64">64 (power of 2)</option>
      </select></label>}
      {config.mode === 'MAD' && <>
        <label>p <select className={fieldClass} value={config.prime} onChange={e => {
          const prime = Number(e.target.value); set({ prime, a: Math.min(config.a, prime - 1), b: Math.min(config.b, prime - 1) });
        }}><option value="1009">1009</option><option value="4001">4001</option><option value="10007">10007</option></select></label>
        {number('a', config.a, a => ({ a }), 1, config.prime - 1)}
        {number('b', config.b, b => ({ b }), 0, config.prime - 1)}
        <button className={buttonClass} type="button" onClick={() => set({ a: 1 + Math.floor(Math.random() * (config.prime - 1)), b: Math.floor(Math.random() * config.prime) })}>Random (a, b)</button>
      </>}
      <label>Pattern <select className={fieldClass} value={config.pattern} onChange={e => set({ pattern: e.target.value })}>
        <option value="random">Random uniform</option>{patterns.map(n => <option value={n} key={n}>Step f = {n}</option>)}
      </select></label>
      {config.mode === 'MODULAR' && <label>Offset <select className={fieldClass} value={config.offset} onChange={e => set({ offset: e.target.value as HashConfig['offset'] })}>
        <option value="fixed">Constant q=3</option><option value="mult10">Random multiple of 10</option>
      </select></label>}
    </>}
    {number('N', config.n, n => ({ n }), 10, 500000)}
    <label className="flex items-center gap-1"><input type="checkbox" checked={instant} onChange={e => setInstant(e.target.checked)} /> Instant</label>
    <button className={buttonClass} type="button" disabled={busy} onClick={onRun}>Run</button>
    <button className={buttonClass} type="button" onClick={onReset}>Reset</button>
    <button className={buttonClass} type="button" aria-expanded={historyOpen} onClick={() => setHistoryOpen(!historyOpen)}>History ({historyCount})</button>
  </div>;
}
