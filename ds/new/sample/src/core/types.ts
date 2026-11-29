export interface ThemePalette {
  BG_DOT: string;
  LEVEL_LINE: string;
  LEVEL_TEXT: string;
  PTR_BLUE: string;
  GREEN: string;
  NODE_PTR_BG: string;
  NODE_VAL_BG: string;
  VAL_TEXT: string;
  ARRAY_UNUSED_BG: string;
  ARRAY_UNUSED_TEXT: string;
  ARRAY_LABEL_OLD: string;
  ARRAY_LABEL_NEW: string;
  SCHEDULER_SCALAR_BG: string;
  HEAP_NEW: string;
  HEAP_NEW_TEXT: string;
  HEAP_COMPARING: string;
  HEAP_COMPARING_TEXT: string;
  HEAP_SATISFIED: string;
  HEAP_SATISFIED_TEXT: string;
  HEAP_HEAPIFIED: string;
  HEAP_HEAPIFIED_TEXT: string;
  HEAP_DELETE_TEXT: string;
  HEAP_INDEX: string;
  HEAP_INACTIVE_FILL: string;
  HEAP_INACTIVE_EDGE: string;
  HEAP_INACTIVE_TEXT: string;
  HEAP_LEVELS: readonly string[];
  HEAP_LEVEL_TEXT: string;
  SONG_BG: string;
  SONG_TEXT: string;
  RED: string;
  LIST_BG: string;
  LIST_ARROW: string;
  QUEUE_WRAP: string;
  TRAV_VISITED: string;
  TRAV_CURRENT: string;
  TRAV_CONSIDERED: string;
  DANGLING: string;
  TEXT_DARK: string;
  DEFAULT: string;
  STROKE: string;
  TEXT: string;
  EDGE: string;
  PATH_EDGE: string;
  UNBALANCED_EDGE: string;
  NEW: string;
  VISIT: string;
  PROCESSED: string;
  BADGE_DEPTH: string;
  PIVOT: string;
  CHILD: string;
  CHILD_TEXT: string;
  FOUND: string;
  FOUND_TEXT: string;
  DELETE: string;
  CHECK: string;
  CHECK_STROKE: string;
  CHECK_TEXT: string;
  NULL_LINK: string;
  ARROW: string;
  BADGE_BG: string;
  BF_BALANCED: string;
  BF_TILT: string;
  BF_UNBALANCED: string;
  PILL_BG: string;
  PILL_BORDER: string;
  PILL_TEXT: string;
  RING_FOCUS: string;
  STRUCT_BORDER: string;
  STRUCT_ELEM_PTR_BG: string;
  STRUCT_HEIGHT_BG: string;
  STRUCT_HEIGHT_TEXT: string;
  STRUCT_PTR_BG: string;
  STRUCT_ROOT_BG: string;
  STRUCT_ROOT_TEXT: string;
  STRUCT_VAL_BG: string;
  STRUCT_VAL_TEXT: string;
  DICT_KEY_BG: string;
  DICT_KEY_TEXT: string;
  DICT_VAL_BG: string;
  DICT_VAL_TEXT: string;
  DICT_FIELD_TAG: string;
  DICT_SUBTEXT: string;
  DICT_DIVIDER: string;
  STRUCT_ARROW: string;
}

export interface SceneBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  hasNodes?: boolean;
}

export interface RecordBadge {
  x: number;
  y: number;
  r: number;
  fill: string;
  stroke: string;
  lineWidth?: number;
  text: string;
  textColor: string;
  font: string;
}

export interface RecordCell {
  offsetX: number;
  offsetY?: number;
  w: number;
  h?: number;
  fill: string;
  radius?: number;
  stroke?: string;
  lineWidth?: number;
  text?: string;
  textOffsetY?: number;
  textColor?: string;
  font?: string;
  dotColor?: string;
  dotR?: number;
  topLabel?: string;
  bottomLabel?: string;
  fieldLabel?: { text: string; color: string };
}

export type RecordHitBox =
  | { shape: 'circle'; offsetX?: number; offsetY?: number; r: number }
  | { shape: 'rect'; x: number; y: number; w: number; h: number };

export interface SceneTooltip {
  text: string;
  color: string;
  anchorY: number;
}

