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
  ui.AUTHOR_TEXT =
    'Pepe Gallardo. Dpto. Lenguajes y Ciencias de la Computación. Universidad de Málaga';
  ui.createAuthorFooter = () =>
    el('footer', { className: 'author-footer', textContent: ui.AUTHOR_TEXT });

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

  ui.createUndoButton = function createUndoButton({
    appId,
    plugin,
    engine,
    getState,
    onUndo,
    toolbarApi,
    title = 'Undo last modification (Ctrl+Z)'
  } = {}) {
    return ui.createBtn({
      label: 'Undo',
      color: 'violet',
      title,
      onClick: () => {
        if (typeof engine?.undo === 'function') {
          engine.undo();
          return;
        }
        const targetPlugin = plugin || (appId ? AlgoStruct.getApp?.(appId) : null);
        const state = typeof getState === 'function' ? getState() : undefined;
        const resolvedToolbar = typeof toolbarApi === 'function' ? toolbarApi() : toolbarApi;
        if (typeof onUndo === 'function') {
          onUndo(engine, state, resolvedToolbar);
        } else if (targetPlugin && typeof AlgoStruct.executeAppUndo === 'function') {
          AlgoStruct.executeAppUndo(targetPlugin, engine, state, resolvedToolbar);
        }
      }
    });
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

  /**
   * Canonical toolbar entry presets ensuring identical sizes, labels, placeholders,
   * input modes, and hint conventions for shared concepts across all apps.
   */
  ui.ENTRY_PRESETS = Object.freeze({
    intValue: Object.freeze({
      label: 'Value',
      placeholder: 'e.g. 25',
      title: 'Integer value (-9999..99999).',
      className: 'w-entry-sm',
      inputMode: 'numeric',
      srOnlyLabel: false
    }),
    intList: Object.freeze({
      label: 'Value',
      placeholder: '25 or 10, 20, 30',
      title: 'Integer or comma-separated integers (-9999..99999). Enter = Insert.',
      className: 'w-entry-lg',
      inputMode: 'numeric',
      srOnlyLabel: false
    }),
    otherSet: Object.freeze({
      label: 'Other set',
      placeholder: '2, 5, 9',
      title: 'Comma-separated integers for Union / Intersection / Difference. Enter = Union.',
      className: 'w-entry-md',
      inputMode: 'numeric',
      srOnlyLabel: false
    }),
    index: Object.freeze({
      label: 'Index',
      placeholder: '0..n',
      title: '0-based index. Enter = Insert or Get.',
      className: 'w-entry-xs',
      inputMode: 'numeric',
      srOnlyLabel: false
    }),
    capacity: Object.freeze({
      label: 'Cap',
      placeholder: '6',
      title: 'Initial array capacity (1..64).',
      className: 'w-entry-xs',
      inputMode: 'numeric',
      srOnlyLabel: false
    }),
    hashKey: Object.freeze({
      label: 'Key',
      placeholder: 'e.g. 42, cat',
      title: 'Integer or short string key (max 14 chars). Enter = Insert.',
      className: 'w-entry-lg',
      maxLength: 14,
      srOnlyLabel: false
    }),
    hashKeyList: Object.freeze({
      label: 'Key',
      placeholder: 'A, 42, cat',
      title: 'Key or comma-separated keys (max 6 chars each). Enter = Insert.',
      className: 'w-entry-lg',
      srOnlyLabel: false
    }),
    dictKeyList: Object.freeze({
      label: 'Key',
      placeholder: '25 or 10:a, 20:b',
      title: 'Integer key or comma-separated key:value pairs (-9999..99999). Enter = Insert.',
      className: 'w-entry-lg',
      srOnlyLabel: false
    }),
    shortText: Object.freeze({
      className: 'w-entry-md',
      srOnlyLabel: false
    }),
    compactInt: Object.freeze({
      className: 'w-entry-xs',
      inputMode: 'numeric',
      srOnlyLabel: false
    }),
    selectCap: Object.freeze({
      label: 'Cap',
      title: 'Initial table capacity (clears table).',
      className: 'w-select-sm'
    }),
    selectMaxLoad: Object.freeze({
      label: 'Max α',
      title: 'Max load factor threshold before automatic rehash.',
      className: 'w-select-sm'
    }),
    selectDelMode: Object.freeze({
      label: 'Del',
      title: 'Cluster repair strategy when deleting a key.',
      className: 'w-select-md'
    }),
    selectPreset: Object.freeze({
      label: 'Preset',
      title: 'Load a preset configuration.',
      className: 'w-select-md'
    })
  });

  function resolveEntrySpec(spec = {}) {
    const base = spec.preset && ui.ENTRY_PRESETS[spec.preset] ? ui.ENTRY_PRESETS[spec.preset] : null;
    return base ? { ...base, ...spec } : spec;
  }

  ui.createLabeledInput = function createLabeledInput(rawSpec) {
    const {
      id,
      label,
      placeholder = '',
      title = '',
      maxLength,
      inputMode,
      className = '',
      srOnlyLabel = false,
      onEnter
    } = resolveEntrySpec(rawSpec);
    const input = el('input', {
      id,
      type: 'text',
      placeholder,
      title,
      maxLength,
      className: `text-input ${className}`.trim()
    });
    if (inputMode) {
      input.inputMode = inputMode;
      input.setAttribute?.('inputmode', inputMode);
    }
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

  ui.createSelect = function createSelect(rawSpec) {
    const {
      id,
      label,
      title = '',
      options = [],
      value,
      className = '',
      onChange
    } = resolveEntrySpec(rawSpec);
    const select = ui.el(
      'select',
      {
        id,
        title,
        className: `select-input ${className}`.trim()
      },
      options.map(opt =>
        ui.el('option', {
          value: opt.value,
          textContent: opt.label
        })
      )
    );
    if (value !== undefined) select.value = String(value);
    if (onChange) {
      select.addEventListener?.('change', () => onChange(select.value));
    }
    const labelEl = ui.el(
      'label',
      { className: 'input-group', for: id, title },
      [ui.el('span', { textContent: label }), select]
    );
    return { wrapper: labelEl, select };
  };

  ui.createPresetControl = function createPresetControl({
    presets = [],
    id,
    label = 'Preset',
    title = 'Load a preset configuration.',
    className = 'w-select-md',
    value,
    initialValue: initialValueOpt,
    getState,
    getSignature,
    onSelect
  } = {}) {
    const initialValue =
      value !== undefined
        ? String(value)
        : initialValueOpt !== undefined
          ? String(initialValueOpt)
          : (presets[0]?.id ?? '');
    let initialized = false;
    let activePresetId = initialValue;
    let expectedRef = null;
    let expectedKey = null;
    let pendingPresetId = null;
    let lastCheckedRef = Symbol('unset');
    let customOpt = null;

    const ensureCustomOption = selectEl => {
      if (customOpt || !selectEl || typeof selectEl.appendChild !== 'function') return;
      customOpt = ui.el('option', {
        value: '__custom__',
        textContent: 'Custom',
        disabled: true,
        hidden: true
      });
      selectEl.appendChild(customOpt);
    };

    const serializeState = st => {
      const target = typeof getSignature === 'function' ? getSignature(st) : st;
      if (target === undefined) return undefined;
      if (target === null) return 'null';
      try {
        const seen = new WeakSet();
        return JSON.stringify(target, (key, val) => {
          if (key === 'parent') return undefined;
          if (val && typeof val === 'object') {
            if (seen.has(val)) return '[Circular]';
            seen.add(val);
          }
          return val;
        });
      } catch {
        return null;
      }
    };

    const ctrl = ui.createSelect({
      preset: 'selectPreset',
      id,
      label,
      title,
      className,
      value: initialValue,
      options: presets.map(p => ({ value: p.id, label: p.name })),
      onChange: val => {
        if (val === '__custom__') return;
        const found = presets.find(p => p.id === val);
        if (!found) return;
        pendingPresetId = found.id;
        const prevRef = typeof getState === 'function' ? getState() : undefined;
        const prevKey = prevRef !== undefined ? serializeState(prevRef) : null;
        const result = onSelect?.(found);
        if (result === false) {
          pendingPresetId = null;
          ctrl.select.value = activePresetId || '__custom__';
          return;
        }
        const nextRef = typeof getState === 'function' ? getState() : undefined;
        if (
          nextRef !== undefined &&
          (nextRef !== prevRef || serializeState(nextRef) !== prevKey || activePresetId !== found.id)
        ) {
          activePresetId = found.id;
          expectedRef = nextRef;
          expectedKey = serializeState(nextRef);
          lastCheckedRef = nextRef;
          pendingPresetId = null;
          ctrl.select.value = found.id;
        }
      }
    });

    ensureCustomOption(ctrl.select);

    function sync(domainState, isBusy = false) {
      if (isBusy) {
        if (pendingPresetId) ctrl.select.value = pendingPresetId;
        ctrl.select.disabled = true;
        return;
      }
      ctrl.select.disabled = false;
      if (domainState === undefined) return;
      if (!initialized) {
        initialized = true;
        expectedRef = domainState;
        expectedKey = serializeState(domainState);
        lastCheckedRef = domainState;
        ctrl.select.value = initialValue;
        return;
      }
      if (pendingPresetId) {
        activePresetId = pendingPresetId;
        expectedRef = domainState;
        expectedKey = serializeState(domainState);
        lastCheckedRef = domainState;
        pendingPresetId = null;
        ctrl.select.value = activePresetId;
        return;
      }
      if (domainState === lastCheckedRef) return;
      lastCheckedRef = domainState;
      if (domainState === expectedRef) {
        if (activePresetId) ctrl.select.value = activePresetId;
        return;
      }
      const nextKey = serializeState(domainState);
      if (expectedKey !== null && nextKey !== null && nextKey === expectedKey) {
        expectedRef = domainState;
        if (activePresetId) ctrl.select.value = activePresetId;
        return;
      }
      ensureCustomOption(ctrl.select);
      activePresetId = '__custom__';
      expectedRef = null;
      expectedKey = null;
      ctrl.select.value = '__custom__';
    }

    function markPreset(presetId, nextState) {
      initialized = true;
      pendingPresetId = null;
      activePresetId = presetId;
      expectedRef = nextState;
      expectedKey = serializeState(nextState);
      lastCheckedRef = nextState;
      ctrl.select.value = presetId;
    }

    function markCustom() {
      initialized = true;
      pendingPresetId = null;
      ensureCustomOption(ctrl.select);
      activePresetId = '__custom__';
      expectedRef = null;
      expectedKey = null;
      ctrl.select.value = '__custom__';
    }

    return {
      wrapper: ctrl.wrapper,
      select: ctrl.select,
      sync,
      markPreset,
      markCustom
    };
  };

  ui.syncPresetSelect = function syncPresetSelect(selectEl, targetValue) {
    if (!selectEl || !targetValue) return;
    if (targetValue === '__custom__' && typeof selectEl.appendChild === 'function') {
      const opts = Array.isArray(selectEl.options)
        ? selectEl.options
        : [...(selectEl.options || [])];
      if (!opts.some(o => o.value === '__custom__')) {
        selectEl.appendChild(
          ui.el('option', {
            value: '__custom__',
            textContent: 'Custom',
            disabled: true,
            hidden: true
          })
        );
      }
    }
    if (selectEl.value !== targetValue) {
      selectEl.value = targetValue;
    }
  };

  ui.repopulateSelect = function repopulateSelect(selectEl, values, selectedValue) {
    if (!selectEl) return;
    const list = values || [];
    if (typeof selectEl.removeChild === 'function' && selectEl.firstChild) {
      while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
    } else if ('innerHTML' in selectEl) {
      selectEl.innerHTML = '';
    } else if (Array.isArray(selectEl.children)) {
      selectEl.children.length = 0;
    }
    const valStrings = [];
    for (const item of list) {
      const val = typeof item === 'object' && item !== null ? String(item.value) : String(item);
      const label = typeof item === 'object' && item !== null ? String(item.label ?? item.value) : String(item);
      valStrings.push(val);
      selectEl.appendChild(el('option', { value: val, textContent: label }));
    }
    if (selectedValue !== undefined && valStrings.includes(String(selectedValue))) {
      selectEl.value = String(selectedValue);
    } else {
      selectEl.value = valStrings[0] || '';
    }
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

  /* ── Shared input validators & parsers ─────────────────────────────── */

  ui.failInput = function failInput(inputEl, engine, message, duration = 650) {
    ui.flashInputError(inputEl, duration);
    engine?.setStatus?.(message);
    return null;
  };

  ui.parseIntInput = function parseIntInput(inputEl, engine, opts = {}) {
    const {
      min = -Infinity,
      max = Infinity,
      allowNegative = min < 0,
      label = 'integer value',
      duration = 650,
      emptyMessage,
      invalidMessage,
      rangeMessage
    } = opts;
    const raw = String(inputEl?.value ?? '').trim();
    if (!raw) {
      return ui.failInput(inputEl, engine, emptyMessage || `Please enter a valid ${label}.`, duration);
    }
    const pattern = allowNegative ? /^-?\d+$/ : /^\d+$/;
    if (!pattern.test(raw)) {
      return ui.failInput(inputEl, engine, invalidMessage || `Please enter a valid ${label}.`, duration);
    }
    const n = parseInt(raw, 10);
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      const boundsText =
        Number.isFinite(min) && Number.isFinite(max)
          ? `between ${min} and ${max}`
          : Number.isFinite(min)
            ? `>= ${min}`
            : `<= ${max}`;
      return ui.failInput(inputEl, engine, rangeMessage || `Value must be ${boundsText}.`, duration);
    }
    return n;
  };

  ui.parseIndexInput = function parseIndexInput(inputEl, engine, size, opts = {}) {
    const {
      allowEnd = false,
      emptyListMessage = 'The structure is empty.',
      invalidMessage,
      outOfBoundsMessage,
      duration = 650
    } = opts;
    const max = allowEnd ? size : size - 1;
    if (max < 0) {
      return ui.failInput(inputEl, engine, emptyListMessage, duration);
    }
    const raw = String(inputEl?.value ?? '').trim();
    if (!raw || !/^-?\d+$/.test(raw)) {
      return ui.failInput(
        inputEl,
        engine,
        invalidMessage || `Please enter a valid index (0..${max}).`,
        duration
      );
    }
    const n = parseInt(raw, 10);
    if (n < 0 || n > max) {
      return ui.failInput(
        inputEl,
        engine,
        outOfBoundsMessage || `Index out of bounds (expected 0..${max}).`,
        duration
      );
    }
    return n;
  };

  ui.parseIntListInput = function parseIntListInput(inputEl, engine, opts = {}) {
    const {
      singleOnly = false,
      min = -9999,
      max = 99999,
      maxCount = Infinity,
      duration = 700,
      emptyMessage = 'Please enter an integer first.',
      singleMessage = 'This operation accepts a single integer.',
      invalidMessage,
      rangeMessage,
      maxCountMessage
    } = opts;
    const raw = String(inputEl?.value ?? '').trim();
    if (!raw) {
      return ui.failInput(inputEl, engine, emptyMessage, duration);
    }
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) {
      return ui.failInput(inputEl, engine, emptyMessage, duration);
    }
    if (singleOnly && parts.length > 1) {
      return ui.failInput(inputEl, engine, singleMessage, duration);
    }
    if (parts.length > maxCount) {
      return ui.failInput(
        inputEl,
        engine,
        maxCountMessage || `Please enter at most ${maxCount} integers.`,
        duration
      );
    }
    const values = [];
    for (const part of parts) {
      if (!/^-?\d+$/.test(part)) {
        return ui.failInput(
          inputEl,
          engine,
          invalidMessage || `Invalid integer "${part}".`,
          duration
        );
      }
      const n = parseInt(part, 10);
      if (n < min || n > max) {
        return ui.failInput(
          inputEl,
          engine,
          rangeMessage || `Value ${n} must be between ${min} and ${max}.`,
          duration
        );
      }
      values.push(n);
    }
    return values;
  };

  ui.parseShortStringInput = function parseShortStringInput(inputEl, engine, opts = {}) {
    const {
      minLength = 1,
      maxLength = 24,
      label = 'value',
      duration = 650,
      emptyMessage,
      tooLongMessage
    } = opts;
    const raw = String(inputEl?.value ?? '').trim();
    if (raw.length < minLength) {
      return ui.failInput(inputEl, engine, emptyMessage || `Please enter a ${label} first.`, duration);
    }
    if (raw.length > maxLength) {
      return ui.failInput(
        inputEl,
        engine,
        tooLongMessage || `"${raw}" is too long (max ${maxLength} chars).`,
        duration
      );
    }
    return raw;
  };

  ui.parseKeyListInput = function parseKeyListInput(inputEl, engine, opts = {}) {
    const {
      singleOnly = false,
      maxLength = 6,
      duration = 700,
      emptyMessage = 'Please enter a key first.',
      singleMessage = 'Search accepts a single key.',
      tooLongMessage
    } = opts;
    const raw = String(inputEl?.value ?? '').trim();
    const keys = raw.split(/[\s,;]+/).filter(Boolean);
    if (!keys.length) {
      return ui.failInput(inputEl, engine, emptyMessage, duration);
    }
    if (singleOnly && keys.length > 1) {
      return ui.failInput(inputEl, engine, singleMessage, duration);
    }
    const invalid = keys.find(k => k.length > maxLength);
    if (invalid) {
      return ui.failInput(
        inputEl,
        engine,
        tooLongMessage
          ? typeof tooLongMessage === 'function'
            ? tooLongMessage(invalid)
            : tooLongMessage
          : `Key "${invalid}" is too long (max ${maxLength} chars).`,
        duration
      );
    }
    return keys;
  };

  /* ── Unified declarative control & toolbar schema builder ───────────── */

  ui.renderControlDef = function renderControlDef(def, ctx = {}) {
    const kind = def.type || 'toggle';
    if (kind === 'divider') {
      return { def, element: ui.createDivider() };
    }
    if (kind === 'button') {
      const btn = ui.createBtn({
        label: def.label,
        color: def.color || 'slate',
        title: def.title,
        onClick: () => def.onClick?.(ctx)
      });
      return { def, element: btn, button: btn };
    }
    if (kind === 'input') {
      const ctrl = ui.createLabeledInput({
        preset: def.preset,
        id: def.id,
        ...(def.label !== undefined ? { label: def.label } : {}),
        ...(def.placeholder !== undefined ? { placeholder: def.placeholder } : {}),
        ...(def.title !== undefined ? { title: def.title } : {}),
        ...(def.maxLength !== undefined ? { maxLength: def.maxLength } : {}),
        ...(def.inputMode !== undefined ? { inputMode: def.inputMode } : {}),
        ...(def.className !== undefined ? { className: def.className } : {}),
        ...(def.srOnlyLabel !== undefined ? { srOnlyLabel: def.srOnlyLabel } : {}),
        onEnter: def.onEnter ? val => def.onEnter(val, ctx) : undefined
      });
      if (def.inputType) ctrl.input.type = def.inputType;
      if (def.defaultValue !== undefined) ctrl.input.value = String(def.defaultValue);
      return { def, element: ctrl.wrapper, input: ctrl.input, clearable: def.clearable !== false };
    }
    if (kind === 'preset') {
      const pc = ui.createPresetControl({
        presets: def.presets || [],
        id: def.id,
        ...(def.label !== undefined ? { label: def.label } : {}),
        ...(def.title !== undefined ? { title: def.title } : {}),
        ...(def.className !== undefined ? { className: def.className } : {}),
        value: def.value,
        getState: def.getState || ctx.getState,
        getSignature: def.getSignature,
        onSelect: preset => def.onSelect?.(preset, ctx)
      });
      return { def, element: pc.wrapper, select: pc.select, presetCtrl: pc };
    }
    if (kind === 'select') {
      const ctrl = ui.createSelect({
        preset: def.preset,
        id: def.id || (def.key ? `view-opt-${def.key}` : undefined),
        ...(def.label !== undefined ? { label: def.label } : {}),
        ...(def.title !== undefined ? { title: def.title } : {}),
        options: def.options || [],
        value: def.value,
        ...(def.className !== undefined ? { className: def.className } : {}),
        onChange: val => {
          const parsed = typeof def.parse === 'function' ? def.parse(val) : val;
          if (def.onChange) def.onChange(parsed, ctx);
          else if (def.key && ctx.onViewOptionChange) {
            ctx.onViewOptionChange(def.key, parsed, Boolean(def.relayout));
          }
        }
      });
      return {
        def,
        element: ctrl.wrapper,
        select: ctrl.select,
        syncValue(val) {
          if (val !== undefined && val !== null) ctrl.select.value = String(val);
        }
      };
    }
    if (kind === 'instant') {
      const ctrl = ui.createInstantToggle({
        checked: Boolean(def.checked),
        onChange: checked => def.onChange?.(checked, ctx)
      });
      return { def, element: ctrl.wrapper, checkbox: ctrl.checkbox };
    }
    if (kind === 'undo') {
      const btn = ui.createUndoButton({
        appId: def.appId,
        plugin: def.plugin || ctx.plugin,
        engine: def.engine || ctx.engine,
        getState: def.getState || ctx.getState,
        onUndo: def.onUndo,
        toolbarApi: def.toolbarApi,
        title: def.title
      });
      return { def, element: btn, undoButton: btn };
    }
    // Default: 'toggle' (used by viewOptionDefs and toolbar toggles)
    const cb = ui.el('input', {
      type: 'checkbox',
      checked: Boolean(def.checked),
      ...(def.id ? { id: def.id } : {})
    });
    cb.addEventListener?.('change', () => {
      if (def.onChange) def.onChange(cb.checked, ctx);
      else if (def.key && ctx.onViewOptionChange) {
        ctx.onViewOptionChange(def.key, cb.checked, Boolean(def.relayout));
      }
    });
    const wrapper = ui.el('label', { className: 'toggle-chip', title: def.title }, [
      cb,
      ui.el('span', { textContent: def.label })
    ]);
    return {
      def,
      element: wrapper,
      checkbox: cb,
      syncValue(val) {
        cb.checked = Boolean(val);
      }
    };
  };

  ui.setBtnAvailability = function setBtnAvailability(btn, isBusy, disabledWhenIdle, disabledTitle, enabledTitle) {
    if (!btn) return;
    if (btn._baseTitle === undefined) {
      btn._baseTitle = enabledTitle !== undefined ? enabledTitle : btn.title || '';
    }
    const base = enabledTitle !== undefined ? enabledTitle : btn._baseTitle;
    const unavailable = Boolean(disabledWhenIdle);
    btn.disabled = Boolean(isBusy || unavailable);
    btn.title = unavailable && disabledTitle ? disabledTitle : base;
  };

  ui.createToolbarFromSchema = function createToolbarFromSchema(defs = [], ctx = {}) {
    const refs = {};
    const buttons = [];
    const clearableInputs = [];
    const managedEntries = [];
    let undoButton = null;
    const nodes = [];

    for (const def of defs) {
      if (!def) continue;
      const entry = ui.renderControlDef(def, ctx);
      managedEntries.push(entry);
      nodes.push(entry.element);
      const refKey = def.ref || def.key;
      if (refKey) refs[refKey] = entry;
      if (entry.button) buttons.push(entry.button);
      if (entry.input && entry.clearable) clearableInputs.push(entry.input);
      if (entry.undoButton) undoButton = entry.undoButton;
    }

    return {
      element: ui.el('div', { className: 'toolbar-row' }, nodes),
      refs,
      buttons,
      clearInputs() {
        for (const inp of clearableInputs) inp.value = '';
      },
      update(stateInfo) {
        const { isBusy, canUndo } = stateInfo || {};
        for (const entry of managedEntries) {
          if (entry.button) {
            if (typeof entry.def.isDisabled === 'function') {
              const condDisabled = Boolean(entry.def.isDisabled(stateInfo));
              entry.button.disabled = Boolean(isBusy || condDisabled);
              if (entry.def.disabledTitle) {
                entry.button.title = condDisabled && !isBusy
                  ? typeof entry.def.disabledTitle === 'function'
                    ? entry.def.disabledTitle(stateInfo)
                    : entry.def.disabledTitle
                  : entry.def.title || '';
              }
            } else {
              entry.button.disabled = Boolean(isBusy);
            }
          } else if (entry.presetCtrl) {
            entry.presetCtrl.sync(stateInfo?.domainState, Boolean(isBusy));
          } else if (entry.select) {
            const condDisabled = typeof entry.def.isDisabled === 'function' ? Boolean(entry.def.isDisabled(stateInfo)) : false;
            const busyDisabled = entry.def.disableWhenBusy !== false && Boolean(isBusy);
            entry.select.disabled = Boolean(busyDisabled || condDisabled);
            if (entry.def.disabledTitle) {
              entry.select.title = condDisabled && !isBusy
                ? typeof entry.def.disabledTitle === 'function'
                  ? entry.def.disabledTitle(stateInfo)
                  : entry.def.disabledTitle
                : entry.def.title || '';
            }
          }
        }
        if (undoButton) undoButton.disabled = Boolean(isBusy || !canUndo);
      }
    };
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
      case 'avlDictCircle':
        return el('span', { className: 'swatch-avl-circle is-split' }, [
          el('span', { className: 'swatch-avl-split-key', textContent: 'k' }),
          el('span', { className: 'swatch-avl-split-sep' }),
          el('span', { className: 'swatch-avl-split-val', textContent: 'v' }),
          el('span', { className: 'swatch-avl-badge bf', textContent: '0' }),
          el('span', { className: 'swatch-avl-badge ht', textContent: 'H' })
        ]);
      case 'avlBagCircle':
        return el('span', { className: 'swatch-avl-circle is-split' }, [
          el('span', { className: 'swatch-avl-split-key', textContent: 'v' }),
          el('span', { className: 'swatch-avl-split-sep' }),
          el('span', { className: 'swatch-avl-split-cnt', textContent: '×c' }),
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
      case 'avlDictStruct':
        return el('span', { className: 'swatch-avl-struct' }, [
          el('span', { className: 'swatch-avl-struct-pair' }, [
            el('span', { className: 'swatch-avl-struct-val', textContent: 'k' }),
            el('span', { className: 'swatch-avl-struct-dval', textContent: 'v' })
          ]),
          el('span', { className: 'swatch-avl-struct-arrow', textContent: '←' }),
          el('span', { className: 'swatch-avl-struct-cells' }, [
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ])
          ]),
          el('span', { className: 'swatch-avl-struct-arrow', textContent: '←' }),
          el('span', { className: 'swatch-avl-struct-cells' }, [
            el('span', { className: 'swatch-avl-struct-c is-elem' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-meta', textContent: 'H' }),
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ])
          ])
        ]);
      case 'avlBagStruct':
        return el('span', { className: 'swatch-avl-struct' }, [
          el('span', { className: 'swatch-avl-struct-val', textContent: 'v' }),
          el('span', { className: 'swatch-avl-struct-arrow', textContent: '←' }),
          el('span', { className: 'swatch-avl-struct-cells' }, [
            el('span', { className: 'swatch-avl-struct-c is-ptr' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-count', textContent: 'c' })
          ]),
          el('span', { className: 'swatch-avl-struct-arrow', textContent: '←' }),
          el('span', { className: 'swatch-avl-struct-cells' }, [
            el('span', { className: 'swatch-avl-struct-c is-elem' }, [
              el('span', { className: 'swatch-avl-struct-dot' })
            ]),
            el('span', { className: 'swatch-avl-struct-c is-meta', textContent: 'H' }),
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
        if (borderColor) box.style.border = `2px solid ${borderColor}`;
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
        if (borderColor) dot.style.border = `2px solid ${borderColor}`;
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
  }

  function normalizeSearchText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  ui.createAppSwitcher = function createAppSwitcher({
    currentId = null,
    triggerLabel = null,
    catalog = AlgoStruct.CATALOG || [],
    categories = AlgoStruct.CATALOG_CATEGORIES || [],
    placeholder = `Filter ${catalog.length} structures by name, topic, or complexity...`,
    homeHref = 'index.html',
    showHomeLink = true,
    onBeforeOpen = null
  } = {}) {
    const currentItem = currentId ? catalog.find(item => item.id === currentId) : null;
    const labelText = triggerLabel || currentItem?.shortLabel || 'Structures';

    const chevronIcon = ui.createIcon ? ui.createIcon('chevronDown', 'icon-svg app-switcher-chevron') : null;
    const gridIcon = ui.createIcon ? ui.createIcon('grid', 'icon-svg') : null;
    const triggerBtn = el(
      'button',
      {
        type: 'button',
        className: 'app-switcher-btn',
        'aria-haspopup': 'dialog',
        'aria-expanded': 'false',
        title: 'Browse structures by category (Ctrl+K)'
      },
      [
        gridIcon,
        el('span', { className: 'app-switcher-label', textContent: labelText }),
        chevronIcon
      ]
    );

    const searchIcon = ui.createIcon ? ui.createIcon('search', 'icon-svg app-mega-search-icon') : null;
    const searchInput = el('input', {
      type: 'search',
      className: 'app-mega-search-input',
      placeholder,
      'aria-label': 'Filter data structures',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const clearSearchBtn = el('button', {
      type: 'button',
      className: 'app-mega-clear-btn',
      title: 'Clear filter',
      'aria-label': 'Clear filter',
      textContent: '×',
      hidden: true
    });
    const homeLink = showHomeLink
      ? el('a', {
          className: 'app-mega-home-link',
          href: homeHref,
          textContent: 'All Cards'
        })
      : null;
    const closeBtn = el('button', {
      type: 'button',
      className: 'modal-close',
      title: 'Close structure menu (Esc)',
      'aria-label': 'Close structure menu',
      textContent: '×'
    });

    const searchWrap = el('div', { className: 'app-mega-search-wrap' }, [
      searchIcon,
      searchInput,
      clearSearchBtn
    ]);
    const panelTop = el('div', { className: 'app-mega-top' }, [
      searchWrap,
      el('div', { className: 'app-mega-top-actions' }, [homeLink, closeBtn])
    ]);

    const gridEl = el('div', { className: 'app-mega-grid' });
    const emptyEl = el('div', {
      className: 'app-mega-empty',
      textContent: 'No matching data structures found.',
      hidden: true
    });

    const catById = new Map(categories.map(c => [c.id, c]));
    const orderedGroups = [];
    for (const cat of categories) {
      const items = catalog.filter(item => item.category === cat.id);
      if (items.length > 0) orderedGroups.push({ cat, items });
    }
    const uncategorized = catalog.filter(item => !catById.has(item.category));
    if (uncategorized.length > 0) {
      orderedGroups.push({ cat: { id: 'other', label: 'Other Structures', shortLabel: 'Other' }, items: uncategorized });
    }

    const groupEntries = orderedGroups.map(({ cat, items }) => {
      const countEl = el('span', { className: 'app-mega-group-count', textContent: String(items.length) });
      const headEl = el('div', { className: 'app-mega-group-head' }, [
        el('span', { className: 'app-mega-group-title', textContent: cat.label }),
        countEl
      ]);
      const linkEntries = items.map(item => {
        const isCurrent = item.id === currentId;
        const link = el('a', {
          className: `app-mega-link${isCurrent ? ' is-current' : ''}`,
          href: item.href,
          title: item.fullTitle || item.subtitle || item.shortLabel,
          'aria-current': isCurrent ? 'page' : null,
          textContent: item.shortLabel
        });
        const haystack = normalizeSearchText(
          `${item.shortLabel} ${item.fullTitle || ''} ${item.subtitle || ''} ${item.id} ${cat.label} ${cat.shortLabel || ''}`
        );
        return { item, link, haystack };
      });
      const listEl = el(
        'div',
        { className: 'app-mega-list' },
        linkEntries.map(entry => entry.link)
      );
      const groupEl = el('section', { className: 'app-mega-group', 'aria-label': cat.label }, [headEl, listEl]);
      gridEl.appendChild(groupEl);
      return { cat, groupEl, countEl, linkEntries };
    });

    const panel = el(
      'div',
      {
        className: 'app-mega-panel',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Browse Data Structure Modules'
      },
      [panelTop, gridEl, emptyEl]
    );
    const backdrop = el('div', { className: 'app-mega-backdrop', hidden: true }, [panel]);

    let isOpen = false;

    const getVisibleLinks = () =>
      groupEntries.flatMap(g => g.linkEntries.filter(e => !e.link.hidden).map(e => e.link));

    const applyFilter = () => {
      const q = normalizeSearchText(searchInput.value.trim());
      clearSearchBtn.hidden = q.length === 0;
      let totalVisible = 0;
      for (const group of groupEntries) {
        let groupVisible = 0;
        for (const entry of group.linkEntries) {
          const match = !q || entry.haystack.includes(q);
          entry.link.hidden = !match;
          if (match) groupVisible++;
        }
        group.groupEl.hidden = groupVisible === 0;
        group.countEl.textContent = String(groupVisible);
        totalVisible += groupVisible;
      }
      emptyEl.hidden = totalVisible > 0;
    };

    const open = () => {
      if (isOpen) return;
      onBeforeOpen?.();
      isOpen = true;
      backdrop.hidden = false;
      triggerBtn.setAttribute('aria-expanded', 'true');
      triggerBtn.classList.add('is-open');
      applyFilter();
      root.requestAnimationFrame?.(() => {
        searchInput.focus?.();
        searchInput.select?.();
      });
    };

    const close = ({ restoreFocus = true } = {}) => {
      if (!isOpen) return;
      isOpen = false;
      backdrop.hidden = true;
      triggerBtn.setAttribute('aria-expanded', 'false');
      triggerBtn.classList.remove('is-open');
      if (restoreFocus) triggerBtn.focus?.();
    };

    triggerBtn.addEventListener('click', () => {
      if (isOpen) close({ restoreFocus: false });
      else open();
    });
    closeBtn.addEventListener('click', () => close());
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) close();
    });
    searchInput.addEventListener('input', applyFilter);
    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      applyFilter();
      searchInput.focus?.();
    });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const first = getVisibleLinks()[0];
        if (first) {
          e.preventDefault();
          first.click();
        }
      } else if (e.key === 'ArrowDown') {
        const first = getVisibleLinks()[0];
        if (first) {
          e.preventDefault();
          first.focus?.();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    });
    panel.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.target !== searchInput && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        const visible = getVisibleLinks();
        const idx = visible.indexOf(e.target);
        if (idx >= 0) {
          e.preventDefault();
          if (e.key === 'ArrowDown') {
            visible[(idx + 1) % visible.length]?.focus?.();
          } else if (idx === 0) {
            searchInput.focus?.();
          } else {
            visible[idx - 1]?.focus?.();
          }
        }
      }
    });

    const onGlobalKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) close();
        else open();
        return;
      }
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        close();
      }
    };
    root.addEventListener?.('keydown', onGlobalKey);

    const wrapper = el('div', { className: 'app-switcher' }, [triggerBtn, backdrop]);

    return {
      element: wrapper,
      triggerBtn,
      backdrop,
      searchInput,
      open,
      close,
      isOpen: () => isOpen,
      destroy() {
        root.removeEventListener?.('keydown', onGlobalKey);
      }
    };
  };

  ui.mountWorkspace = function mountWorkspace(rootEl, appPlugin) {
    const descriptor = appPlugin.descriptor;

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

    const shareBtn = el(
      'button',
      {
        type: 'button',
        className: 'icon-btn',
        title: 'Copy shareable link with current setup and operations',
        'aria-label': 'Copy shareable link'
      },
      [
        ui.createIcon('share', 'icon-svg'),
        el('span', { className: 'hide-md', textContent: 'Share' })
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
        title: 'Data structure & algorithm info'
      },
      [ui.createIcon('help', 'icon-svg-lg')]
    );

    const closeHelp = () => {
      helpOpen = false;
      modalBackdrop.hidden = true;
    };

    const switcher = ui.createAppSwitcher({
      currentId: descriptor.id,
      triggerLabel: descriptor.shortLabel,
      onBeforeOpen: () => {
        if (helpOpen) closeHelp();
      }
    });

    const header = el('header', { className: 'app-header' }, [
      el('div', { className: 'header-left' }, [
        el('a', { className: 'brand-link', href: 'index.html', title: 'AlgoStruct Studio Home', textContent: 'AlgoStruct Studio' }),
        el('span', { className: 'header-sep', 'aria-hidden': 'true', textContent: '/' }),
        switcher.element
      ]),
      el('div', { className: 'header-actions' }, [shareBtn, drawerBtn, themeBtn, helpBtn])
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

    let sessionRef = null;
    const viewOptionControls = (appPlugin.viewOptionDefs || []).map(def =>
      ui.renderControlDef(def, {
        onViewOptionChange: (key, val, relayout) => {
          sessionRef?.updateViewOption({ [key]: val }, relayout);
        }
      })
    );
    const viewOptionNodes = viewOptionControls.map(entry => entry.element);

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
      title: descriptor.defaultStatus || '',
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
    const exportSvgBtn = el(
      'button',
      {
        type: 'button',
        className: 'zoom-btn',
        title: 'Export current diagram as SVG',
        'aria-label': 'Export SVG'
      },
      [ui.createIcon('download', 'icon-svg'), el('span', { textContent: 'SVG' })]
    );
    const zoomControls = el('div', { className: 'zoom-controls' }, [
      zoomOutBtn,
      fitViewBtn,
      zoomInBtn,
      exportSvgBtn
    ]);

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
      ui.createAuthorFooter(),
      inspectorDrawer,
      modalBackdrop
    ]);

    rootEl.innerHTML = '';
    rootEl.appendChild(shell);

    // Session initialization
    const seed = appPlugin.buildInitial();
    const STRUCTURAL_META_KEYS = new Set([
      'nodes', 'cells', 'slots', 'entries', 'firstId', 'lastId', 'topId', 'size', 'capacity',
      'presetId', 'hasRun', 'distances', 'visited', 'colorOf', 'mstEdges', 'unprocessed',
      'customGraph', 'graph', 'verdict', 'components', 'storage'
    ]);
    const initMeta = seed?.snapshots?.[0]?.meta;
    const isTransientOnlyMeta =
      initMeta &&
      typeof initMeta === 'object' &&
      !Object.keys(initMeta).some(k => STRUCTURAL_META_KEYS.has(k));
    const cleanMetaTemplate =
      appPlugin.cleanMetaTemplate !== undefined
        ? appPlugin.cleanMetaTemplate
        : isTransientOnlyMeta
          ? initMeta
          : null;
    let toolbarApi = null;

    const session = ui.createSession(canvas, {
      initialState: seed.state,
      initialViewOpts: { ...(appPlugin.initialViewOpts || {}) },
      layoutEngine: appPlugin.layoutEngine,
      sceneCompiler: appPlugin.sceneCompiler,
      initialSnapshots: seed.snapshots,
      initialStatus: descriptor.defaultStatus,
      cleanMetaTemplate,
      onAnimationFinished: () => toolbarApi?.clearInputs?.(),
      onUndo: (engineHandle, domainState) => appPlugin.onUndo?.(engineHandle, domainState, toolbarApi),
      onRecordClick: (payload, engineHandle) =>
        appPlugin.onRecordClick?.(payload, engineHandle, toolbarApi),
      onRecordRightClick: (payload, engineHandle) =>
        appPlugin.onRecordRightClick?.(payload, engineHandle, toolbarApi),
      onBackgroundClick: engineHandle =>
        appPlugin.onBackgroundClick?.(engineHandle, toolbarApi)
    });
    sessionRef = session;

    toolbarApi = appPlugin.createToolbar({
      engine: session.engineHandle,
      getState: () => session.getSnapshot().domainState,
      getViewOpts: () => session.getSnapshot().viewOpts,
      setViewOption: (patch, relayout) => session.updateViewOption(patch, relayout)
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

      const themeMode = snap.themeMode || (snap.isDark ? 'dark' : 'light');
      const themeMeta = ui.getThemeUiMeta(themeMode);
      themeBtn.setAttribute('aria-label', themeMeta.title);
      themeBtn.title = themeMeta.title;
      themeIconHost.innerHTML = '';
      themeIconHost.appendChild(ui.createIcon(themeMeta.icon, 'icon-svg'));
      themeLabel.textContent = themeMeta.nextLabel;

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

      for (const entry of viewOptionControls) {
        if (entry.def.key && entry.syncValue) {
          entry.syncValue(snap.viewOpts[entry.def.key]);
        }
      }

      // Status bar & Stats
      statusTextEl.textContent = snap.statusText;
      statusTextEl.title = snap.statusText || '';
      stepCounterEl.textContent = pb.total > 0 ? `Step ${pb.index + 1} / ${pb.total}` : 'Step 0 / 0';
      const stats = appPlugin.getStats(snap.domainState, snap.viewOpts);
      domainMetaEl.textContent = stats.metaText;

      // Legend items
      const activeTheme = AlgoStruct.core.getThemeByName(themeMode);
      const legendItems = descriptor.getLegendItems(snap.viewOpts, activeTheme);
      const legendKey = `${themeMode}|${legendItems.map(i => `${i.id}:${i.swatchKind}:${i.colorKey || i.color || ''}:${i.borderColorKey || i.borderColor || ''}`).join('|')}`;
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
        domainState: snap.domainState,
        viewOpts: snap.viewOpts
      });
    }

    const unsubscribe = session.subscribe(renderAll);
    renderAll();

    // URL deep-link execution & session recorder
    const deepLink = AlgoStruct.core?.deepLink || null;
    const rawSearch = root.location?.search || '';
    const parsedDeepLink = deepLink && rawSearch ? deepLink.parseDeepLink(rawSearch) : null;
    const scriptRecorder =
      deepLink && toolbarApi?.element
        ? deepLink.createScriptRecorder({
            toolbarEl: toolbarApi.element,
            playbackRowEl: playbackRow,
            session,
            initialParsed: parsedDeepLink
          })
        : null;

    if (deepLink && parsedDeepLink?.hasParams && toolbarApi?.element) {
      const runParams = () =>
        deepLink.runDeepLink(
          {
            appPlugin,
            descriptor,
            toolbarEl: toolbarApi.element,
            playbackRowEl: playbackRow,
            session
          },
          parsedDeepLink
        );
      if (scriptRecorder) scriptRecorder.withSuppressed(runParams);
      else runParams();
    }

    const copyTextToClipboard = async text => {
      try {
        if (root.navigator?.clipboard?.writeText) {
          await root.navigator.clipboard.writeText(text);
          return true;
        }
      } catch {
        // Fallback below
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    };

    // UI event handlers
    shareBtn.addEventListener('click', () => {
      const baseUrl = root.location?.href ? root.location.href.split('?')[0].split('#')[0] : '';
      const url = scriptRecorder ? scriptRecorder.buildUrl(baseUrl) : baseUrl;
      if (!url) return;
      copyTextToClipboard(url).then(copied => {
        if (copied) {
          session.engineHandle?.setStatus?.('Copied shareable link to clipboard.');
          shareBtn.classList.add('is-active');
          setTimeout(() => shareBtn.classList.remove('is-active'), 1100);
        } else {
          session.engineHandle?.setStatus?.(`Share link: ${url}`);
        }
      });
    });
    drawerBtn.addEventListener('click', () => {
      drawerOpen = !drawerOpen;
      renderAll();
    });
    themeBtn.addEventListener('click', () => session.cycleTheme());
    helpBtn.addEventListener('click', () => {
      if (switcher.isOpen()) switcher.close({ restoreFocus: false });
      helpOpen = true;
      modalBackdrop.hidden = false;
    });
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
    exportSvgBtn.addEventListener('click', () => {
      const svgMarkup = session.exportSvg?.();
      if (!svgMarkup) return;
      const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const fileBase = (descriptor?.id || 'algostruct').replace(/[^a-z0-9_-]/gi, '');
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileBase}-${stamp}.svg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      session.engineHandle?.setStatus?.(`Exported ${fileBase}-${stamp}.svg.`);
    });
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
        session.undo();
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        if (switcher.isOpen()) return;
        e.preventDefault();
        session.togglePause();
      } else if (e.code === 'ArrowRight') {
        if (switcher.isOpen()) return;
        e.preventDefault();
        session.stepForward();
      } else if (e.code === 'ArrowLeft') {
        if (switcher.isOpen()) return;
        e.preventDefault();
        session.stepBackward();
      } else if (e.key === '/' && !switcher.isOpen()) {
        e.preventDefault();
        switcher.open();
      }
    };
    root.addEventListener('keydown', onKeyDown);

    return {
      session,
      destroy() {
        unsubscribe();
        scriptRecorder?.destroy();
        switcher.destroy();
        root.removeEventListener('keydown', onKeyDown);
        mq?.removeEventListener?.('change', onMqChange);
        session.destroy();
      }
    };
  };
})(globalThis);
