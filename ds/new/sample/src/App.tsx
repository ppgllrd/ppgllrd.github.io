import { useEffect, useState } from 'react';
import { HelpCircle, Moon, PanelBottomClose, PanelBottomOpen, Sun } from 'lucide-react';
import { HelpModal } from './components/HelpModal';
import { VisualizerWorkspace } from './components/VisualizerWorkspace';
import { DOMAIN_DESCRIPTORS, type VisualizerDomainId } from './domains/registry';

const DOMAIN_ORDER: VisualizerDomainId[] = ['avl', 'avlset', 'avldictionary', 'bst', 'linkedstack', 'linkedqueue', 'javalinkedlist', 'javaarraystack', 'javaarrayqueue', 'javaarraylist', 'bft', 'dft', 'leftist', 'maxiphobic', 'hashfunctions', 'dijkstra', 'dijkstraopt', 'linearprobing', 'separatechaining', 'sortedarrayset', 'sortedlinkedset', 'singly', 'linked', 'playlist', 'heap', 'arraylist', 'scheduler', 'binaryheap'];

export default function App({ domain }: { domain?: VisualizerDomainId }) {
  const [activeDomain, setActiveDomain] = useState<VisualizerDomainId>(domain ?? 'avl');
  const [isDark, setIsDark] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    if (!helpOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHelpOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen]);

  const descriptor = DOMAIN_DESCRIPTORS[activeDomain];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#0d1117] dark:text-slate-100">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 px-4 py-2 md:flex-nowrap md:gap-8">
        <div className="flex items-center shrink-0">
          <span className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            AlgoStruct Studio
          </span>
        </div>

        {!domain && <nav
          aria-label="Data Structure Modules"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-0.5 md:order-none md:w-auto md:min-w-0"
        >
          {DOMAIN_ORDER.map(id => {
            const item = DOMAIN_DESCRIPTORS[id];
            const isActive = activeDomain === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveDomain(id)}
                className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </nav>}

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(o => !o)}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              drawerOpen
                ? 'border-sky-600 bg-sky-700 text-white'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {drawerOpen ? <PanelBottomClose className="h-3.5 w-3.5" /> : <PanelBottomOpen className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{descriptor.drawerTitle} &amp; Log</span>
            <span className="sm:hidden">Log</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDark(d => !d)}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-600" />}
            <span className="hidden md:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label={`Help for ${descriptor.shortLabel}`}
            title="Algorithm info & shortcuts"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </header>

      <VisualizerWorkspace
        key={activeDomain}
        domainId={activeDomain}
        standalone={Boolean(domain)}
        isDark={isDark}
        drawerOpen={drawerOpen}
        helpOpen={helpOpen}
      />

      <HelpModal
        open={helpOpen}
        title={descriptor.helpTitle}
        sections={descriptor.helpSections}
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}
