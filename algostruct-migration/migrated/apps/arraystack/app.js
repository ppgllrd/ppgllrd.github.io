import { Scene } from '../../core/Scene.js';
import { Timeline } from '../../core/Timeline.js';
import { VisualEngine } from '../../core/VisualEngine.js';
import { THEMES, VISUAL_STANDARD } from '../../core/theme.js';
import { buildArrayStackScene } from './scene.js';

globalThis.AlgoStruct = {
  core: { VISUAL_STANDARD },
  domains: {}
};
await import('./model.js');
const modelApi = globalThis.AlgoStruct.domains.arraystack;
const root = document.querySelector('#app');

root.innerHTML = `
  <header class="topbar">
    <a class="brand" href="../README.md">AlgoStruct</a>
    <div class="app-name"><strong>ArrayStack</strong><span>Contiguous LIFO Stack</span></div>
    <div class="toolbar">
      <label class="field"><span>Value</span><input id="value" aria-label="Value" inputmode="numeric" placeholder="value"></label>
      <label class="field"><span>Initial capacity</span><input id="capacity" aria-label="Initial capacity" type="number" min="1" max="64" value="6"></label>
      <button class="btn emerald" data-action="push" title="Push element onto the top of the stack">Push</button>
      <button class="btn sky" data-action="top" title="Inspect the element at the top of the stack">Top</button>
      <button class="btn rose" data-action="pop" title="Pop the top element off the stack">Pop</button>
      <button class="btn violet" data-action="empty-check" title="Check whether the stack is empty">isEmpty</button>
      <button class="btn violet" data-action="size" title="Show the current number of elements">Size</button>
      <span class="divider"></span>
      <button class="btn amber" data-action="empty" title="Allocate a new empty ArrayStack">Empty</button>
      <button class="btn slate" data-action="clear" title="Clear all elements from the stack">Clear</button>
      <button class="btn amber" data-action="random" title="Generate a random sample ArrayStack">Build Random</button>
      <label class="check"><input id="step-mode" type="checkbox"> Step by step</label>
      <button id="undo" class="btn violet" title="Undo last modification (Ctrl+Z)">Undo</button>
    </div>
  </header>
  <main class="workspace">
    <section class="canvas-panel" aria-label="ArrayStack visualization">
      <div class="canvas-tools">
        <button id="zoom-out" title="Zoom out" aria-label="Zoom out">−</button>
        <button id="zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
        <button id="fit" title="Fit visualization" aria-label="Fit visualization">Fit</button>
        <button id="theme" title="Switch color theme">Dark mode</button>
      </div>
      <canvas id="scene" aria-label="ArrayStack diagram"></canvas>
      <div class="legend" id="legend"></div>
      <div class="tooltip" id="tooltip" hidden></div>
    </section>
    <aside class="sidebar">
      <h2>Stack State</h2>
      <p class="hint">Wheel/Pinch to Zoom, Drag to Pan, Click item to copy value.</p>
      <div class="status" id="status" role="status">Ready. Wheel/Pinch to Zoom, Drag to Pan, Click item to copy value.</div>
      <div class="playback">
        <button id="previous" title="Previous step" aria-label="Previous step">◀|</button>
        <button id="play" title="Play" aria-label="Play">▶</button>
        <button id="next" title="Next step" aria-label="Next step">|▶</button>
        <button id="end" title="Jump to end" aria-label="Jump to end">▶|</button>
        <label class="speed">Speed
          <select id="speed" aria-label="Animation speed">
            <option value="0.5">0.5×</option><option value="1" selected>1×</option>
            <option value="1.5">1.5×</option><option value="2">2×</option>
          </select>
        </label>
      </div>
      <div id="step-count" class="step-count">Ready</div>
      <h3>Metrics</h3>
      <div id="metrics" class="metrics"></div>
      <details>
        <summary>Data Structure</summary>
        <p>ArrayStack stores elements contiguously at indices 0 through size - 1 inside an internal reference array (elements). Index 0 is the bottom of the stack and index size - 1 is the top.</p>
      </details>
      <details>
        <summary>Memory &amp; Lifecycle</summary>
        <p>When size equals elements.length on push, a double-sized array is allocated and active references are copied before writing the new top. Pop and Clear null references so obsolete objects can be collected.</p>
      </details>
      <details>
        <summary>Operations &amp; Complexity</summary>
        <p><b>Push(x)</b> O(1) amortized · <b>Top()</b> O(1) · <b>Pop()</b> O(1) · <b>Clear()</b> O(n)</p>
      </details>
    </aside>
  </main>`;

const canvas = root.querySelector('#scene');
const valueInput = root.querySelector('#value');
const capacityInput = root.querySelector('#capacity');
const status = root.querySelector('#status');
const metrics = root.querySelector('#metrics');
const stepCount = root.querySelector('#step-count');
const undoButton = root.querySelector('#undo');
let themeName = 'light';
let state = modelApi.createSampleState(6);
let currentSnapshot = new modelApi.ArrayStackModel(state).buildIdleSnapshot(
  'the ArrayStack is initialized with sample values.'
);
let currentScene = buildArrayStackScene(currentSnapshot, themeName);
const history = [];
let runningSnapshots = [];
let fitStep = null;
let engine;

