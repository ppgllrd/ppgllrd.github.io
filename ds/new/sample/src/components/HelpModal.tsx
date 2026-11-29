import type { HelpSection } from '../core/types';

interface HelpModalProps {
  open: boolean;
  title: string;
  sections: HelpSection[];
  onClose: () => void;
}

export function HelpModal({ open, title, sections, onClose }: HelpModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 text-slate-800 dark:text-slate-100">
        <div className="flex items-start justify-between gap-4">
          <h2 id="help-modal-title" className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help dialog"
            className="rounded px-2 py-0.5 text-xl font-bold leading-none text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            ×
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {sections.map(sec => (
            <section key={sec.title}>
              <h3 className="border-b border-slate-200 dark:border-slate-700 pb-1 text-sm font-semibold text-sky-700 dark:text-sky-400">
                {sec.title}
              </h3>
              {sec.paragraphs?.map((p, idx) => (
                <p key={idx} className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {p}
                </p>
              ))}
              {sec.bullets && (
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                  {sec.bullets.map((b, idx) => (
                    <li key={idx}>
                      {b.lead && <strong className="text-slate-900 dark:text-slate-100">{b.lead} </strong>}
                      <span>{b.text}</span>
                      {b.complexity && (
                        <code className="ml-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-rose-700 dark:text-rose-300">
                          {b.complexity}
                        </code>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section>
            <h3 className="border-b border-slate-200 dark:border-slate-700 pb-1 text-sm font-semibold text-sky-700 dark:text-sky-400">
              Navigation &amp; Keyboard Shortcuts
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Canvas:</strong> Drag to pan, scroll wheel or pinch to zoom, click any node to copy into input.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-slate-100">Playback:</strong>{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
                  Space
                </kbd>{' '}
                Pause/Resume/Next,{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
                  ←
                </kbd>
                /
                <kbd className="rounded border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
                  →
                </kbd>{' '}
                Step Back/Forward,{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
                  Ctrl+Z
                </kbd>{' '}
                Undo.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
