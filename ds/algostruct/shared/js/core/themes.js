(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  /**
   * Light/dark theme palettes for canvas rendering and matching CSS custom properties.
   * CORE_THEMES contains immutable canvas colors; UI_THEMES contains CSS variables derived from
   * those palettes, injected by injectThemeVariables().
   */
  core.CORE_THEMES = {
    light: {
      IS_DARK: false,
      TRANSPARENT: 'rgba(0, 0, 0, 0)',

      // Canvas background, guides & overlays
      BG_DOT: 'rgba(15, 23, 42, 0.10)',
      LEVEL_LINE: 'rgba(15, 23, 42, 0.2)',
      LEVEL_TEXT: 'rgba(71, 85, 105, 0.72)',
      PILL_BG: '#FFFFFF',
      PILL_BORDER: '#CBD5E1',
      PILL_TEXT: '#1E293B',
      BADGE_BG: '#FFFFFF',
      CELL_STROKE: '#FFFFFF',
      STRUCT_BORDER: '#334155',
      RING_FOCUS: '#1565C0',

      // Typography
      TEXT_DARK: '#1F2328',
      TEXT_MUTED: '#64748B',
      VAL_TEXT: '#E60000',
      TEXT_ON_SOLID: '#FFFFFF',
      TEXT_ON_BRIGHT: '#111111',
      HEAP_LEVEL_CELL_TEXT: '#1F2328',

      // Core data-structure node & container surfaces
      NODE_VAL_BG: '#B6F8B6',
      NODE_VAL_STROKE: '#66BB6A',
      NODE_PTR_BG: '#91F4F4',
      NODE_PTR_BORDER: '#0097A7',
      SECONDARY_FILL: '#80DEEA',
      SECONDARY_TEXT: '#00363A',
      HANDLE_BG: '#C78CFF',
      HANDLE_ARROW: '#8D35C9',
      STRUCT_ELEM_PTR_BG: '#D69EFF',
      STRUCT_META_BG: '#FFF95B',
      STRUCT_META_TEXT: '#C60000',
      WARM_CELL_BG: '#FFF59D',
      WARM_CELL_TEXT: '#E60000',
      WARM_CELL_BORDER: '#D4B106',
      DICT_VAL_BG: '#FFD8A8',
      DICT_VAL_TEXT: '#1F2328',
      CIRCLE_DIVIDER: 'rgba(31, 35, 40, 0.22)',

      // Semantic pointer, edge & algorithm states
      PTR_BLUE: '#1565C0',
      GREEN: '#00B843',
      RED: '#E60000',
      DANGLING: '#EF6C00',
      POSITIVE_LABEL: '#2E7D32',
      NEW: '#43A047',
      VISIT: '#1E88E5',
      FOUND: '#00C853',
      FOUND_TEXT: '#FFFFFF',
      DELETE: '#E53935',
      MISS_CELL_BG: '#E53935',
      PIVOT: '#F4511E',
      CHILD: '#FFB300',
      CHILD_TEXT: '#1F2328',
      PATH_EDGE: '#FF8F00',
      UNBALANCED_EDGE: '#AA00FF',
      PROCESSED: '#9C27B0',
      CHECK: '#CE93D8',
      CHECK_STROKE: '#8E24AA',
      CHECK_TEXT: '#2A0845',
      HEAP_HEAPIFIED: '#FFF176',
      HEAP_HEAPIFIED_TEXT: '#3E2723',
      GRAPH_VISITED_BG: '#FFF176',
      HEAP_LEVELS: ['#FFCC80', '#F8BBD0', '#BBDEFB', '#E1BEE7', '#B2DFDB', '#F0F4C3', '#CFD8DC'],
      EMPTY_FILL: '#FFF3E0',
      EMPTY_STROKE: '#FB8C00',
      EMPTY_TEXT: '#E65100',
      INACTIVE_FILL: '#E2E8F0',
      INACTIVE_STROKE: '#94A3B8',
      INACTIVE_EDGE: '#CBD5E1',
      SLOT_TAG_BG: '#37474F',
      UPDATE_BG: '#FFD54F',
      FLY_BG: '#FFD54F',
      DIST_BADGE_BG: '#EDE7F6',
      DIST_BADGE_BORDER: '#B39DDB',
      DIST_BADGE_TEXT: '#4527A0',
      QUEUE_WRAP: '#4B00D8',
      BADGE_DEPTH: '#0284C7',
      RB_RED_BG: '#D32F2F',
      RB_BLACK_BG: '#1F2937',
      RB_BLACK_BORDER: '#1F2937'
    },
    dark: {
      IS_DARK: true,
      TRANSPARENT: 'rgba(0, 0, 0, 0)',

      // Canvas background, guides & overlays
      BG_DOT: 'rgba(226, 232, 240, 0.08)',
      LEVEL_LINE: 'rgba(226, 232, 240, 0.07)',
      LEVEL_TEXT: 'rgba(148, 163, 184, 0.68)',
      PILL_BG: '#1F2630',
      PILL_BORDER: '#444C56',
      PILL_TEXT: '#E6EDF3',
      BADGE_BG: '#161B22',
      CELL_STROKE: '#161B22',
      STRUCT_BORDER: '#6E7681',
      RING_FOCUS: '#58A6FF',

      // Typography
      TEXT_DARK: '#E6EDF3',
      TEXT_MUTED: '#9DA7B3',
      VAL_TEXT: '#FF8A80',
      TEXT_ON_SOLID: '#FFFFFF',
      TEXT_ON_BRIGHT: '#111111',
      HEAP_LEVEL_CELL_TEXT: '#FFFFFF',

      // Core data-structure node & container surfaces
      NODE_VAL_BG: '#235334',
      NODE_VAL_STROKE: '#4CAF50',
      NODE_PTR_BG: '#0D4F5C',
      NODE_PTR_BORDER: '#26C6DA',
      SECONDARY_FILL: '#006978',
      SECONDARY_TEXT: '#E0F7FA',
      HANDLE_BG: '#4A236E',
      HANDLE_ARROW: '#CE93D8',
      STRUCT_ELEM_PTR_BG: '#7E57C2',
      STRUCT_META_BG: '#9E8C1C',
      STRUCT_META_TEXT: '#FFFDE7',
      WARM_CELL_BG: '#3D3518',
      WARM_CELL_TEXT: '#FFE082',
      WARM_CELL_BORDER: '#FBC02D',
      DICT_VAL_BG: '#5C3D1E',
      DICT_VAL_TEXT: '#FFE0B2',
      CIRCLE_DIVIDER: 'rgba(230, 237, 243, 0.25)',

      // Semantic pointer, edge & algorithm states
      PTR_BLUE: '#58A6FF',
      GREEN: '#4ADE80',
      RED: '#FF5252',
      DANGLING: '#FFA726',
      POSITIVE_LABEL: '#66BB6A',
      NEW: '#43A047',
      VISIT: '#3B82F6',
      FOUND: '#00E676',
      FOUND_TEXT: '#0F1419',
      DELETE: '#EF5350',
      MISS_CELL_BG: '#991B1B',
      PIVOT: '#FF7043',
      CHILD: '#FFB300',
      CHILD_TEXT: '#1F2328',
      PATH_EDGE: '#FFB300',
      UNBALANCED_EDGE: '#CE93D8',
      PROCESSED: '#AB47BC',
      CHECK: '#7B1FA2',
      CHECK_STROKE: '#CE93D8',
      CHECK_TEXT: '#F3E5F5',
      HEAP_HEAPIFIED: '#F9A825',
      HEAP_HEAPIFIED_TEXT: '#1F2328',
      GRAPH_VISITED_BG: '#4A3A10',
      HEAP_LEVELS: ['#E65100', '#AD1457', '#1565C0', '#6A1B9A', '#00695C', '#827717', '#455A64'],
      EMPTY_FILL: '#332211',
      EMPTY_STROKE: '#FFA726',
      EMPTY_TEXT: '#FFB74D',
      INACTIVE_FILL: '#1F2630',
      INACTIVE_STROKE: '#444C56',
      INACTIVE_EDGE: '#2D333B',
      SLOT_TAG_BG: '#455A64',
      UPDATE_BG: '#F59E0B',
      FLY_BG: '#FFB300',
      DIST_BADGE_BG: '#2B223D',
      DIST_BADGE_BORDER: '#7E57C2',
      DIST_BADGE_TEXT: '#D1C4E9',
      QUEUE_WRAP: '#A78BFA',
      BADGE_DEPTH: '#38BDF8',
      RB_RED_BG: '#C62828',
      RB_BLACK_BG: '#1E242B',
      RB_BLACK_BORDER: '#6E7681'
    },
    highContrast: {
      IS_DARK: true,
      TRANSPARENT: 'rgba(0, 0, 0, 0)',

      // Canvas background, guides & overlays
      BG_DOT: 'rgba(255, 255, 255, 0.22)',
      LEVEL_LINE: 'rgba(255, 255, 255, 0.28)',
      LEVEL_TEXT: '#FFFFFF',
      PILL_BG: '#000000',
      PILL_BORDER: '#FFFFFF',
      PILL_TEXT: '#FFFFFF',
      BADGE_BG: '#000000',
      CELL_STROKE: '#FFFFFF',
      STRUCT_BORDER: '#FFFFFF',
      RING_FOCUS: '#FFFF00',

      // Typography
      TEXT_DARK: '#FFFFFF',
      TEXT_MUTED: '#E5E7EB',
      VAL_TEXT: '#FFFF00',
      TEXT_ON_SOLID: '#FFFFFF',
      TEXT_ON_BRIGHT: '#000000',
      HEAP_LEVEL_CELL_TEXT: '#000000',

      // Core data-structure node & container surfaces
      NODE_VAL_BG: '#003B18',
      NODE_VAL_STROKE: '#00FF66',
      NODE_PTR_BG: '#003344',
      NODE_PTR_BORDER: '#00E5FF',
      SECONDARY_FILL: '#004D59',
      SECONDARY_TEXT: '#FFFFFF',
      HANDLE_BG: '#3B0764',
      HANDLE_ARROW: '#FF80FF',
      STRUCT_ELEM_PTR_BG: '#581C87',
      STRUCT_META_BG: '#FFFF00',
      STRUCT_META_TEXT: '#000000',
      WARM_CELL_BG: '#4D3800',
      WARM_CELL_TEXT: '#FFFF00',
      WARM_CELL_BORDER: '#FFFF00',
      DICT_VAL_BG: '#5C2800',
      DICT_VAL_TEXT: '#FFFFFF',
      CIRCLE_DIVIDER: '#FFFFFF',

      // Semantic pointer, edge & algorithm states
      PTR_BLUE: '#00E5FF',
      GREEN: '#00FF66',
      RED: '#FF4444',
      DANGLING: '#FFAA00',
      POSITIVE_LABEL: '#00FF66',
      NEW: '#00FF66',
      VISIT: '#33B5FF',
      FOUND: '#00FF66',
      FOUND_TEXT: '#000000',
      DELETE: '#FF3333',
      MISS_CELL_BG: '#B30000',
      PIVOT: '#FF7700',
      CHILD: '#FFFF00',
      CHILD_TEXT: '#000000',
      PATH_EDGE: '#FFFF00',
      UNBALANCED_EDGE: '#FF66FF',
      PROCESSED: '#E040FB',
      CHECK: '#6A0080',
      CHECK_STROKE: '#FF80FF',
      CHECK_TEXT: '#FFFFFF',
      HEAP_HEAPIFIED: '#FFFF00',
      HEAP_HEAPIFIED_TEXT: '#000000',
      GRAPH_VISITED_BG: '#4D3800',
      HEAP_LEVELS: ['#FFD180', '#FF80AB', '#80D8FF', '#EA80FC', '#64FFDA', '#FFFF8D', '#FFFFFF'],
      EMPTY_FILL: '#1A1100',
      EMPTY_STROKE: '#FFFF00',
      EMPTY_TEXT: '#FFFF00',
      INACTIVE_FILL: '#111111',
      INACTIVE_STROKE: '#CCCCCC',
      INACTIVE_EDGE: '#666666',
      SLOT_TAG_BG: '#262626',
      UPDATE_BG: '#FFFF00',
      FLY_BG: '#FFFF00',
      DIST_BADGE_BG: '#1F0040',
      DIST_BADGE_BORDER: '#FF80FF',
      DIST_BADGE_TEXT: '#FFFFFF',
      QUEUE_WRAP: '#FF80FF',
      BADGE_DEPTH: '#00E5FF',
      RB_RED_BG: '#D50000',
      RB_BLACK_BG: '#000000',
      RB_BLACK_BORDER: '#FFFFFF'
    }
  };

  core.THEME_ORDER = Object.freeze(['light', 'dark', 'highContrast']);

  function buildUiVars(canvasTheme, mode) {
    const isDark = mode === 'dark';
    const isHC = mode === 'highContrast';
    const sharedButtons = {
      '--btn-emerald': '#047857',
      '--btn-emerald-hover': '#059669',
      '--btn-rose': '#be123c',
      '--btn-rose-hover': '#e11d48',
      '--btn-sky': '#0369a1',
      '--btn-sky-hover': '#0284c7',
      '--btn-purple': '#7e22ce',
      '--btn-purple-hover': '#9333ea',
      '--btn-violet': '#5b21b6',
      '--btn-violet-hover': '#6d28d9',
      '--btn-indigo': '#4338ca',
      '--btn-indigo-hover': '#4f46e5',
      '--btn-amber': '#b45309',
      '--btn-amber-hover': '#d97706',
      '--btn-slate': '#475569',
      '--btn-slate-hover': '#64748b',
      '--btn-dark': '#334155',
      '--btn-dark-hover': '#475569',
      '--btn-teal': '#0f766e',
      '--btn-teal-hover': '#0d9488',
      '--btn-cyan': '#00838f',
      '--btn-cyan-hover': '#0097a7',
      '--btn-orange': '#d84315',
      '--btn-orange-hover': '#e64a19'
    };

    const highContrastButtons = {
      '--btn-emerald': '#006E2E',
      '--btn-emerald-hover': '#008F3C',
      '--btn-rose': '#B8002E',
      '--btn-rose-hover': '#DC0037',
      '--btn-sky': '#005A9C',
      '--btn-sky-hover': '#0073C7',
      '--btn-purple': '#6B00B3',
      '--btn-purple-hover': '#8800E0',
      '--btn-violet': '#4B00A3',
      '--btn-violet-hover': '#6200D4',
      '--btn-indigo': '#2823A3',
      '--btn-indigo-hover': '#3630D4',
      '--btn-amber': '#8F5000',
      '--btn-amber-hover': '#B36500',
      '--btn-slate': '#333333',
      '--btn-slate-hover': '#4D4D4D',
      '--btn-dark': '#1A1A1A',
      '--btn-dark-hover': '#333333',
      '--btn-teal': '#00665E',
      '--btn-teal-hover': '#00857A',
      '--btn-cyan': '#00637A',
      '--btn-cyan-hover': '#007E9C',
      '--btn-orange': '#A83200',
      '--btn-orange-hover': '#CC3D00'
    };

    const swatchVars = {
      '--swatch-ptr-bg': canvasTheme.NODE_PTR_BG,
      '--swatch-ptr-border': canvasTheme.NODE_PTR_BORDER,
      '--swatch-ptr-ink': canvasTheme.PTR_BLUE,
      '--swatch-val-bg': canvasTheme.NODE_VAL_BG,
      '--swatch-val-stroke': canvasTheme.NODE_VAL_STROKE,
      '--swatch-val-text': canvasTheme.VAL_TEXT,
      '--swatch-badge-bg': canvasTheme.BADGE_BG,
      '--swatch-balanced': canvasTheme.POSITIVE_LABEL,
      '--swatch-depth': canvasTheme.BADGE_DEPTH,
      '--swatch-edge': canvasTheme.PTR_BLUE,
      '--swatch-hash-bg': canvasTheme.DIST_BADGE_BG,
      '--swatch-hash-border': canvasTheme.DIST_BADGE_BORDER,
      '--swatch-hash-text': canvasTheme.DIST_BADGE_TEXT,
      '--swatch-empty-stroke': canvasTheme.EMPTY_STROKE,
      '--swatch-empty-bg': canvasTheme.EMPTY_FILL,
      '--swatch-empty-text': canvasTheme.EMPTY_TEXT,
      '--swatch-elem-ptr-bg': canvasTheme.STRUCT_ELEM_PTR_BG,
      '--swatch-meta-bg': canvasTheme.STRUCT_META_BG,
      '--swatch-meta-text': canvasTheme.STRUCT_META_TEXT,
      '--swatch-dict-val-bg': canvasTheme.DICT_VAL_BG,
      '--swatch-dict-val-text': canvasTheme.DICT_VAL_TEXT,
      '--swatch-divider': canvasTheme.CIRCLE_DIVIDER
    };

    const chromeVars = isHC
      ? {
          '--bg-app': '#000000',
          '--bg-header': '#000000',
          '--bg-surface': '#000000',
          '--bg-surface-muted': '#0A0A0A',
          '--bg-surface-soft': '#1A1A1A',
          '--bg-surface-hover': '#2E2E2E',
          '--bg-overlay': '#000000',
          '--bg-backdrop': 'rgba(0, 0, 0, 0.88)',
          '--canvas-stage-bg': '#000000',
          '--text-primary': '#FFFFFF',
          '--text-secondary': '#FFFFFF',
          '--text-muted': '#F3F4F6',
          '--text-faint': '#D1D5DB',
          '--text-accent': '#FFFF00',
          '--text-modal-title': '#00FF66',
          '--text-modal-heading': '#00E5FF',
          '--text-code': '#FFFF00',
          '--text-on-solid': canvasTheme.TEXT_ON_SOLID,
          '--border-color': '#FFFFFF',
          '--border-strong': '#FFFFFF',
          '--border-subtle': '#999999',
          '--accent-primary': '#005A9C',
          '--accent-primary-hover': '#0073C7',
          '--focus-ring': '#FFFF00',
          '--input-error-border': '#FF3333',
          '--range-accent': '#FFFF00',
          '--step-accent': '#FFFF00',
          '--step-active-bg': '#332900',
          '--step-active-border': '#FFFF00',
          '--step-active-text': '#FFFF00'
        }
      : isDark
      ? {
          '--bg-app': '#0d1117',
          '--bg-header': '#0f172a',
          '--bg-surface': '#0f172a',
          '--bg-surface-muted': 'rgba(15, 23, 42, 0.78)',
          '--bg-surface-soft': '#1e293b',
          '--bg-surface-hover': '#334155',
          '--bg-overlay': 'rgba(15, 23, 42, 0.8)',
          '--bg-backdrop': 'rgba(2, 6, 23, 0.7)',
          '--canvas-stage-bg': '#0d1117',
          '--text-primary': '#f1f5f9',
          '--text-secondary': '#e2e8f0',
          '--text-muted': '#cbd5e1',
          '--text-faint': '#64748b',
          '--text-accent': '#7dd3fc',
          '--text-modal-title': '#34d399',
          '--text-modal-heading': '#38bdf8',
          '--text-code': '#fda4af',
          '--text-on-solid': canvasTheme.TEXT_ON_SOLID,
          '--border-color': '#1e293b',
          '--border-strong': '#334155',
          '--border-subtle': '#1e293b',
          '--accent-primary': '#0369a1',
          '--accent-primary-hover': '#0284c7',
          '--focus-ring': '#0284c7',
          '--input-error-border': '#e11d48',
          '--range-accent': '#0284c7',
          '--step-accent': '#d97706',
          '--step-active-bg': 'rgba(245, 158, 11, 0.16)',
          '--step-active-border': '#f59e0b',
          '--step-active-text': '#fcd34d'
        }
      : {
          '--bg-app': '#f8fafc',
          '--bg-header': '#f1f5f9',
          '--bg-surface': '#ffffff',
          '--bg-surface-muted': '#f8fafc',
          '--bg-surface-soft': '#f1f5f9',
          '--bg-surface-hover': '#e2e8f0',
          '--bg-overlay': 'rgba(255, 255, 255, 0.8)',
          '--bg-backdrop': 'rgba(2, 6, 23, 0.55)',
          '--canvas-stage-bg': '#ffffff',
          '--text-primary': '#0f172a',
          '--text-secondary': '#334155',
          '--text-muted': '#475569',
          '--text-faint': '#94a3b8',
          '--text-accent': '#075985',
          '--text-modal-title': '#047857',
          '--text-modal-heading': '#0369a1',
          '--text-code': '#be123c',
          '--text-on-solid': canvasTheme.TEXT_ON_SOLID,
          '--border-color': '#e2e8f0',
          '--border-strong': '#cbd5e1',
          '--border-subtle': '#f1f5f9',
          '--accent-primary': '#0369a1',
          '--accent-primary-hover': '#0284c7',
          '--focus-ring': '#0284c7',
          '--input-error-border': '#e11d48',
          '--range-accent': '#0284c7',
          '--step-accent': '#d97706',
          '--step-active-bg': 'rgba(245, 158, 11, 0.15)',
          '--step-active-border': '#f59e0b',
          '--step-active-text': '#92400e'
        };

    return {
      ...chromeVars,
      ...(isHC ? highContrastButtons : isDark ? {} : sharedButtons),
      ...swatchVars
    };
  }

  core.UI_THEMES = {
    light: buildUiVars(core.CORE_THEMES.light, 'light'),
    dark: buildUiVars(core.CORE_THEMES.dark, 'dark'),
    highContrast: buildUiVars(core.CORE_THEMES.highContrast, 'highContrast')
  };

  function injectThemeVariables(doc = typeof document !== 'undefined' ? document : null) {
    if (!doc || !doc.head) return;
    const formatBlock = (selector, vars) =>
      `${selector} {\n${Object.entries(vars)
        .map(([k, v]) => `  ${k}: ${v};`)
        .join('\n')}\n}`;
    const cssText = [
      formatBlock(':root', core.UI_THEMES.light),
      formatBlock('html.dark', core.UI_THEMES.dark),
      formatBlock('html.high-contrast', core.UI_THEMES.highContrast)
    ].join('\n\n');
    let styleEl = doc.getElementById('algostruct-theme-vars');
    if (!styleEl) {
      styleEl = doc.createElement('style');
      styleEl.id = 'algostruct-theme-vars';
      doc.head.appendChild(styleEl);
    }
    if (styleEl.textContent !== cssText) {
      styleEl.textContent = cssText;
    }
  }

  Object.freeze(core.CORE_THEMES.light.HEAP_LEVELS);
  Object.freeze(core.CORE_THEMES.dark.HEAP_LEVELS);
  Object.freeze(core.CORE_THEMES.highContrast.HEAP_LEVELS);
  Object.freeze(core.CORE_THEMES.light);
  Object.freeze(core.CORE_THEMES.dark);
  Object.freeze(core.CORE_THEMES.highContrast);
  Object.freeze(core.CORE_THEMES);

  core.getThemeByName = function getThemeByName(mode = 'light') {
    if (mode === 'highContrast' || mode === 'high-contrast') {
      return core.CORE_THEMES.highContrast;
    }
    if (mode === 'dark') return core.CORE_THEMES.dark;
    return core.CORE_THEMES.light;
  };

  core.getTheme = function getTheme(modeOrIsDark = false) {
    if (typeof modeOrIsDark === 'string') return core.getThemeByName(modeOrIsDark);
    return modeOrIsDark ? core.CORE_THEMES.dark : core.CORE_THEMES.light;
  };

  injectThemeVariables();
})(globalThis);