const timeline = new Timeline((scene, step) => {
  currentScene = scene;
  engine?.setScene(scene);
  if (step?.snapshot && scene === step.scene) currentSnapshot = step.snapshot;
  if (step?.text) status.textContent = step.text;
  if (step?.fitCamera && step === fitStep) {
    fitStep = null;
    engine?.fit();
  }
}, playback => {
  const busy = playback.playing || playback.waiting ||
    (playback.count > 0 && playback.index < playback.count);
  for (const button of root.querySelectorAll('[data-action]')) button.disabled = busy;
  undoButton.disabled = busy || history.length === 0;
  stepCount.textContent = playback.count
    ? `Step ${playback.index} of ${playback.count}${playback.waiting ? ' · paused' : ''}`
    : 'Ready';
  root.querySelector('#play').textContent = playback.playing ? 'Ⅱ' : '▶';
  root.querySelector('#play').setAttribute('aria-label', playback.playing ? 'Pause' : 'Play');
}, (from, to, progress, options) =>
  engine ? engine.interpolate(from, to, progress, options) : Scene.interpolate(from, to, progress, options));

engine = new VisualEngine(canvas, {
  theme: THEMES[themeName],
  legendHeight: 44,
  legendBounds: { minX: 12, minY: 12, maxX: 236, maxY: 143 },
  tooltipElement: root.querySelector('#tooltip'),
  onClick(object) {
    const payload = object.payload;
    if (!payload || payload.v == null) return;
    valueInput.value = String(payload.v);
    status.textContent = `Copied value ${payload.v} from index ${payload.i}.`;
  }
});
engine.setScene(currentScene);
engine.fit();

function renderMetrics() {
  const values = state.values ?? [];
  const top = values.length ? values.at(-1) : null;
  const rows = [
    ['Elements (bottom → top)', values.length ? `[${values.join(', ')}]` : 'empty'],
    ['Size', String(values.length)],
    ['Capacity', String(state.capacity)],
    ['Top', top === null ? 'empty' : String(top)]
  ];
  metrics.replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'metric-row';
    const name = document.createElement('span');
    name.textContent = label;
    const result = document.createElement('strong');
    result.textContent = value;
    row.append(name, result);
    return row;
  }));
}

function renderLegend() {
  const items = [
    ['stack reference', 'HANDLE_BG'], ['elements[] reference slot', 'NODE_PTR_BG'],
    ['object value / size', 'NODE_VAL_BG'], ['active reference arrow', 'PTR_BLUE'],
    ['top() read highlight', 'GREEN'], ['unreachable object (GC)', 'RED']
  ];
  const legend = root.querySelector('#legend');
  legend.replaceChildren(...items.map(([label, color]) => {
    const item = document.createElement('span');
    item.className = 'legend-item';
    const swatch = document.createElement('i');
    swatch.style.backgroundColor = THEMES[themeName][color];
    item.append(swatch, document.createTextNode(label));
    return item;
  }));
}

function setIdle(message = 'Ready.') {
  runningSnapshots = [];
  const snap = new modelApi.ArrayStackModel(state).buildIdleSnapshot(message);
  currentSnapshot = snap;
  currentScene = buildArrayStackScene(snap, themeName);
  timeline.setSteps([], currentScene);
  engine.setScene(currentScene);
  status.textContent = message;
  renderMetrics();
  undoButton.disabled = history.length === 0;
}

function runOperation(result, { recordHistory = false, logText = '' } = {}) {
  if (recordHistory) history.push(modelApi.cloneDomainState(state));
  state = result.nextState;
  runningSnapshots = result.snapshots;
  const steps = result.snapshots.map(snapshot => ({
    scene: buildArrayStackScene(snapshot, themeName),
    snapshot,
    pause: snapshot.pause,
    text: snapshot.text,
    fitCamera: snapshot.shouldFit,
    discreteAt: 0.5
  }));
  timeline.setSteps(steps, currentScene);
  fitStep = steps.find(step => step.fitCamera) ?? null;
  timeline.play();
  if (logText) status.textContent = logText;
  renderMetrics();
  undoButton.disabled = history.length === 0;
}

function readCapacity() {
  const raw = capacityInput.value.trim();
  const capacity = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isInteger(capacity) || capacity < 1 || capacity > 64) {
    status.textContent = 'Capacity must be between 1 and 64.';
    capacityInput.focus();
    return null;
  }
  return capacity;
}

function readValue() {
  const raw = valueInput.value.trim();
  const value = Number(raw);
  if (!/^-?\d+$/.test(raw) || !Number.isInteger(value)) {
    status.textContent = 'Please enter a valid integer value.';
    valueInput.focus();
    return null;
  }
  if (value < -9999 || value > 99999) {
    status.textContent = 'Value must be between -9999 and 99999.';
    valueInput.focus();
    return null;
  }
  return value;
}

