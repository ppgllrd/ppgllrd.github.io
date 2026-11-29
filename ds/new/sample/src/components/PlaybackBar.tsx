import type { PlaybackStatus, ViewOptionToggleDef } from '../core/types';

interface PlaybackBarProps<TViewOpts extends object> {
  playback: PlaybackStatus;
  speed: number;
  onSpeedChange: (val: number) => void;
  onStepBack: () => void;
  onTogglePause: () => void;
  onStepFwd: () => void;
  onSkip: () => void;
  stepMode: boolean;
  onStepModeChange: (enabled: boolean) => void;
  autoFit: boolean;
  onAutoFitChange: (enabled: boolean) => void;
  viewOpts: TViewOpts;
  viewOptionDefs: ViewOptionToggleDef<TViewOpts>[];
  onToggleViewOption: (key: keyof TViewOpts, relayout?: boolean) => void;
}

export function PlaybackBar<TViewOpts extends object>({
  playback,
  speed,
  onSpeedChange,
  onStepBack,
  onTogglePause,
  onStepFwd,
  onSkip,
  stepMode,
  onStepModeChange,
  autoFit,
  onAutoFitChange,
  viewOpts,
  viewOptionDefs,
  onToggleViewOption
}: PlaybackBarProps<TViewOpts>) {
  const hasSteps = playback.total > 1;
  const atEnd = playback.index >= playback.total - 1 && playback.state === 'IDLE';
  const pauseDisabled = !hasSteps || atEnd;
  const stepBackDisabled = !hasSteps || (playback.index === 0 && playback.state === 'IDLE');
  const stepFwdDisabled = !hasSteps || atEnd;
  const skipDisabled = !hasSteps || atEnd;

  const pauseLabel =
    playback.state === 'STEP_WAIT' ? 'Next' : playback.isPaused ? 'Resume' : 'Pause';

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
      <label className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
        <span>Speed:</span>
        <input
          type="range"
          min={0.25}
          max={3}
          step={0.25}
          value={speed}
          onChange={e => onSpeedChange(parseFloat(e.target.value))}
          aria-label="Animation speed multiplier"
          className="w-20 cursor-pointer accent-sky-600"
        />
        <span className="min-w-9 text-center font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-100">
          {speed.toFixed(2).replace(/\.00$/, '.0')}x
        </span>
      </label>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onStepBack}
          disabled={stepBackDisabled}
          title="Step Backward (Left Arrow)"
          aria-label="Step Backward"
          className="rounded bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          |&lt;
        </button>
        <button
          type="button"
          onClick={onTogglePause}
          disabled={pauseDisabled}
          title="Pause / Resume / Next (Space)"
          className={`min-w-[70px] rounded px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap ${
            playback.state === 'STEP_WAIT'
              ? 'bg-teal-700 hover:bg-teal-600'
              : 'bg-slate-600 hover:bg-slate-500'
          }`}
        >
          {pauseLabel}
        </button>
        <button
          type="button"
          onClick={onStepFwd}
          disabled={stepFwdDisabled}
          title="Step Forward (Right Arrow)"
          aria-label="Step Forward"
          className="rounded bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          &gt;|
        </button>
        <button
          type="button"
          onClick={onSkip}
          disabled={skipDisabled}
          title="Skip animation to end"
          aria-label="Skip to end"
          className="rounded bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          &gt;&gt;|
        </button>
      </div>

      <label
        title="Pause at every logical algorithm step"
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
          stepMode
            ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300'
            : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
        }`}
      >
        <input
          type="checkbox"
          checked={stepMode}
          onChange={e => onStepModeChange(e.target.checked)}
          className="m-0 cursor-pointer accent-amber-600"
        />
        <span>Step-by-step</span>
      </label>

      {viewOptionDefs.map(def => (
        <label
          key={String(def.key)}
          title={def.title}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
        >
          <input
            type="checkbox"
            checked={Boolean(viewOpts[def.key])}
            onChange={() => onToggleViewOption(def.key, def.relayout)}
            className="m-0 cursor-pointer accent-sky-600"
          />
          <span>{def.label}</span>
        </label>
      ))}

      <label
        title="Automatically zoom & center structure on operations"
        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
      >
        <input
          type="checkbox"
          checked={autoFit}
          onChange={e => onAutoFitChange(e.target.checked)}
          className="m-0 cursor-pointer accent-sky-600"
        />
        <span>Auto-Fit</span>
      </label>
    </div>
  );
}
