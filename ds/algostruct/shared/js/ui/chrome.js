(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) continue;
      if (k === 'className') node.className = v;
      else if (k === 'textContent') node.textContent = v;
      else if (k === 'disabled' || k === 'checked' || k === 'hidden') node[k] = Boolean(v);
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        node.setAttribute(k, String(v));
      }
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === null || child === undefined || child === false) continue;
      if (typeof child === 'string' || typeof child === 'number') {
        node.appendChild(document.createTextNode(String(child)));
      } else {
        node.appendChild(child);
      }
    }
    return node;
  }

  ui.el = el;

  ui.createBtn = function createBtn({ label, color = 'slate', title, onClick }) {
    return el(
      'button',
      {
        type: 'button',
        className: `btn btn-${color}`,
        title,
        onClick
      },
      label
    );
  };

  ui.createDivider = function createDivider() {
    return el('span', { 'aria-hidden': 'true', className: 'toolbar-divider' });
  };

  ui.createInstantToggle = function createInstantToggle({ checked = false, onChange }) {
    const checkbox = el('input', {
      type: 'checkbox',
      checked
    });
    checkbox.addEventListener('change', () => onChange(checkbox.checked));
    const label = el(
      'label',
      {
        className: 'toggle-chip',
        title: 'Run operations instantly without step animation'
      },
      [checkbox, el('span', { textContent: 'Instant' })]
    );
    return { wrapper: label, checkbox };
  };

  ui.createLabeledInput = function createLabeledInput({
    id,
    label,
    placeholder = '',
    title = '',
    maxLength,
    className = '',
    srOnlyLabel = false,
    onEnter
  }) {
    const input = el('input', {
      id,
      type: 'text',
      placeholder,
      title,
      maxLength,
      className: `text-input ${className}`.trim()
    });
    if (onEnter) {
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') onEnter(input.value);
      });
    }
    if (srOnlyLabel) {
      const srLabel = el('label', { className: 'sr-only', for: id, textContent: label });
      return { wrapper: el('span', { className: 'input-group' }, [srLabel, input]), input };
    }
    const labelEl = el(
      'label',
      { className: 'input-group', for: id },
      [el('span', { textContent: label }), input]
    );
    return { wrapper: labelEl, input };
  };

  ui.createSelect = function createSelect({
    id,
    label,
    title = '',
    options = [],
    value,
    className = '',
    onChange
  }) {
    const select = el(
      'select',
      {
        id,
        title,
        className: `select-input ${className}`.trim()
      },
      options.map(opt =>
        el('option', {
          value: opt.value,
          textContent: opt.label
        })
      )
    );
    if (value !== undefined) select.value = String(value);
    if (onChange) {
      select.addEventListener('change', () => onChange(select.value));
    }
    const labelEl = el(
      'label',
      { className: 'input-group', for: id, title },
      [el('span', { textContent: label }), select]
    );
    return { wrapper: labelEl, select };
  };

  ui.flashInputError = function flashInputError(inputEl, duration = 650) {
    if (!inputEl) return;
    inputEl.classList.remove('animate-shake-error', 'input-error');
    void inputEl.offsetWidth;
    inputEl.classList.add('animate-shake-error', 'input-error');
    clearTimeout(inputEl._errTimer);
    inputEl._errTimer = setTimeout(() => {
      inputEl.classList.remove('animate-shake-error', 'input-error');
    }, duration);
  };

  function resolveLegendColor(item, activeTheme, keyProp, directProp) {
    if (item[keyProp] && activeTheme && activeTheme[item[keyProp]]) {
      return activeTheme[item[keyProp]];
    }
    return item[directProp];
  }

  function createLegendSwatch(item, activeTheme) {
    const color = resolveLegendColor(item, activeTheme, 'colorKey', 'color');
    const borderColor = resolveLegendColor(item, activeTheme, 'borderColorKey', 'borderColor');
    switch (item.swatchKind) {
      case 'bstCircle':
        return el('span', { className: 'swatch-avl-circle' }, [
          'V',
          el('span', { className: 'swatch-avl-badge depth', textContent: 'D' }),
          el('span', { className: 'swatch-avl-badge ht', textContent: 'H' })
        ]);
      case 'avlCircle':
        return el('span', { className: 'swatch-avl-circle' }, [
          'V',
          el('span', { className: 'swatch-avl-badge bf', textContent: '0' }),
          el('span', { className: 'swatch-avl-badge ht', textContent: 'H' })
        ]);
      case 'heapCircle':
        return el('span', { className: 'swatch-avl-circle' }, [
          'V',
          el('span', { className: 'swatch-avl-badge ht', textContent: 'i' })
        ]);
      case 'maxiphobicCircle':
        return el('span', { className: 'swatch-avl-circle' }, [
          'V',
          el('span', { className: 'swatch-avl-badge ht', textContent: 'w' })
        ]);
      case 'bstStruct':
        return el('span', { className: 'swatch-avl-struct' }, [
          el('span', { className: 'swatch-avl-struct-val', textContent: 'V' }),
          el('span', { className: 'swatch-avl-struct-arrow', textContent: '←' }),
          el('span', { className: 'swatch-avl-struct-cells' }, [
            el('span', { className: 'swatch-avl-struct-c is-elem' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ])
          ])
        ]);
      case 'avlStruct':
      case 'maxiphobicStruct':
        return el('span', { className: 'swatch-avl-struct' }, [
          el('span', { className: 'swatch-avl-struct-val', textContent: 'V' }),
          el('span', { className: 'swatch-avl-struct-arrow', textContent: '←' }),
          el('span', { className: 'swatch-avl-struct-cells' }, [
            el('span', { className: 'swatch-avl-struct-c is-elem' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', {
              className: 'swatch-avl-struct-c is-meta',
              textContent: item.swatchKind === 'maxiphobicStruct' ? 'W' : 'H'
            }),
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ])
          ])
        ]);
      case 'hashBadge':
        return el('span', { className: 'swatch-hash-badge', textContent: 'h:3 +2' });
      case 'emptySlot':
        return el('span', { className: 'swatch-empty-sample' }, [
          el('span', { className: 'swatch-empty-stem' }),
          el('span', { className: 'swatch-empty-bar' }),
          el('span', { className: 'swatch-empty-pill', textContent: '∅' })
        ]);
      case 'dashedLine': {
        const dLine = el('span', { className: 'swatch-dashed-line' });
        if (color) dLine.style.borderTopColor = color;
        return dLine;
      }
      case 'colorBox': {
        const box = el('span', { className: 'swatch-box' });
        if (color) box.style.backgroundColor = color;
        if (borderColor) box.style.borderColor = borderColor;
        return box;
      }
      case 'ptrBox':
        return el('span', { className: 'swatch-ptr' });
      case 'ptrNull':
        return el('span', { className: 'swatch-ptr' }, [el('span', { className: 'swatch-ptr-dot' })]);
      case 'ptrArrow':
        return el('span', { className: 'swatch-ptr', textContent: '→' });
      case 'dot': {
        const dot = el('span', { className: 'swatch-dot' });
        if (color) dot.style.backgroundColor = color;
        if (borderColor) dot.style.border = `1px solid ${borderColor}`;
        return dot;
      }
      case 'line': {
        const line = el('span', { className: `swatch-line${item.thick ? ' thick' : ''}` });
        if (color) line.style.backgroundColor = color;
        return line;
      }
      case 'symbol': {
        const sym = el('span', { className: 'swatch-symbol', textContent: item.symbol || '' });
        if (color) sym.style.color = color;
        return sym;
      }
      default:
        return el('span', { className: 'swatch-dot' });
    }
  }

  function renderHelpSections(container, sections) {
    container.innerHTML = '';
    for (const sec of sections || []) {
      const secEl = el('section', { className: 'modal-section' }, [
        el('h3', { textContent: sec.title })
      ]);
      if (sec.paragraphs) {
        for (const p of sec.paragraphs) {
          secEl.appendChild(el('p', { textContent: p }));
        }
      }
      if (sec.bullets) {
        const ul = el('ul');
        for (const b of sec.bullets) {
          const li = el('li');
          if (b.lead) li.appendChild(el('strong', { textContent: `${b.lead} ` }));
          li.appendChild(el('span', { textContent: b.text || '' }));
          if (b.complexity) {
            li.appendChild(el('code', { className: 'modal-code', textContent: b.complexity }));
          }
          ul.appendChild(li);
        }
        secEl.appendChild(ul);
      }
      container.appendChild(secEl);
    }

    const navSec = el('section', { className: 'modal-section' }, [
      el('h3', { textContent: 'Navigation & Keyboard Shortcuts' }),
      el('ul', {}, [
        el('li', {}, [
          el('strong', { textContent: 'Canvas: ' }),
          'Drag to pan, scroll wheel or pinch to zoom, click any node to copy into input.'
        ]),
        el('li', {}, [
          el('strong', { textContent: 'Playback: ' }),
          el('kbd', { className: 'modal-kbd', textContent: 'Space' }),
          ' Pause/Resume/Next, ',
          el('kbd', { className: 'modal-kbd', textContent: '←' }),
          '/',
          el('kbd', { className: 'modal-kbd', textContent: '→' }),
          ' Step Back/Forward, ',
          el('kbd', { className: 'modal-kbd', textContent: 'Ctrl+Z' }),
          ' Undo.'
        ])
      ])
    ]);
    container.appendChild(navSec);
  }

  ui.mountWorkspace = function mountWorkspace(rootEl, appPlugin) {
    const descriptor = appPlugin.descriptor;
    const catalog = AlgoStruct.CATALOG || [];

    let drawerOpen = false;
    let helpOpen = false;
    let legendCollapsed = root.innerWidth < 640;

    // Header
    const drawerIconHost = el('span', { style: 'display:inline-flex;align-items:center' });
    const drawerBtn = el(
      'button',
      {
        type: 'button',
        className: 'icon-btn',
        title: `Toggle ${descriptor.drawerTitle} & Operation Log`,
        'aria-expanded': 'false'
      },
      [
        drawerIconHost,
        el('span', { className: 'hide-sm', textContent: `${descriptor.drawerTitle} & Log` }),
        el('span', { className: 'show-sm-only', textContent: 'Log' })
      ]
    );

    const themeIconHost = el('span', { style: 'display:inline-flex;align-items:center' });
    const themeLabel = el('span', { className: 'hide-md', textContent: 'Dark' });
    const themeBtn = el('button', { type: 'button', className: 'icon-btn' }, [themeIconHost, themeLabel]);

    const helpBtn = el(
      'button',
      {
        type: 'button',
        className: 'icon-btn icon-btn-circle',
        'aria-label': `Help for ${descriptor.shortLabel}`,
        title: 'Algorithm info & shortcuts'
      },
      [ui.createIcon('help', 'icon-svg-lg')]
    );

    const nav = el(
      'nav',
      { 'aria-label': 'Data Structure Modules', className: 'app-nav' },
      catalog.map(item =>
        el('a', {
          className: 'nav-pill',
          href: item.href,
          title: item.fullTitle || item.shortLabel,
          'aria-current': item.id === descriptor.id ? 'page' : null,
          textContent: item.shortLabel
        })
      )
    );

    const currentPage = location.pathname.split('/').pop();

    const currentItem = catalog.find(
      item => item.href === currentPage
    );

    const header = el('header', { className: 'app-header' }, [
      el('a', { className: 'brand-link', href: 'index.html', title: 'AlgoStruct Studio Home', textContent: 'AlgoStruct Studio' }),
      el('span', {
        className: 'current-app',
        textContent: currentItem?.shortLabel || ''
      }),
      nav,
      el('div', { className: 'header-actions' }, [drawerBtn, themeBtn, helpBtn])
    ]);

    // Controls panel (domain toolbar + playback bar)
    const toolbarMount = el('div');

    const speedInput = el('input', {
      type: 'range',
      min: 0.25,
      max: 3,
      step: 0.25,
      value: 1,
      title: 'Adjust animation playback speed',
      'aria-label': 'Animation speed multiplier',
      className: 'speed-range'
    });
    const speedReadout = el('span', { className: 'speed-readout', textContent: '1.0x' });

    const stepBackBtn = el('button', {
      type: 'button',
      className: 'btn btn-dark',
      title: 'Step Backward (Left Arrow)',
      'aria-label': 'Step Backward',
      textContent: '|<'
    });
    const pauseBtn = el('button', {
      type: 'button',
      className: 'btn btn-slate btn-pause',
      title: 'Pause / Resume / Next (Space)',
      textContent: 'Pause'
    });
    const stepFwdBtn = el('button', {
      type: 'button',
      className: 'btn btn-dark',
      title: 'Step Forward (Right Arrow)',
      'aria-label': 'Step Forward',
      textContent: '>|'
    });
    const skipBtn = el('button', {
      type: 'button',
      className: 'btn btn-dark',
      title: 'Skip animation to end',
      'aria-label': 'Skip to end',
      textContent: '>>|'
    });

    const stepModeCheckbox = el('input', { type: 'checkbox', checked: false });
    const stepModeLabel = el(
      'label',
      { className: 'toggle-chip', title: 'Pause at every logical algorithm step' },
      [stepModeCheckbox, el('span', { textContent: 'Step-by-step' })]
    );

    const autoFitCheckbox = el('input', { type: 'checkbox', checked: true });
    const autoFitLabel = el(
      'label',
      { className: 'toggle-chip', title: 'Automatically zoom & center structure on operations' },
      [autoFitCheckbox, el('span', { textContent: 'Auto-Fit' })]
    );

    const viewOptionCheckboxes = [];
    const viewOptionNodes = (appPlugin.viewOptionDefs || []).map(def => {
      const cb = el('input', { type: 'checkbox' });
      viewOptionCheckboxes.push({ def, cb });
      return el('label', { className: 'toggle-chip', title: def.title }, [cb, el('span', { textContent: def.label })]);
    });

    const playbackRow = el('div', { className: 'playback-row' }, [
      el('label', { className: 'speed-control' }, [el('span', { textContent: 'Speed:' }), speedInput, speedReadout]),
      el('div', { className: 'playback-buttons' }, [stepBackBtn, pauseBtn, stepFwdBtn, skipBtn]),
      stepModeLabel,
      ...viewOptionNodes,
      autoFitLabel
    ]);

    const controlsPanel = el(
      'section',
      { 'aria-label': 'Algorithm Operations and Playback', className: 'controls-panel' },
      [toolbarMount, el('div', { className: 'playback-wrapper' }, [playbackRow])]
    );

    // Status bar
    const statusTextEl = el('div', {
      'aria-live': 'polite',
      'data-testid': 'status-message',
      className: 'status-text',
      textContent: descriptor.defaultStatus
    });
    const stepCounterEl = el('span', { 'data-testid': 'step-counter', textContent: 'Step 0 / 0' });
    const domainMetaEl = el('span', { 'data-testid': 'domain-meta', textContent: '' });

    const statusBar = el('div', { className: 'status-bar' }, [
      statusTextEl,
      el('div', { className: 'status-meta' }, [
        stepCounterEl,
        el('span', { 'aria-hidden': 'true', className: 'meta-sep', textContent: '|' }),
        domainMetaEl
      ])
    ]);

    // Canvas & overlays
    const canvas = el('canvas', {
      'data-testid': 'visualizer-canvas',
      className: 'visualizer-canvas'
    });

    const legendToggleBtn = el('button', {
      type: 'button',
      className: 'legend-toggle-btn',
      title: legendCollapsed ? 'Expand legend' : 'Collapse legend',
      'aria-expanded': String(!legendCollapsed),
      'aria-label': legendCollapsed ? 'Expand legend' : 'Collapse legend',
      textContent: legendCollapsed ? '+' : '−'
    });
    const legendHeader = el('div', { className: `legend-header${legendCollapsed ? ' is-collapsed' : ''}` }, [
      el('span', { textContent: 'Legend' }),
      legendToggleBtn
    ]);
    const legendList = el('div', { className: 'legend-list', hidden: legendCollapsed });
    const legendPanel = el('aside', { 'aria-label': 'Visualization Legend', className: 'legend-panel' }, [
      legendHeader,
      legendList
    ]);

    const zoomOutBtn = el(
      'button',
      { type: 'button', className: 'zoom-btn', title: 'Zoom out', 'aria-label': 'Zoom out' },
      [ui.createIcon('zoomOut', 'icon-svg')]
    );
    const fitViewBtn = el(
      'button',
      { type: 'button', className: 'zoom-btn', title: 'Fit structure in viewport', 'aria-label': 'Fit view' },
      [ui.createIcon('maximize', 'icon-svg'), el('span', { textContent: 'Fit' })]
    );
    const zoomInBtn = el(
      'button',
      { type: 'button', className: 'zoom-btn', title: 'Zoom in', 'aria-label': 'Zoom in' },
      [ui.createIcon('zoomIn', 'icon-svg')]
    );
    const zoomControls = el('div', { className: 'zoom-controls' }, [zoomOutBtn, fitViewBtn, zoomInBtn]);

    const canvasStage = el('main', { className: 'canvas-stage' }, [canvas, legendPanel, zoomControls]);

    // Inspector Drawer
    const inspectorRowsEl = el('div', { className: 'inspector-rows' });
    const clearLogBtn = el('button', {
      type: 'button',
      className: 'clear-log-btn',
      title: 'Clear operation log',
      textContent: 'Clear Log'
    });
    const logListEl = el('ol', { className: 'log-list' });
    const inspectorDrawer = el(
      'section',
      { 'aria-label': 'Structure Inspector and Operation Log', className: 'inspector-drawer', hidden: true },
      [
        el('div', { className: 'inspector-col' }, [
          el('div', { className: 'inspector-title', textContent: descriptor.drawerTitle }),
          inspectorRowsEl
        ]),
        el('div', { className: 'inspector-col' }, [
          el('div', { className: 'inspector-title' }, [el('span', { textContent: 'Operation Log' }), clearLogBtn]),
          logListEl
        ])
      ]
    );

    // Help Modal
    const modalCloseBtn = el('button', {
      type: 'button',
      className: 'modal-close',
      title: 'Close help dialog',
      'aria-label': 'Close help dialog',
      textContent: '×'
    });
    const modalBody = el('div', { className: 'modal-body' });
    renderHelpSections(modalBody, descriptor.helpSections);
    const modalBackdrop = el(
      'div',
      {
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'help-modal-title',
        className: 'modal-backdrop',
        hidden: true
      },
      [
        el('div', { className: 'modal-card' }, [
          el('div', { className: 'modal-head' }, [
            el('h2', { id: 'help-modal-title', className: 'modal-title', textContent: descriptor.helpTitle }),
            modalCloseBtn
          ]),
          modalBody
        ])
      ]
    );

    const shell = el('div', { className: 'app-shell' }, [
      header,
      controlsPanel,
      statusBar,
      canvasStage,
      el('footer', {
        className: 'author-footer',
        textContent: 'Pepe Gallardo. Dpto. Lenguajes y Ciencias de la Computación. Universidad de Málaga'
      }),
      inspectorDrawer,
      modalBackdrop
    ]);

    rootEl.innerHTML = '';
    rootEl.appendChild(shell);

    // Session initialization
    const seed = appPlugin.buildInitial();
    let toolbarApi = null;

    const session = ui.createSession(canvas, {
      initialState: seed.state,
      initialViewOpts: { ...(appPlugin.initialViewOpts || {}) },
      themes: appPlugin.themes,
      layoutEngine: appPlugin.layoutEngine,
      sceneCompiler: appPlugin.sceneCompiler,
      initialSnapshots: seed.snapshots,
      initialStatus: descriptor.defaultStatus,
      onAnimationFinished: () => toolbarApi?.clearInputs?.(),
      onRecordClick: (payload, engineHandle) =>
        appPlugin.onRecordClick?.(payload, engineHandle, toolbarApi),
      onRecordRightClick: (payload, engineHandle) =>
        appPlugin.onRecordRightClick?.(payload, engineHandle, toolbarApi)
    });

    toolbarApi = appPlugin.createToolbar({
      engine: session.engineHandle,
      getState: () => session.getSnapshot().domainState
    });
    if (toolbarApi?.element) {
      toolbarMount.appendChild(toolbarApi.element);
    }

    let lastLegendKey = '';
    let lastInspectorKey = '';
    let lastLogKey = '';

    function renderAll() {
      const snap = session.getSnapshot();
      const pb = snap.playback;

      // Theme & Drawer chrome
      drawerBtn.classList.toggle('is-active', drawerOpen);
      drawerBtn.setAttribute('aria-expanded', String(drawerOpen));
      drawerIconHost.innerHTML = '';
      drawerIconHost.appendChild(ui.createIcon(drawerOpen ? 'panelClose' : 'panelOpen', 'icon-svg'));
      inspectorDrawer.hidden = !drawerOpen;

      themeBtn.setAttribute('aria-label', snap.isDark ? 'Switch to light theme' : 'Switch to dark theme');
      themeBtn.title = snap.isDark ? 'Switch to light theme' : 'Switch to dark theme';
      themeIconHost.innerHTML = '';
      themeIconHost.appendChild(ui.createIcon(snap.isDark ? 'sun' : 'moon', 'icon-svg'));
      themeLabel.textContent = snap.isDark ? 'Light' : 'Dark';

      // Playback bar
      speedInput.value = String(snap.speed);
      speedReadout.textContent = `${snap.speed.toFixed(2).replace(/\.00$/, '.0')}x`;

      const hasSteps = pb.total > 1;
      const atEnd = pb.index >= pb.total - 1 && pb.state === 'IDLE';
      pauseBtn.disabled = !hasSteps || atEnd;
      stepBackBtn.disabled = !hasSteps || (pb.index === 0 && pb.state === 'IDLE');
      stepFwdBtn.disabled = !hasSteps || atEnd;
      skipBtn.disabled = !hasSteps || atEnd;
      pauseBtn.textContent = pb.state === 'STEP_WAIT' ? 'Next' : pb.isPaused ? 'Resume' : 'Pause';
      pauseBtn.title =
        pb.state === 'STEP_WAIT'
          ? 'Advance to next step (Space)'
          : pb.isPaused
            ? 'Resume animation (Space)'
            : 'Pause animation (Space)';
      pauseBtn.className = `btn btn-pause ${pb.state === 'STEP_WAIT' ? 'btn-teal' : 'btn-slate'}`;

      stepModeCheckbox.checked = snap.stepMode;
      stepModeLabel.classList.toggle('step-active', snap.stepMode);
      autoFitCheckbox.checked = snap.autoFit;

      for (const { def, cb } of viewOptionCheckboxes) {
        cb.checked = Boolean(snap.viewOpts[def.key]);
      }

      // Status bar & Stats
      statusTextEl.textContent = snap.statusText;
      stepCounterEl.textContent = pb.total > 0 ? `Step ${pb.index + 1} / ${pb.total}` : 'Step 0 / 0';
      const stats = appPlugin.getStats(snap.domainState);
      domainMetaEl.textContent = stats.metaText;

      // Legend items
      const activeThemes = appPlugin.themes || AlgoStruct.core.CORE_THEMES;
      const activeTheme = snap.isDark ? activeThemes.dark : activeThemes.light;
      const legendItems = descriptor.getLegendItems(snap.viewOpts, activeTheme);
      const legendKey = `${snap.isDark ? 'D' : 'L'}|${legendItems.map(i => `${i.id}:${i.swatchKind}:${i.colorKey || i.color || ''}:${i.borderColorKey || i.borderColor || ''}`).join('|')}`;
      if (legendKey !== lastLegendKey) {
        lastLegendKey = legendKey;
        legendList.innerHTML = '';
        for (const item of legendItems) {
          legendList.appendChild(
            el('div', { className: 'legend-row' }, [
              createLegendSwatch(item, activeTheme),
              el('span', { className: 'legend-label', textContent: item.label })
            ])
          );
        }
      }

      // Inspector rows
      const inspKey = stats.rows.map(r => `${r.label}=${r.value}`).join('\n');
      if (inspKey !== lastInspectorKey) {
        lastInspectorKey = inspKey;
        inspectorRowsEl.innerHTML = '';
        for (const row of stats.rows) {
          inspectorRowsEl.appendChild(
            el('div', { className: 'inspector-row' }, [
              el('strong', { textContent: `${row.label}:` }),
              ' ',
              el('span', { textContent: row.value })
            ])
          );
        }
      }

      // Logs
      const logKey = snap.logs.join('\n');
      if (logKey !== lastLogKey) {
        lastLogKey = logKey;
        logListEl.innerHTML = '';
        if (snap.logs.length === 0) {
          logListEl.appendChild(el('li', { className: 'log-empty', textContent: 'No operations recorded yet.' }));
        } else {
          for (const entry of snap.logs) {
            logListEl.appendChild(el('li', { textContent: entry }));
          }
        }
      }

      // Toolbar dynamic buttons (disabled/sorted/undo states without rebuilding inputs)
      toolbarApi?.update?.({
        isBusy: pb.isBusy,
        canUndo: snap.canUndo,
        domainState: snap.domainState
      });
    }

    const unsubscribe = session.subscribe(renderAll);
    renderAll();

    // UI event handlers
    drawerBtn.addEventListener('click', () => {
      drawerOpen = !drawerOpen;
      renderAll();
    });
    themeBtn.addEventListener('click', () => session.toggleDark());
    helpBtn.addEventListener('click', () => {
      helpOpen = true;
      modalBackdrop.hidden = false;
    });
    const closeHelp = () => {
      helpOpen = false;
      modalBackdrop.hidden = true;
    };
    modalCloseBtn.addEventListener('click', closeHelp);
    modalBackdrop.addEventListener('click', e => {
      if (e.target === modalBackdrop) closeHelp();
    });

    speedInput.addEventListener('input', () => session.setSpeed(parseFloat(speedInput.value)));
    stepBackBtn.addEventListener('click', () => session.stepBackward());
    pauseBtn.addEventListener('click', () => session.togglePause());
    stepFwdBtn.addEventListener('click', () => session.stepForward());
    skipBtn.addEventListener('click', () => session.skipToEnd());
    stepModeCheckbox.addEventListener('change', () => session.setStepMode(stepModeCheckbox.checked));
    autoFitCheckbox.addEventListener('change', () => session.setAutoFit(autoFitCheckbox.checked));
    for (const { def, cb } of viewOptionCheckboxes) {
      cb.addEventListener('change', () => {
        session.updateViewOption({ [def.key]: cb.checked }, Boolean(def.relayout));
      });
    }

    const syncLegendCollapsed = () => {
      legendToggleBtn.setAttribute('aria-expanded', String(!legendCollapsed));
      legendToggleBtn.setAttribute('aria-label', legendCollapsed ? 'Expand legend' : 'Collapse legend');
      legendToggleBtn.title = legendCollapsed ? 'Expand legend' : 'Collapse legend';
      legendToggleBtn.textContent = legendCollapsed ? '+' : '−';
      legendHeader.classList.toggle('is-collapsed', legendCollapsed);
      legendList.hidden = legendCollapsed;
    };
    legendToggleBtn.addEventListener('click', () => {
      legendCollapsed = !legendCollapsed;
      syncLegendCollapsed();
    });

    const mq = root.matchMedia ? root.matchMedia('(max-width: 639px)') : null;
    const onMqChange = e => {
      legendCollapsed = e.matches;
      syncLegendCollapsed();
    };
    mq?.addEventListener?.('change', onMqChange);

    zoomOutBtn.addEventListener('click', () => session.zoomBy(1 / 1.18));
    fitViewBtn.addEventListener('click', () => session.fitView());
    zoomInBtn.addEventListener('click', () => session.zoomBy(1.18));
    clearLogBtn.addEventListener('click', () => session.clearLogs());

    const onKeyDown = e => {
      if (helpOpen) {
        if (e.key === 'Escape') closeHelp();
        return;
      }

      const tag = e.target?.tagName || '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        appPlugin.onUndo?.(session.engineHandle, session.getSnapshot().domainState);
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        session.togglePause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        session.stepForward();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        session.stepBackward();
      }
    };
    root.addEventListener('keydown', onKeyDown);

    return {
      session,
      destroy() {
        unsubscribe();
        root.removeEventListener('keydown', onKeyDown);
        mq?.removeEventListener?.('change', onMqChange);
        session.destroy();
      }
    };
  };
})(globalThis);