export interface SceneRecord {
  id: string;
  entityId?: string | number;
  payload?: unknown;
  interactive: boolean;
  shape: 'circle' | 'cells';
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  scale?: number;
  alpha?: number;
  fill?: string;
  stroke?: string;
  lineWidth?: number;
  ringColor?: string | null;
  outlineColor?: string | null;
  text?: string;
  textColor?: string;
  font?: string;
  textLines?: Array<{ text: string; y: number; color: string; font: string }>;
  separator?: { x1: number; x2: number; y: number; color: string };
  badges?: RecordBadge[];
  cells?: RecordCell[];
  leftLabel?: {
    text: string;
    offsetX: number;
    offsetY: number;
    font?: string;
    color?: string;
  };
  headerLabel?: {
    text: string;
    offsetX: number;
    offsetY: number;
    font?: string;
    color?: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
  };
  hitBoxes?: RecordHitBox[];
  tooltip?: SceneTooltip | null;
}

export interface ScenePointer {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  radius?: number;
  alpha?: number;
  labelPosition?: 'top' | 'left';
  labelOffsetX?: number;
  labelOffsetY?: number;
  labelBaseline?: CanvasTextBaseline;
  labelColor?: string;
  labelFont?: string;
  dotColor?: string;
  dotR?: number;
  showDot?: boolean;
  dotAlpha?: number;
}

export type SceneConnector =
  | {
      id: string;
      route: 'straight';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      dashed?: boolean;
      showHead?: boolean;
      head?: number;
      lineWidth?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'routed';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      below?: boolean;
      color: string;
      lineWidth?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'viaArrow';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      midX: number;
      midY: number;
      color: string;
      lineWidth?: number;
      head?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'playing';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      dashed?: boolean;
      lineWidth?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      lineWidth?: number;
      roundCap?: boolean;
      alpha?: number;
    }
  | {
      id: string;
      route: 'nullTick';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      perpSize?: number;
      color: string;
      lineWidth?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'verticalExitArrow';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      exitY: number;
      useVerticalExit: boolean;
      bend?: number;
      color: string;
      lineWidth?: number;
      head?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'bezierArrow';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      endX2: number;
      cp1X: number;
      cp1Y: number;
      cp2X: number;
      cp2Y: number;
      color: string;
      lineWidth?: number;
      head?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'detour';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      amount: number;
      offset?: number;
      color: string;
      lineWidth?: number;
      head?: number;
      alpha?: number;
    }
  | {
      id: string;
      route: 'wrapArrow';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      bottom: number;
      color: string;
      dashed?: boolean;
      alpha?: number;
    }
  | {
      id: string;
      route: 'tailArrow';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      offset: number;
      radius: number;
      color: string;
      dashed?: boolean;
      lineWidth?: number;
      head?: number;
      alpha?: number;
    };

export interface SceneDot {
  id?: string;
  x: number;
  y: number;
  r: number;
  color: string;
  alpha?: number;
}

export type SceneOverlay =
  | { id: string; kind: 'circleFlash'; x: number; y: number; r?: number }
  | { id: string; kind: 'boxFlash'; x: number; y: number; w: number; h: number }
  | { id: string; kind: 'linkedNodeFlash'; x: number; y: number; cell: number; nodeWidth: number; elementOffsetY: number }
  | { id: string; kind: 'cross'; x: number; y: number; w: number; h: number }
  | {
      id: string;
      kind: 'floatingText';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      text: string;
      font: string;
      color: string;
      progress?: number;
    }
  | {
      id: string;
      kind: 'pill';
      x: number;
      y: number;
      w?: number;
      h?: number;
      padX?: number;
      radius?: number;
      fill: string;
      stroke: string;
      lineWidth?: number;
      text: string;
      textColor: string;
      font?: string;
      alpha?: number;
    }
  | {
      id: string;
      kind: 'dashedLine';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      lineWidth?: number;
      alpha?: number;
    };

export interface SceneGuide {
  y: number;
  label: string;
}

export interface CompiledScene {
  foreground?: { records: SceneRecord[]; pointers: ScenePointer[]; connectors: SceneConnector[]; dots: SceneDot[] };
  sequenceRibbon?: { label: string; values: readonly number[]; theme: ThemePalette };
  guides?: SceneGuide[];
  backConnectors?: SceneConnector[];
  records: SceneRecord[];
  pointers: ScenePointer[];
  connectors: SceneConnector[];
  dots?: SceneDot[];
  overlays: SceneOverlay[];
  bounds?: SceneBounds;
}

