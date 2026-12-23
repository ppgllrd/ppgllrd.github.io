(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  let internalDispatchDepth = 0;
  function withInternalDispatch(fn) {
    internalDispatchDepth += 1;
    try {
      return fn();
    } finally {
      internalDispatchDepth -= 1;
    }
  }

  function normalizeToken(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  function splitEscaped(str, delimiter, preserveEscapes = false) {
    const out = [];
    let cur = '';
    let escaped = false;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (escaped) {
        if (preserveEscapes && ch !== delimiter) {
          cur += '\\' + ch;
        } else {
          cur += ch;
        }
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === delimiter) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (escaped) cur += '\\';
    out.push(cur);
    return out;
  }

  function escapeArg(val) {
    return String(val ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/,/g, '\\,')
      .replace(/:/g, '\\:');
  }

  function parseBooleanFlag(val) {
    if (val === undefined || val === null) return false;
    const s = String(val).trim().toLowerCase();
    return s === '1' || s === 'true' || s === 'yes' || s === 'on';
  }

  function normalizeThemeParam(val) {
    const s = normalizeToken(val);
    if (s === 'dark') return 'dark';
    if (s === 'highcontrast' || s === 'hc' || s === 'contrast') return 'highContrast';
    if (s === 'light') return 'light';
    return null;
  }

  function parseCommandToken(token) {
    const trimmed = String(token || '').trim();
    if (!trimmed) return null;
    const parts = splitEscaped(trimmed, ':', false);
    const name = parts[0].trim();
    if (!name) return null;
    const args = parts.slice(1).map(p => p.trim());
    return {
      raw: trimmed,
      name,
      normName: normalizeToken(name),
      args
    };
  }

  function parseOps(str) {
    if (!str || typeof str !== 'string') return [];
    const tokens = splitEscaped(str, ',', true);
    const ops = [];
    for (const tok of tokens) {
      const parsed = parseCommandToken(tok);
      if (parsed) ops.push(parsed);
    }
    return ops;
  }

  function parseViewParam(str) {
    if (!str || typeof str !== 'string') return [];
    const items = splitEscaped(str, ',');
    const out = [];
    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const parts = splitEscaped(trimmed, ':');
      const key = parts[0].trim();
      if (!key) continue;
      if (parts.length === 1) {
        out.push({ key, value: true });
      } else {
        const rawVal = parts.slice(1).join(':').trim();
        const lower = rawVal.toLowerCase();
        if (lower === '1' || lower === 'true' || lower === 'on' || lower === 'yes') {
          out.push({ key, value: true });
        } else if (lower === '0' || lower === 'false' || lower === 'off' || lower === 'no') {
          out.push({ key, value: false });
        } else {
          out.push({ key, value: rawVal });
        }
      }
    }
    return out;
  }

  const CONFIG_KEY_ALIASES = Object.freeze({
    cap: 'cap',
    capacity: 'cap',
    alpha: 'alpha',
    maxload: 'alpha',
    lf: 'alpha',
    load: 'alpha',
    del: 'delMode',
    delmode: 'delMode',
    deletemode: 'delMode',
    order: 'order',
    m: 'order',
    k: 'k',
    nodecap: 'k',
    n: 'n',
    size: 'n',
    strategy: 'strategy',
    union: 'strategy',
    unionmode: 'strategy',
    compress: 'compress',
    pathcompress: 'compress',
    dir: 'dir',
    mode: 'dir',
    type: 'dir',
    directed: 'dir',
    method: 'method',
    algo: 'method',
    src: 'src',
    source: 'src',
    start: 'src',
    dst: 'dst',
    dest: 'dst',
    target: 'dst',
    end: 'dst',
    p: 'p',
    prob: 'p',
    h: 'h',
    height: 'h',
    setop: 'setOp',
    op: 'setOp',
    container: 'container'
  });

  const CONFIG_PARAM_OUTPUT_KEY = Object.freeze({
    cap: 'cap',
    alpha: 'alpha',
    delMode: 'del',
    order: 'order',
    k: 'k',
    n: 'n',
    strategy: 'strategy',
    compress: 'compress',
    dir: 'dir',
    method: 'method',
    src: 'src',
    dst: 'dst',
    p: 'p',
    h: 'h',
    setOp: 'setOp',
    container: 'container'
  });

  function extractSearchString(input) {
    if (!input) return '';
    const s = String(input);
    const qIdx = s.indexOf('?');
    if (qIdx >= 0) {
      const hashIdx = s.indexOf('#', qIdx);
      return hashIdx >= 0 ? s.slice(qIdx + 1, hashIdx) : s.slice(qIdx + 1);
    }
    return s;
  }

  function decodeQueryComponent(str) {
    try {
      return decodeURIComponent(String(str || '').replace(/\+/g, ' '));
    } catch {
      return String(str || '');
    }
  }

  function parseRawQuery(searchStr) {
    const clean = extractSearchString(searchStr);
    const entries = [];
    if (!clean) return entries;
    for (const pair of clean.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      if (eq < 0) {
        entries.push([decodeQueryComponent(pair), '1']);
      } else {
        entries.push([decodeQueryComponent(pair.slice(0, eq)), decodeQueryComponent(pair.slice(eq + 1))]);
      }
    }
    return entries;
  }

  function parseDeepLink(searchStr) {
    const entries = parseRawQuery(searchStr);
    const result = {
      hasParams: entries.length > 0,
      rawParams: {},
      preset: null,
      empty: false,
      config: {},
      playback: {},
      view: [],
      setup: [],
      ops: []
    };
    if (!entries.length) return result;

    for (const [rawKey, rawVal] of entries) {
      const key = String(rawKey || '').trim();
      const normKey = normalizeToken(key);
      if (!normKey) continue;
      result.rawParams[key] = rawVal;

      if (normKey === 'preset' || normKey === 'graph') {
        result.preset = rawVal;
      } else if (normKey === 'empty' || normKey === 'clear') {
        result.empty = parseBooleanFlag(rawVal);
      } else if (normKey === 'speed') {
        const num = parseFloat(rawVal);
        if (Number.isFinite(num)) {
          result.playback.speed = Math.min(3, Math.max(0.25, Math.round(num * 4) / 4));
        }
      } else if (normKey === 'step' || normKey === 'stepmode') {
        result.playback.step = parseBooleanFlag(rawVal);
      } else if (normKey === 'instant') {
        result.playback.instant = parseBooleanFlag(rawVal);
      } else if (normKey === 'autofit') {
        result.playback.autoFit = parseBooleanFlag(rawVal);
      } else if (normKey === 'theme') {
        const t = normalizeThemeParam(rawVal);
        if (t) result.playback.theme = t;
      } else if (normKey === 'view') {
        result.view.push(...parseViewParam(rawVal));
      } else if (normKey === 'setup') {
        result.setup.push(...parseOps(rawVal));
      } else if (normKey === 'ops' || normKey === 'run' || normKey === 'seq') {
        result.ops.push(...parseOps(rawVal));
      } else if (CONFIG_KEY_ALIASES[normKey]) {
        const canonical = CONFIG_KEY_ALIASES[normKey];
        result.config[canonical] = canonical === 'compress' ? parseBooleanFlag(rawVal) : rawVal;
      }
    }

    return result;
  }

  function safeQueryAll(el, selector) {
    if (!el) return [];
    if (typeof el.querySelectorAll === 'function') {
      try {
        return Array.from(el.querySelectorAll(selector));
      } catch {
        // Fallback below for limited fake DOMs
      }
    }
    const found = [];
    const wantTag = selector.toUpperCase();
    const visit = node => {
      if (!node || typeof node !== 'object') return;
      if (node.tagName && node.tagName.toUpperCase() === wantTag) found.push(node);
      const kids = node.children || node.childNodes || [];
      for (const k of kids) visit(k);
    };
    visit(el);
    return found;
  }

  function getElementLabelText(node, rootEl) {
    if (!node) return '';
    // Check parent <label> wrapping the input/select
    let parent = node.parentNode || node.parentElement;
    for (let depth = 0; depth < 2 && parent; depth++) {
      const tag = String(parent.tagName || '').toUpperCase();
      if (tag === 'LABEL') {
        const kids = parent.children || parent.childNodes || [];
        for (const kid of kids) {
          if (kid === node) continue;
          const t = String(kid.textContent || '').trim();
          if (t) return t;
        }
        const own = String(parent.textContent || '').trim();
        if (own) return own;
      }
      parent = parent.parentNode || parent.parentElement;
    }
    if (node.id && rootEl && typeof rootEl.querySelector === 'function') {
      try {
        const lbl = rootEl.querySelector(`label[for="${node.id}"]`);
        if (lbl?.textContent) return lbl.textContent.trim();
      } catch {
        // ignore
      }
    }
    return String(node.getAttribute?.('aria-label') || node.placeholder || node.title || node.id || '').trim();
  }

  function getSelectOptions(selectEl) {
    const rawOpts = selectEl?.options?.length
      ? Array.from(selectEl.options)
      : safeQueryAll(selectEl, 'option');
    return rawOpts
      .filter(opt => opt && opt.value !== '__custom__')
      .map(opt => ({
        value: String(opt.value ?? ''),
        label: String(opt.textContent ?? opt.label ?? opt.value ?? '').trim()
      }));
  }

  function collectControls(toolbarEl, playbackRowEl) {
    const buttons = [];
    const inputs = [];
    const selects = [];
    const checkboxes = [];
    const viewCheckboxes = [];
    const viewSelects = [];

    for (const btn of safeQueryAll(toolbarEl, 'button')) {
      const label = String(btn.textContent || btn.getAttribute?.('aria-label') || '').trim();
      buttons.push({ el: btn, label, normLabel: normalizeToken(label) });
    }
    for (const inp of safeQueryAll(toolbarEl, 'input')) {
      const type = String(inp.type || inp.getAttribute?.('type') || 'text').toLowerCase();
      const label = getElementLabelText(inp, toolbarEl);
      if (type === 'checkbox') {
        const normLabel = normalizeToken(label);
        checkboxes.push({
          el: inp,
          id: inp.id || '',
          label,
          normLabel,
          isInstant: normLabel === 'instant'
        });
      } else {
        inputs.push({
          el: inp,
          id: inp.id || '',
          label,
          normLabel: normalizeToken(label),
          placeholder: String(inp.placeholder || ''),
          maxLength: Number(inp.maxLength) || 0,
          inputMode: String(inp.inputMode || inp.getAttribute?.('inputmode') || '').toLowerCase()
        });
      }
    }
    for (const sel of safeQueryAll(toolbarEl, 'select')) {
      const label = getElementLabelText(sel, toolbarEl);
      const id = sel.id || '';
      const normLabel = normalizeToken(label);
      const normId = normalizeToken(id);
      const options = getSelectOptions(sel);
      selects.push({
        el: sel,
        id,
        label,
        normLabel,
        normId,
        options,
        isPreset:
          normLabel === 'preset' ||
          normLabel === 'graph' ||
          normId.includes('preset')
      });
    }

    if (playbackRowEl) {
      for (const inp of safeQueryAll(playbackRowEl, 'input')) {
        const type = String(inp.type || inp.getAttribute?.('type') || '').toLowerCase();
        if (type !== 'checkbox') continue;
        const label = getElementLabelText(inp, playbackRowEl);
        const normLabel = normalizeToken(label);
        if (normLabel === 'stepbystep' || normLabel === 'autofit') continue;
        viewCheckboxes.push({
          el: inp,
          id: inp.id || '',
          label,
          normLabel
        });
      }
      for (const sel of safeQueryAll(playbackRowEl, 'select')) {
        const label = getElementLabelText(sel, playbackRowEl);
        const id = sel.id || '';
        viewSelects.push({
          el: sel,
          id,
          label,
          normLabel: normalizeToken(label),
          normId: normalizeToken(id),
          options: getSelectOptions(sel)
        });
      }
    }

    return { buttons, inputs, selects, checkboxes, viewCheckboxes, viewSelects };
  }

  function dispatchControlEvent(el, eventName) {
    if (!el) return;
    if (typeof el.dispatchEvent === 'function') {
      try {
        if (typeof root.Event === 'function') {
          el.dispatchEvent(new root.Event(eventName, { bubbles: true }));
          return;
        }
      } catch {
        // Fallback for fake DOM
      }
      try {
        el.dispatchEvent({ type: eventName, bubbles: true, target: el });
        return;
      } catch {
        // ignore
      }
    }
    const listeners = el._listeners?.[eventName] || [];
    for (const fn of listeners) fn({ type: eventName, target: el });
  }

  function setSelectValue(selEntry, rawVal) {
    if (!selEntry || rawVal === undefined || rawVal === null) return false;
    const opts = getSelectOptions(selEntry.el);
    if (!opts.length) return false;
    const targetStr = String(rawVal).trim();
    const targetNorm = normalizeToken(targetStr);
    const targetNum = /^-?\d+(\.\d+)?$/.test(targetStr) ? parseFloat(targetStr) : NaN;

    let match =
      opts.find(o => o.value === targetStr) ||
      opts.find(o => o.value.toLowerCase() === targetStr.toLowerCase()) ||
      opts.find(o => normalizeToken(o.value) === targetNorm);

    if (!match && Number.isFinite(targetNum)) {
      match = opts.find(o => {
        const n = parseFloat(o.value);
        return Number.isFinite(n) && Math.abs(n - targetNum) < 1e-6;
      });
    }
    if (!match) {
      match =
        opts.find(o => o.label.toLowerCase() === targetStr.toLowerCase()) ||
        opts.find(o => normalizeToken(o.label) === targetNorm);
    }
    if (!match && targetNorm.length >= 2) {
      match =
        opts.find(o => normalizeToken(o.label).includes(targetNorm)) ||
        opts.find(o => normalizeToken(o.value).includes(targetNorm));
    }
    if (!match && /^\d+$/.test(targetStr)) {
      const idx = parseInt(targetStr, 10);
      if (idx >= 0 && idx < opts.length) match = opts[idx];
    }
    if (!match) return false;

    const el = selEntry.el;
    el.value = match.value;
    dispatchControlEvent(el, 'change');
    return true;
  }

  function setCheckboxValue(cbEntry, boolVal) {
    if (!cbEntry) return false;
    const next = Boolean(boolVal);
    if (Boolean(cbEntry.el.checked) !== next) {
      cbEntry.el.checked = next;
      dispatchControlEvent(cbEntry.el, 'change');
    }
    return true;
  }

  function findConfigSelect(controls, canonicalKey) {
    const matchers = {
      cap: s => s.normLabel === 'cap' || s.normLabel === 'capacity' || s.normId.includes('cap'),
      alpha: s =>
        s.normLabel.includes('maxa') ||
        s.normLabel.includes('load') ||
        s.normLabel === 'alpha' ||
        s.normLabel === 'lf' ||
        s.normId.includes('load') ||
        s.normId.includes('lf'),
      delMode: s => s.normLabel === 'del' || s.normLabel.includes('delete') || s.normId.includes('del'),
      order: s => s.normLabel === 'order' || s.normId.includes('order'),
      k: s => s.normLabel === 'k' || s.normId.includes('cap'),
      n: s => s.normLabel === 'n' || s.normLabel === 'size' || s.normId.includes('size'),
      strategy: s => s.normLabel === 'union' || s.normLabel.includes('strategy') || s.normId.includes('strategy') || s.normId.includes('union'),
      dir: s => s.normLabel === 'type' || s.normLabel === 'mode' || s.normId.includes('mode') || s.normId.includes('dir'),
      method: s => s.normLabel === 'method' || s.normId.includes('method'),
      src: s => s.normLabel === 'source' || s.normLabel === 'start' || s.normId.includes('source') || s.normId.includes('start'),
      dst: s => s.normLabel === 'dest' || s.normLabel === 'target' || s.normId.includes('dest'),
      p: s => s.normLabel === 'p' || s.normId.includes('prob'),
      h: s => s.normLabel === 'h' || s.normId.includes('height'),
      setOp: s => s.normLabel === 'op' || s.normId.includes('setop'),
      container: s => s.normLabel === 'container' || s.normId.includes('container')
    };
    const fn = matchers[canonicalKey];
    if (!fn) return null;
    return controls.selects.find(s => !s.isPreset && fn(s)) || null;
  }

  function findConfigCheckbox(controls, canonicalKey) {
    if (canonicalKey === 'compress') {
      return controls.checkboxes.find(c => c.normLabel.includes('compress')) || null;
    }
    return null;
  }

  function findButtonByCandidates(controls, candidates) {
    for (const cand of candidates) {
      const nc = normalizeToken(cand);
      const exact = controls.buttons.find(b => b.normLabel === nc);
      if (exact) return exact;
    }
    for (const cand of candidates) {
      const nc = normalizeToken(cand);
      if (nc.length < 3) continue;
      const prefix = controls.buttons.find(b => b.normLabel.startsWith(nc));
      if (prefix) return prefix;
    }
    return null;
  }

  function findButtonSmart(controls, normName) {
    const aliases = {
      ins: ['insert', 'enqueue', 'push', 'append', 'add'],
      insert: ['insert', 'enqueue', 'push', 'append', 'add'],
      put: ['insert', 'put', 'set', 'add'],
      add: ['insert', 'add', 'enqueue', 'push', 'append'],
      del: ['delete', 'remove', 'dequeue', 'pop'],
      delete: ['delete', 'remove', 'dequeue', 'pop'],
      rem: ['delete', 'remove', 'dequeue', 'pop'],
      remove: ['delete', 'remove', 'dequeue', 'pop'],
      search: ['search', 'contains', 'find', 'get', 'has', 'member'],
      find: ['findx', 'find', 'search', 'contains', 'get'],
      findx: ['findx', 'find'],
      contains: ['contains', 'search', 'find'],
      get: ['get', 'search', 'find'],
      occ: ['occurrences'],
      occurrences: ['occurrences'],
      valueof: ['valueof'],
      val: ['valueof'],
      isdefinedat: ['isdefinedat'],
      def: ['isdefinedat'],
      push: ['push', 'insertfront', 'prepend'],
      pop: ['pop', 'deletefront'],
      enq: ['enqueue', 'insertend', 'append', 'push'],
      enqueue: ['enqueue', 'insertend', 'append', 'push'],
      deq: ['dequeue', 'deletefront', 'pop'],
      dequeue: ['dequeue', 'deletefront', 'pop'],
      delmin: ['deletemin', 'dequeue', 'extractmin'],
      deletemin: ['deletemin', 'dequeue', 'extractmin'],
      extractmin: ['deletemin', 'extractmin', 'dequeue'],
      delmax: ['deletemax', 'extractmax'],
      deletemax: ['deletemax', 'extractmax'],
      min: ['minimum', 'min', 'first'],
      minimum: ['minimum', 'min', 'first'],
      max: ['maximum', 'max', 'last'],
      maximum: ['maximum', 'max', 'last'],
      top: ['top', 'first', 'peek', 'front'],
      peek: ['top', 'first', 'peek', 'front'],
      first: ['first', 'top', 'front'],
      last: ['last', 'back', 'rear'],
      append: ['append', 'insertend', 'addlast', 'enqueue'],
      prepend: ['prepend', 'insertfront', 'addfirst', 'push'],
      insertfront: ['insertfront', 'prepend'],
      insertend: ['insertend', 'append'],
      insertinorder: ['insertinorder', 'sortedinsert'],
      sortedinsert: ['sortedinsert', 'insertinorder'],
      sortedins: ['sortedinsert', 'insertinorder'],
      insafter: ['insertafter'],
      insbefore: ['insertbefore'],
      set: ['set', 'update'],
      clearbit: ['clear'],
      flip: ['flip', 'toggle'],
      setb: ['setb'],
      clear: ['clear', 'clearall', 'deleteall', 'reset'],
      reset: ['reset', 'clear'],
      rand: ['random', 'buildrandom'],
      random: ['random', 'buildrandom'],
      build: ['buildheap', 'buildbottomup', 'build', 'heapify'],
      buildheap: ['buildheap', 'buildbottomup', 'build'],
      merge: ['merge'],
      rehash: ['rehash'],
      iter: ['iterate', 'iterator'],
      iterate: ['iterate', 'iterator'],
      iterator: ['iterator', 'iterate'],
      inorder: ['inordersorted', 'inordernodes', 'inorder'],
      preorder: ['preordernodes', 'preorder'],
      postorder: ['postorder'],
      bfs: ['levelorderbfs', 'levelorder', 'level', 'bftqueue', 'bft'],
      level: ['levelorderbfs', 'levelorder', 'level'],
      levelorder: ['levelorderbfs', 'levelorder', 'level'],
      dft: ['dftstack', 'dft', 'rundft'],
      bft: ['bftqueue', 'bft', 'runbft'],
      startswith: ['startswith', 'prefix'],
      prefix: ['startswith', 'prefix'],
      longest: ['longest'],
      range: ['range'],
      split: ['split'],
      size: ['size', 'length', 'count'],
      len: ['length', 'size'],
      length: ['length', 'size'],
      isempty: ['isempty', 'empty'],
      empty: ['empty', 'isempty'],
      addv: ['addvertex'],
      addvertex: ['addvertex'],
      delv: ['deletevertex'],
      deletevertex: ['deletevertex'],
      adde: ['addedge', 'adddiedge'],
      addedge: ['addedge', 'adddiedge'],
      adddiedge: ['adddiedge', 'addedge'],
      dele: ['deleteedge', 'deletediedge'],
      deleteedge: ['deleteedge', 'deletediedge'],
      deletediedge: ['deletediedge', 'deleteedge'],
      succ: ['successors', 'neighbors'],
      successors: ['successors', 'neighbors'],
      neighbors: ['neighbors', 'successors'],
      pred: ['predecessors'],
      predecessors: ['predecessors'],
      outdeg: ['outdegree'],
      outdegree: ['outdegree'],
      indeg: ['indegree'],
      indegree: ['indegree'],
      deg: ['degree'],
      degree: ['degree'],
      union: ['union'],
      inter: ['intersection', 'intersect'],
      intersect: ['intersection', 'intersect'],
      intersection: ['intersection', 'intersect'],
      diff: ['difference', 'diff'],
      difference: ['difference', 'diff'],
      run: [
        'rundft',
        'runbft',
        'rundijkstra',
        'runprim',
        'runkruskal',
        'check2color',
        'checkforest',
        'findcycle',
        'runkahn',
        'run'
      ],
      path: ['pathto', 'paths', 'path'],
      pathto: ['pathto', 'paths'],
      paths: ['paths', 'pathto']
    };

    const candidates = aliases[normName] || [normName];
    const hit = findButtonByCandidates(controls, candidates);
    if (hit) return hit;

    // Fallback: direct normalized match on button label
    return (
      controls.buttons.find(b => b.normLabel === normName) ||
      (normName.length >= 3 ? controls.buttons.find(b => b.normLabel.startsWith(normName)) : null) ||
      null
    );
  }

  function findInputByRole(controls, roles) {
    for (const role of roles) {
      const nr = normalizeToken(role);
      const hit =
        controls.inputs.find(i => i.normLabel === nr) ||
        controls.inputs.find(i => normalizeToken(i.id).includes(nr));
      if (hit) return hit;
    }
    return null;
  }

  function clearInputs(controls) {
    for (const inp of controls.inputs) {
      inp.el.value = '';
    }
  }

  function fillInputsForCommand(controls, cmd) {
    const args = cmd.args || [];
    if (!args.length) return;
    const norm = cmd.normName;

    // Graph vertex/edge commands
    if (
      norm === 'adde' || norm === 'addedge' || norm === 'adddiedge' ||
      norm === 'dele' || norm === 'deledge' || norm === 'deleteedge' || norm === 'deldiedge' || norm === 'deletediedge'
    ) {
      const u = findInputByRole(controls, ['u', 'from', 'src']);
      const v = findInputByRole(controls, ['v', 'to', 'dst']);
      const w = findInputByRole(controls, ['w', 'weight']);
      if (u && args[0] !== undefined) u.el.value = args[0];
      if (v && args[1] !== undefined) v.el.value = args[1];
      if (w && args[2] !== undefined) w.el.value = args[2];
      return;
    }
    if (
      norm === 'addv' || norm === 'addvertex' ||
      norm === 'delv' || norm === 'delvertex' || norm === 'deletevertex' ||
      norm === 'succ' || norm === 'successors' || norm === 'neighbors' ||
      norm === 'pred' || norm === 'predecessors' ||
      norm === 'deg' || norm === 'degree' ||
      norm === 'indeg' || norm === 'indegree' ||
      norm === 'outdeg' || norm === 'outdegree'
    ) {
      const u = findInputByRole(controls, ['u', 'vertex']) || controls.inputs[0];
      if (u) u.el.value = args[0];
      return;
    }

    // Union-Find commands
    if (norm === 'union') {
      const x = findInputByRole(controls, ['x']);
      const y = findInputByRole(controls, ['y']);
      if (x && y && args.length >= 2) {
        x.el.value = args[0];
        y.el.value = args[1];
        return;
      }
      const other = findInputByRole(controls, ['otherset', 'other', 'b']);
      if (other) {
        other.el.value = args.join(', ');
        return;
      }
    }
    if (norm === 'inter' || norm === 'intersect' || norm === 'intersection' || norm === 'diff' || norm === 'difference' || norm === 'setb') {
      const other = findInputByRole(controls, ['otherset', 'other', 'b']) || controls.inputs[1] || controls.inputs[0];
      if (other) other.el.value = args.join(', ');
      return;
    }
    if (norm === 'find' || norm === 'findx') {
      const x = findInputByRole(controls, ['x']) || controls.inputs[0];
      if (x) x.el.value = args[0];
      return;
    }

    // BitSet commands
    if (norm === 'setbit' || norm === 'clearbit' || norm === 'flip') {
      const x = findInputByRole(controls, ['x']) || controls.inputs[0];
      if (x) x.el.value = args[0];
      return;
    }

    // Range query (from, to)
    if (norm === 'range' && args.length >= 2) {
      if (controls.inputs.length >= 2) {
        controls.inputs[0].el.value = args[0];
        controls.inputs[1].el.value = args[1];
        return;
      }
    }

    // Song / Playlist commands (target song + new song)
    if ((norm === 'insafter' || norm === 'insbefore' || norm === 'insertafter' || norm === 'insertbefore') && args.length >= 2) {
      const song = findInputByRole(controls, ['song', 'value']) || controls.inputs[0];
      const target = findInputByRole(controls, ['target']) || controls.inputs[1];
      if (song) song.el.value = args[0];
      if (target) target.el.value = args[1];
      return;
    }

    // Task scheduler (id, name, quantum)
    const idInp = findInputByRole(controls, ['id']);
    const nameInp = findInputByRole(controls, ['name']);
    const qInp = findInputByRole(controls, ['quantum']);
    if (idInp && nameInp && qInp && (norm === 'ins' || norm === 'insert' || norm === 'add' || norm === 'enq' || norm === 'enqueue')) {
      if (args[0] !== undefined) idInp.el.value = args[0];
      if (args[1] !== undefined) nameInp.el.value = args[1];
      if (args[2] !== undefined) qInp.el.value = args[2];
      return;
    }

    // Dictionary (key + value inputs)
    const keyInp = findInputByRole(controls, ['key']);
    const valInp = findInputByRole(controls, ['value', 'val']);
    if (keyInp && valInp && (norm === 'ins' || norm === 'insert' || norm === 'put' || norm === 'add')) {
      if (args.length >= 2) {
        keyInp.el.value = args[0];
        valInp.el.value = args[1];
        return;
      }
      keyInp.el.value = args[0];
      return;
    }

    // Index-based list apps (index + value inputs)
    const idxInp = findInputByRole(controls, ['index', 'idx']);
    if (idxInp && valInp) {
      if (norm === 'get' || norm === 'del' || norm === 'delete' || norm === 'remove' || norm === 'rem') {
        idxInp.el.value = args[0];
        return;
      }
      if (args.length >= 2 && (norm === 'ins' || norm === 'insert' || norm === 'set' || norm === 'add')) {
        idxInp.el.value = args[0];
        valInp.el.value = args[1];
        return;
      }
      if (args.length === 1 && (norm === 'append' || norm === 'prepend' || norm === 'ins' || norm === 'insert' || norm === 'push' || norm === 'enq' || norm === 'enqueue' || norm === 'sortedins' || norm === 'sortedinsert')) {
        valInp.el.value = args[0];
        return;
      }
    }

    // Generic multi-input mapping
    if (args.length >= 2 && controls.inputs.length >= 2) {
      for (let i = 0; i < Math.min(args.length, controls.inputs.length); i++) {
        controls.inputs[i].el.value = args[i];
      }
      return;
    }

    // Single input fallback
    const primary = controls.inputs[0];
    if (!primary) return;
    if (args.length === 1) {
      primary.el.value = args[0];
    } else if (primary.placeholder && primary.placeholder.includes(':')) {
      // e.g. dictKeyList single input accepting "k:v"
      primary.el.value = args.join(':');
    } else {
      primary.el.value = args.join(', ');
    }
  }

  function applyConfigParam(controls, canonicalKey, value) {
    if (canonicalKey === 'compress') {
      const cb = findConfigCheckbox(controls, 'compress');
      return setCheckboxValue(cb, parseBooleanFlag(value));
    }
    const sel = findConfigSelect(controls, canonicalKey);
    if (sel) return setSelectValue(sel, value);
    // Fallback: try direct capacity input (e.g. array-backed apps with Cap input)
    if (canonicalKey === 'cap') {
      const capInp = findInputByRole(controls, ['cap', 'capacity']);
      if (capInp) {
        capInp.el.value = String(value);
        const resizeBtn = findButtonByCandidates(controls, ['create', 'resize', 'setcap', 'new', 'init']);
        if (resizeBtn) {
          resizeBtn.el.click();
          return true;
        }
      }
    }
    return false;
  }

  function applyViewEntry(controls, session, entry) {
    const normKey = normalizeToken(entry.key);
    // Match playback view checkboxes first
    const cb = controls.viewCheckboxes.find(
      c =>
        c.normLabel === normKey ||
        normalizeToken(c.id) === normKey ||
        normalizeToken(c.id) === `viewopt${normKey}` ||
        c.normLabel.includes(normKey)
    );
    if (cb) {
      return setCheckboxValue(cb, Boolean(entry.value));
    }
    const sel = controls.viewSelects.find(
      s =>
        s.normLabel === normKey ||
        s.normId === normKey ||
        s.normId === `viewopt${normKey}` ||
        s.normLabel.includes(normKey)
    );
    if (sel) {
      return setSelectValue(sel, entry.value);
    }
    if (session?.updateViewOption && typeof session.getSnapshot === 'function') {
      const opts = session.getSnapshot().viewOpts || {};
      const matchedKey = Object.keys(opts).find(k => normalizeToken(k) === normKey);
      if (matchedKey) {
        session.updateViewOption({ [matchedKey]: entry.value }, true);
        return true;
      }
    }
    return false;
  }

  function dispatchScriptCommand(ctx, cmd) {
    return withInternalDispatch(() => {
      if (!cmd) return { ok: false, message: 'Empty command.' };

      // Optional per-app override hook
      if (typeof ctx.appPlugin?.script === 'function') {
        const handled = ctx.appPlugin.script(cmd, ctx);
        if (handled === true || (handled && typeof handled === 'object' && handled.handled)) {
          return { ok: true, message: handled?.message || '' };
        }
      }

      const controls = collectControls(ctx.toolbarEl, ctx.playbackRowEl);
      const norm = cmd.normName;
      const args = cmd.args || [];

      if (norm === 'undo') {
        ctx.session?.undo?.();
        return { ok: true };
      }

      if (norm === 'preset' || norm === 'graph') {
        const presetSel = controls.selects.find(s => s.isPreset);
        if (presetSel && args[0] !== undefined) {
          const ok = setSelectValue(presetSel, args.join(':'));
          return ok
            ? { ok: true }
            : { ok: false, message: `Preset "${args.join(':')}" not found.` };
        }
        return { ok: false, message: 'No preset selector available.' };
      }

      // Graph traversal helpers: run:A or path:A:D
      if (norm === 'run' && args.length >= 1) {
        const srcSel = findConfigSelect(controls, 'src');
        if (srcSel) setSelectValue(srcSel, args[0]);
        if (args[1] !== undefined) {
          const dstSel = findConfigSelect(controls, 'dst');
          if (dstSel) setSelectValue(dstSel, args[1]);
        }
      } else if ((norm === 'path' || norm === 'pathto' || norm === 'paths') && args.length >= 1) {
        if (args.length >= 2) {
          const srcSel = findConfigSelect(controls, 'src');
          const dstSel = findConfigSelect(controls, 'dst');
          if (srcSel) setSelectValue(srcSel, args[0]);
          if (dstSel) setSelectValue(dstSel, args[1]);
        } else {
          const dstSel = findConfigSelect(controls, 'dst');
          if (dstSel) setSelectValue(dstSel, args[0]);
        }
      }

      // Prefer action buttons over query-param config aliases so e.g. del:10 and union:0:1 work as commands
      const btn = findButtonSmart(controls, norm);
      if (!btn) {
        if (CONFIG_KEY_ALIASES[norm]) {
          const canonical = CONFIG_KEY_ALIASES[norm];
          const ok = applyConfigParam(controls, canonical, args[0] ?? '1');
          return ok
            ? { ok: true }
            : { ok: false, message: `Setting "${cmd.name}" is not available in this structure.` };
        }
        return { ok: false, message: `Unknown URL command: "${cmd.name}".` };
      }
      if (btn.el.disabled) {
        return { ok: false, message: `Command "${cmd.name}" is currently disabled.` };
      }

      // Only touch inputs if args were supplied (avoid wiping inputs unnecessarily for e.g. clear/rand)
      if (args.length > 0) {
        clearInputs(controls);
        fillInputsForCommand(controls, cmd);
      }

      btn.el.click();
      return { ok: true };
    });
  }

  function applyInitialConfig(ctx, parsed) {
    if (!parsed) return;
    const controls = collectControls(ctx.toolbarEl, ctx.playbackRowEl);

    if (parsed.playback.theme && typeof ctx.session?.setThemeMode === 'function') {
      ctx.session.setThemeMode(parsed.playback.theme);
    }
    if (parsed.playback.speed !== undefined && typeof ctx.session?.setSpeed === 'function') {
      ctx.session.setSpeed(parsed.playback.speed);
    }
    if (parsed.playback.autoFit !== undefined && typeof ctx.session?.setAutoFit === 'function') {
      ctx.session.setAutoFit(parsed.playback.autoFit);
    }
    if (parsed.playback.step !== undefined && typeof ctx.session?.setStepMode === 'function') {
      ctx.session.setStepMode(parsed.playback.step);
    }

    // View toggles / selects
    for (const entry of parsed.view) {
      applyViewEntry(controls, ctx.session, entry);
    }

    // Preset first (before config overrides that might keep/reset, or hash cap/alpha before empty!)
    if (parsed.preset) {
      const presetSel = controls.selects.find(s => s.isPreset);
      if (presetSel) setSelectValue(presetSel, parsed.preset);
    }

    // Config params (cap, alpha, delMode, order, k, n, strategy, compress, dir, method, src, dst, p, h, setOp)
    for (const [canonicalKey, val] of Object.entries(parsed.config)) {
      applyConfigParam(controls, canonicalKey, val);
    }

    // empty=1 runs Clear instantly after config/preset
    if (parsed.empty) {
      const instantCb = controls.checkboxes.find(c => c.isInstant);
      const prevInstant = instantCb ? Boolean(instantCb.el.checked) : false;
      if (instantCb) setCheckboxValue(instantCb, true);
      const clearBtn = findButtonByCandidates(controls, ['clear', 'clearall', 'deleteall']);
      if (clearBtn && !clearBtn.el.disabled) clearBtn.el.click();
      if (instantCb) setCheckboxValue(instantCb, prevInstant);
    }
  }

  function runDeepLink(ctx, searchStr) {
    const parsed = typeof searchStr === 'string' ? parseDeepLink(searchStr) : searchStr;
    if (!parsed || !parsed.hasParams) return false;

    const controls = collectControls(ctx.toolbarEl, ctx.playbackRowEl);
    const instantCb = controls.checkboxes.find(c => c.isInstant);
    const initialInstant = instantCb ? Boolean(instantCb.el.checked) : false;

    applyInitialConfig(ctx, parsed);

    // Run setup commands instantly
    if (parsed.setup.length > 0) {
      if (instantCb) setCheckboxValue(instantCb, true);
      for (const cmd of parsed.setup) {
        const res = dispatchScriptCommand(ctx, cmd);
        if (!res.ok && res.message) {
          ctx.session?.engineHandle?.setStatus?.(res.message);
        }
      }
      if (instantCb) setCheckboxValue(instantCb, Boolean(parsed.playback.instant ?? initialInstant));
    }

    // Run ops sequentially: animated by default, instant only if &instant=1
    if (parsed.ops.length > 0) {
      const runInstant = Boolean(parsed.playback.instant);
      if (instantCb && runInstant) setCheckboxValue(instantCb, true);
      if (instantCb && parsed.playback.instant === false) setCheckboxValue(instantCb, false);

      if (typeof ctx.session?.startScript === 'function') {
        ctx.session.startScript(
          parsed.ops.map(cmd => ({
            cmd,
            run: () => {
              const res = dispatchScriptCommand(ctx, cmd);
              if (!res.ok && res.message) {
                ctx.session?.engineHandle?.setStatus?.(res.message);
              }
              return res;
            }
          })),
          {
            instant: runInstant,
            onComplete: () => {
              withInternalDispatch(() => {
                if (instantCb && runInstant !== initialInstant && parsed.playback.instant === undefined) {
                  setCheckboxValue(instantCb, initialInstant);
                }
              });
            }
          }
        );
      } else {
        for (const cmd of parsed.ops) {
          dispatchScriptCommand(ctx, cmd);
        }
      }
    } else if (parsed.playback.instant !== undefined && instantCb) {
      withInternalDispatch(() => setCheckboxValue(instantCb, parsed.playback.instant));
    }

    return true;
  }

  function formatOps(ops) {
    return (ops || [])
      .map(op => {
        const args = (op.args || []).filter(a => a !== undefined && a !== null && String(a) !== '');
        if (!args.length) return escapeArg(op.cmd);
        return `${escapeArg(op.cmd)}:${args.map(escapeArg).join(':')}`;
      })
      .join(',');
  }

  function buildDeepLinkUrl(baseUrl, state = {}) {
    const cleanBase = String(baseUrl || '').split('?')[0].split('#')[0];
    const parts = [];
    const pushParam = (k, v) => {
      if (v === undefined || v === null || v === '') return;
      parts.push(`${encodeURIComponent(k)}=${String(v).replace(/ /g, '%20').replace(/&/g, '%26').replace(/#/g, '%23')}`);
    };

    if (state.empty) {
      pushParam('empty', '1');
    } else if (state.preset) {
      pushParam('preset', state.preset);
    }

    if (state.config && typeof state.config === 'object') {
      for (const [canonical, val] of Object.entries(state.config)) {
        if (val === undefined || val === null || val === '') continue;
        const outKey = CONFIG_PARAM_OUTPUT_KEY[canonical] || canonical;
        pushParam(outKey, typeof val === 'boolean' ? (val ? '1' : '0') : String(val));
      }
    }

    if (Array.isArray(state.ops) && state.ops.length > 0) {
      pushParam('ops', formatOps(state.ops));
    }

    if (state.theme && state.theme !== 'light') {
      pushParam('theme', state.theme === 'highContrast' ? 'high-contrast' : state.theme);
    }
    if (state.speed !== undefined && Math.abs(Number(state.speed) - 1) > 1e-6) {
      pushParam('speed', String(state.speed));
    }
    if (state.step) {
      pushParam('step', '1');
    }
    if (state.instant) {
      pushParam('instant', '1');
    }

    return parts.length ? `${cleanBase}?${parts.join('&')}` : cleanBase;
  }

  const BUTTON_TO_CMD = Object.freeze({
    insert: 'ins',
    enqueue: 'enq',
    dequeue: 'deq',
    push: 'push',
    pop: 'pop',
    delete: 'del',
    remove: 'del',
    search: 'search',
    contains: 'contains',
    find: 'find',
    findx: 'find',
    get: 'get',
    occurrences: 'occ',
    valueof: 'valueOf',
    isdefinedat: 'isDefinedAt',
    set: 'set',
    flip: 'flip',
    setb: 'setB',
    deletemin: 'delMin',
    deletemax: 'delMax',
    minimum: 'min',
    min: 'min',
    maximum: 'max',
    max: 'max',
    top: 'top',
    first: 'first',
    last: 'last',
    append: 'append',
    prepend: 'prepend',
    insertfront: 'insertFront',
    insertend: 'insertEnd',
    insertinorder: 'insertInOrder',
    sortedinsert: 'sortedInsert',
    insertafter: 'insAfter',
    insertbefore: 'insBefore',
    rehash: 'rehash',
    merge: 'merge',
    random: 'random',
    buildrandom: 'random',
    buildheap: 'buildHeap',
    buildbottomup: 'build',
    iterate: 'iter',
    iterator: 'iter',
    inorder: 'inOrder',
    range: 'range',
    split: 'split',
    startswith: 'startsWith',
    longest: 'longest',
    addvertex: 'addV',
    deletevertex: 'delV',
    addedge: 'addE',
    adddiedge: 'addE',
    deleteedge: 'delE',
    deletediedge: 'delE',
    successors: 'succ',
    predecessors: 'pred',
    neighbors: 'neighbors',
    outdegree: 'outDeg',
    indegree: 'inDeg',
    degree: 'deg',
    union: 'union',
    intersection: 'inter',
    difference: 'diff',
    rundft: 'run',
    runbft: 'run',
    rundijkstra: 'run',
    runprim: 'run',
    runkruskal: 'run',
    check2color: 'run',
    checkforest: 'run',
    findcycle: 'run',
    runkahn: 'run',
    pathto: 'path',
    paths: 'paths',
    clear: 'clear',
    clearall: 'clear',
    deleteall: 'clear',
    reset: 'reset'
  });

  function readArgsForRecordedButton(controls, normBtn, cmdName) {
    if (cmdName === 'clear' || cmdName === 'reset' || cmdName === 'delMin' || cmdName === 'delMax' || cmdName === 'pop' || cmdName === 'deq' || cmdName === 'min' || cmdName === 'max' || cmdName === 'top' || cmdName === 'first' || cmdName === 'last' || cmdName === 'rehash' || cmdName === 'iter' || cmdName === 'inOrder' || cmdName === 'random' || cmdName === 'buildHeap' || cmdName === 'build' || cmdName === 'merge') {
      return [];
    }
    if (cmdName === 'addE' || cmdName === 'delE') {
      const u = findInputByRole(controls, ['u'])?.el.value?.trim() || '';
      const v = findInputByRole(controls, ['v'])?.el.value?.trim() || '';
      const w = findInputByRole(controls, ['w'])?.el.value?.trim() || '';
      const out = [u, v];
      if (w) out.push(w);
      return out.filter(Boolean);
    }
    if (cmdName === 'addV' || cmdName === 'delV' || cmdName === 'succ' || cmdName === 'pred' || cmdName === 'deg' || cmdName === 'inDeg' || cmdName === 'outDeg' || cmdName === 'neighbors') {
      const u = (findInputByRole(controls, ['u']) || controls.inputs[0])?.el.value?.trim() || '';
      return u ? [u] : [];
    }
    if (cmdName === 'union') {
      const x = findInputByRole(controls, ['x'])?.el.value?.trim();
      const y = findInputByRole(controls, ['y'])?.el.value?.trim();
      if (x && y) return [x, y];
      const other = (findInputByRole(controls, ['otherset', 'other', 'b']) || controls.inputs[0])?.el.value?.trim();
      return other ? [other] : [];
    }
    if (cmdName === 'find') {
      const x = (findInputByRole(controls, ['x']) || controls.inputs[0])?.el.value?.trim();
      return x ? [x] : [];
    }
    if (cmdName === 'ins' || cmdName === 'enq' || cmdName === 'push' || cmdName === 'set') {
      const keyInp = findInputByRole(controls, ['key']);
      const valInp = findInputByRole(controls, ['value', 'val']);
      const idxInp = findInputByRole(controls, ['index', 'idx']);
      if (keyInp && valInp) {
        const k = keyInp.el.value?.trim();
        const v = valInp.el.value?.trim();
        if (k && v) return [k, v];
        return k ? [k] : [];
      }
      if (idxInp && valInp) {
        const idx = idxInp.el.value?.trim();
        const v = valInp.el.value?.trim();
        if (idx && v) return [idx, v];
        if (v) return [v];
        return idx ? [idx] : [];
      }
      const idInp = findInputByRole(controls, ['id']);
      const nameInp = findInputByRole(controls, ['name']);
      const qInp = findInputByRole(controls, ['quantum']);
      if (idInp && nameInp && qInp) {
        return [idInp.el.value?.trim(), nameInp.el.value?.trim(), qInp.el.value?.trim()].filter(Boolean);
      }
    }
    if (cmdName === 'get' || cmdName === 'del') {
      const idxInp = findInputByRole(controls, ['index', 'idx']);
      if (idxInp && idxInp.el.value?.trim()) return [idxInp.el.value.trim()];
    }
    if (cmdName === 'range' && controls.inputs.length >= 2) {
      const a = controls.inputs[0].el.value?.trim();
      const b = controls.inputs[1].el.value?.trim();
      if (a || b) return [a, b].filter(Boolean);
    }
    if ((cmdName === 'insAfter' || cmdName === 'insBefore') && controls.inputs.length >= 2) {
      const song = (findInputByRole(controls, ['song', 'value']) || controls.inputs[0]).el.value?.trim();
      const target = (findInputByRole(controls, ['target']) || controls.inputs[1]).el.value?.trim();
      if (song || target) return [song, target].filter(Boolean);
    }
    const primary = controls.inputs[0]?.el.value?.trim();
    return primary ? [primary] : [];
  }

  function createScriptRecorder({ toolbarEl, playbackRowEl, session, initialParsed = null }) {
    const state = {
      preset: initialParsed?.preset || null,
      empty: Boolean(initialParsed?.empty),
      config: { ...(initialParsed?.config || {}) },
      ops: [
        ...(initialParsed?.setup || []).map(c => ({ cmd: c.name, args: c.args })),
        ...(initialParsed?.ops || []).map(c => ({ cmd: c.name, args: c.args }))
      ]
    };

    const controls = collectControls(toolbarEl, playbackRowEl);

    // Seed initial preset if no URL preset/empty was given
    if (!state.preset && !state.empty) {
      const presetSel = controls.selects.find(s => s.isPreset);
      if (presetSel && presetSel.el.value && presetSel.el.value !== '__custom__') {
        state.preset = presetSel.el.value;
      }
    }

    let suppressRecording = false;
    const withSuppressed = fn => {
      suppressRecording = true;
      try {
        return fn();
      } finally {
        suppressRecording = false;
      }
    };

    const onToolbarClick = e => {
      if (suppressRecording || internalDispatchDepth > 0 || session?.isScriptDispatching?.()) return;
      const target = e.target;
      const btn = target?.closest ? target.closest('button') : target?.tagName === 'BUTTON' ? target : null;
      if (!btn || btn.disabled) return;
      // User clicked manually → cancel any pending URL script queue
      if (session?.isScriptRunning?.()) session.cancelScript?.();

      const label = String(btn.textContent || btn.getAttribute?.('aria-label') || '').trim();
      const normBtn = normalizeToken(label);
      if (normBtn === 'undo') {
        if (state.ops.length > 0) state.ops.pop();
        return;
      }
      const cmdName = BUTTON_TO_CMD[normBtn];
      if (!cmdName) return;

      if (cmdName === 'clear') {
        state.empty = true;
        state.preset = null;
        state.ops = [];
        return;
      }
      const liveControls = collectControls(toolbarEl, playbackRowEl);
      const args = readArgsForRecordedButton(liveControls, normBtn, cmdName);
      if (cmdName === 'run' || cmdName === 'path' || cmdName === 'paths') {
        const srcSel = findConfigSelect(liveControls, 'src');
        if (srcSel?.el.value) state.config.src = srcSel.el.value;
        const dstSel = findConfigSelect(liveControls, 'dst');
        if ((cmdName === 'path' || cmdName === 'paths') && dstSel?.el.value) {
          state.config.dst = dstSel.el.value;
        }
      }
      state.ops.push({ cmd: cmdName, args });
    };

    const onToolbarChange = e => {
      if (suppressRecording || internalDispatchDepth > 0 || session?.isScriptDispatching?.()) return;
      const target = e.target;
      if (!target) return;
      const tag = String(target.tagName || '').toUpperCase();
      if (tag === 'SELECT') {
        const liveControls = collectControls(toolbarEl, playbackRowEl);
        const selEntry = liveControls.selects.find(s => s.el === target);
        if (!selEntry) return;
        if (selEntry.isPreset) {
          if (target.value && target.value !== '__custom__') {
            state.preset = target.value;
            state.empty = false;
            state.ops = [];
          }
          return;
        }
        for (const canonical of Object.keys(CONFIG_PARAM_OUTPUT_KEY)) {
          if (findConfigSelect(liveControls, canonical)?.el === target) {
            state.config[canonical] = target.value;
            if (canonical === 'cap') {
              // Hash capacity change resets table
              state.empty = true;
              state.preset = null;
              state.ops = [];
            }
            break;
          }
        }
      } else if (tag === 'INPUT' && String(target.type || '').toLowerCase() === 'checkbox') {
        const liveControls = collectControls(toolbarEl, playbackRowEl);
        const cb = liveControls.checkboxes.find(c => c.el === target);
        if (cb && cb.normLabel.includes('compress')) {
          state.config.compress = Boolean(target.checked);
        }
      }
    };

    toolbarEl?.addEventListener?.('click', onToolbarClick, true);
    toolbarEl?.addEventListener?.('change', onToolbarChange, true);

    return {
      getState: () => ({
        ...state,
        config: { ...state.config },
        ops: state.ops.map(o => ({ cmd: o.cmd, args: [...(o.args || [])] }))
      }),
      withSuppressed,
      buildUrl(baseUrl) {
        const snap = session?.getSnapshot?.() || {};
        const liveControls = collectControls(toolbarEl, playbackRowEl);
        const instantCb = liveControls.checkboxes.find(c => c.isInstant);
        return buildDeepLinkUrl(baseUrl, {
          preset: state.preset,
          empty: state.empty,
          config: state.config,
          ops: state.ops,
          theme: snap.themeMode,
          speed: snap.speed,
          step: snap.stepMode,
          instant: Boolean(instantCb?.el.checked)
        });
      },
      destroy() {
        toolbarEl?.removeEventListener?.('click', onToolbarClick, true);
        toolbarEl?.removeEventListener?.('change', onToolbarChange, true);
      }
    };
  }

  core.deepLink = Object.freeze({
    parseDeepLink,
    parseOps,
    parseViewParam,
    escapeArg,
    formatOps,
    buildDeepLinkUrl,
    collectControls,
    dispatchScriptCommand,
    applyInitialConfig,
    runDeepLink,
    createScriptRecorder
  });
})(globalThis);