function act(name) {
  if (timeline.playing || timeline.progress < 1 || timeline.waiting) return;
  const model = new modelApi.ArrayStackModel(state);
  let result, options = {};
  if (name === 'push') {
    const value = readValue();
    if (value === null) return;
    result = model.push(value);
    options = { recordHistory: true, logText: `Push(${value})` };
    valueInput.value = '';
  } else if (name === 'pop') {
    result = model.pop();
    options = { recordHistory: (state.values ?? []).length > 0, logText: 'Pop()' };
  } else if (name === 'top') {
    result = model.top();
    options.logText = 'Top()';
  } else if (name === 'empty-check') {
    result = model.isEmpty();
    options.logText = 'isEmpty()';
  } else if (name === 'size') {
    result = model.sizeOp();
    options.logText = 'Size()';
  } else if (name === 'clear') {
    result = model.clear();
    options = { recordHistory: (state.values ?? []).length > 0, logText: 'Clear()' };
  } else if (name === 'empty' || name === 'random') {
    const capacity = readCapacity();
    if (capacity === null) return;
    const before = modelApi.cloneDomainState(state);
    const nextState = name === 'empty'
      ? modelApi.createEmptyState(capacity)
      : modelApi.createRandomState(capacity);
    history.push(before);
    state = nextState;
    if (name === 'empty') {
      status.textContent = `A new empty ArrayStack has been allocated with capacity ${capacity}.`;
    } else {
      status.textContent = 'A random sample ArrayStack has been generated.';
    }
    runningSnapshots = [];
    currentSnapshot = new modelApi.ArrayStackModel(state).buildIdleSnapshot(status.textContent);
    currentScene = buildArrayStackScene(currentSnapshot, themeName);
    timeline.setSteps([], currentScene);
    engine.setScene(currentScene);
    renderMetrics();
    undoButton.disabled = history.length === 0;
    status.textContent = name === 'empty'
      ? `Empty(cap=${capacity})`
      : `Build Random [${state.values.join(', ')}]`;
    return;
  }
  if (!result) return;
  runOperation(result, options);
}

root.querySelector('.toolbar').addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button) act(button.dataset.action);
});
valueInput.addEventListener('keydown', event => { if (event.key === 'Enter') act('push'); });
capacityInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') act('empty');
});
undoButton.addEventListener('click', () => {
  if (timeline.playing || timeline.waiting || history.length === 0) return;
  state = history.pop();
  setIdle('The previous ArrayStack state has been restored.');
});
root.querySelector('#step-mode').addEventListener('change', event => timeline.setStepMode(event.target.checked));
root.querySelector('#play').addEventListener('click', () => timeline.playing ? timeline.pause() : timeline.play());
root.querySelector('#next').addEventListener('click', () => timeline.stepForward());
root.querySelector('#previous').addEventListener('click', () => timeline.stepBackward());
root.querySelector('#end').addEventListener('click', () => timeline.jumpToEnd());
root.querySelector('#speed').addEventListener('change', event => timeline.setSpeed(Number(event.target.value)));
root.querySelector('#zoom-in').addEventListener('click', () => engine.zoomBy(1.2));
root.querySelector('#zoom-out').addEventListener('click', () => engine.zoomBy(1 / 1.2));
root.querySelector('#fit').addEventListener('click', () => engine.fit());
root.querySelector('#theme').addEventListener('click', event => {
  themeName = themeName === 'light' ? 'dark' : 'light';
  document.body.classList.toggle('dark', themeName === 'dark');
  engine.theme = THEMES[themeName];
  event.currentTarget.textContent = themeName === 'light' ? 'Dark mode' : 'Light mode';
  renderLegend();
  if (runningSnapshots.length) {
    const activeIndex = Math.max(0, timeline.index - 1);
    currentSnapshot = runningSnapshots[activeIndex] ?? currentSnapshot;
    const remaining = runningSnapshots.slice(timeline.index);
    const steps = remaining.map(snapshot => ({
      scene: buildArrayStackScene(snapshot, themeName), pause: snapshot.pause,
      snapshot, text: snapshot.text, fitCamera: snapshot.shouldFit
    }));
    timeline.setSteps(steps, buildArrayStackScene(currentSnapshot, themeName));
    if (steps.length) timeline.play();
    else {
      currentScene = buildArrayStackScene(currentSnapshot, themeName);
      engine.setScene(currentScene);
    }
  } else {
    currentScene = buildArrayStackScene(currentSnapshot, themeName);
    engine.setScene(currentScene);
  }
});
window.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    undoButton.click();
  }
});

let lastFrame = 0;
function animate(now) {
  if (now - lastFrame >= 16) {
    timeline.tick(now);
    engine.render();
    lastFrame = now;
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
renderMetrics();
renderLegend();
undoButton.disabled = true;

export { act, engine, state, timeline };