export interface TraceSnapshot<TState = unknown, TMeta = unknown> {
  state: TState;
  meta: TMeta;
  text: string;
  pause: boolean;
  pauseSeconds?: number;
  speedScale?: number;
  morphDurationSeconds?: number;
  visualOnly: boolean;
  keepStatus: boolean;
}

export interface ResolvedSnapshot<TState = unknown, TMeta = unknown, TResolved = unknown>
  extends TraceSnapshot<TState, TMeta> {
  resolved: TResolved;
}

export type PlaybackMachineState = 'IDLE' | 'CAMERA' | 'MORPH' | 'WAITING' | 'STEP_WAIT';

export interface PlaybackStatus {
  state: PlaybackMachineState;
  isPaused: boolean;
  stepMode: boolean;
  isBusy: boolean;
  index: number;
  total: number;
}

export interface CompileContext<
  TState = unknown,
  TMeta = unknown,
  TViewOpts = Record<string, unknown>,
  TResolved = unknown
> {
  snapA: ResolvedSnapshot<TState, TMeta, TResolved> | null;
  snapB: ResolvedSnapshot<TState, TMeta, TResolved> | null;
  t: number;
  rawMorphProgress: number;
  playbackState: PlaybackMachineState;
  theme: ThemePalette;
  viewOpts: TViewOpts;
  hoveredRecordId: string | null;
  dimGroupIds: Set<string | number> | null;
}

export interface LayoutEngine<
  TState = unknown,
  TMeta = unknown,
  TViewOpts = Record<string, unknown>,
  TResolved = unknown
> {
  /**
   * Cache key for deferred layout reuse (e.g. return snapshot.state when layout depends only on domain state).
   * Omit or return undefined when layout depends on meta/previous frames.
   */
  getCacheKey?: (snapshot: TraceSnapshot<TState, TMeta>) => unknown;
  resolve: (
    snapshot: TraceSnapshot<TState, TMeta>,
    viewOpts: TViewOpts,
    prevResolved?: TResolved | null
  ) => TResolved;
  getBounds: (resolved: TResolved, viewOpts: TViewOpts) => SceneBounds;
  mergeBounds?: (a: SceneBounds, b: SceneBounds) => SceneBounds;
  getRelatedIds?: (state: TState, entityId: string | number) => Set<string | number> | null;
  defaultCamera?: (viewWidth: number, viewHeight: number) => { scale: number; x: number; y: number };
}

export interface SceneCompiler<
  TState = unknown,
  TMeta = unknown,
  TViewOpts = Record<string, unknown>,
  TResolved = unknown
> {
  /**
   * If true, compile() receives both snapA and snapB and handles cross-snapshot morphing itself.
   * If false/omitted, SceneEngine compiles snapA & snapB separately and uses generic interpolateScenes().
   */
  handlesInterpolation?: boolean;
  compile: (ctx: CompileContext<TState, TMeta, TViewOpts, TResolved>) => CompiledScene;
}

export interface LegendSampleItem {
  id: string;
  label: string;
  swatchKind: 'colorBox' | 'dot' | 'line' | 'ptrBox' | 'ptrNull' | 'ptrArrow' | 'symbol' | 'avlCircle' | 'avlStruct';
  color?: string;
  borderColor?: string;
  symbol?: string;
  thick?: boolean;
}

export interface InspectorRow {
  label: string;
  value: string;
}

export interface HelpSection {
  title: string;
  paragraphs?: string[];
  bullets?: Array<{ lead?: string; text: string; complexity?: string }>;
}

export interface ViewOptionToggleDef<TViewOpts> {
  key: keyof TViewOpts;
  label: string;
  title: string;
  relayout?: boolean;
}

export interface VisualizerEngineHandle<TState, TMeta, TViewOpts> {
  isBusy: () => boolean;
  runOperation: (
    snapshots: TraceSnapshot<TState, TMeta>[],
    options?: {
      nextState?: TState;
      instant?: boolean;
      logText?: string | null;
      recordHistory?: boolean;
      prevStateForHistory?: TState;
      clearInputsOnSuccess?: boolean;
    }
  ) => void;
  setStatus: (text: string) => void;
  resetView: (nextState: TState, statusText: string, logText?: string) => void;
  pushHistory: (prevState: TState) => void;
  restoreHistory: () => TState | undefined;
  canUndo: () => boolean;
}
