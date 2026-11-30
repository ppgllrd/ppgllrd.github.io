# AlgoStruct Studio — Zero-Build Multi-Page Architecture & Extension Guide

AlgoStruct Studio is a **pure Vanilla JavaScript + HTML + CSS** multi-page architecture. Every visualizer runs natively in any modern browser with **no Node.js server, no bundler, and no build step required**—opening any `*.html` file directly via `file://` or hosting the directory statically on GitHub Pages works identically.

---

## 1. Directory Structure

```text
/
├── index.html                  # Hub landing page linking all visualizers
├── avl.html                    # Standalone AVL Tree visualizer
├── singly.html                 # Standalone Singly Linked List visualizer
├── playlist.html               # Standalone Doubly Linked PlayList visualizer
├── taskscheduler.html          # Standalone circular TaskScheduler visualizer
├── heap.html                   # Standalone Binary Min-Heap visualizer
├── linkedstack.html            # Standalone Java LinkedStack visualizer
├── linkedqueue.html            # Standalone Java LinkedQueue visualizer
├── linkedlist.html             # Standalone Java LinkedList visualizer
├── clinkedlist.html            # Standalone C LinkedList visualizer
├── carraylist.html             # Standalone C ArrayList visualizer
├── separatechaining.html       # Standalone separate-chaining hash table visualizer
├── sortedlinkedset.html        # Standalone Java SortedLinkedSet visualizer
├── shared/
│   ├── css/
│   │   └── studio.css          # Design tokens, dark/light themes, layout, legend & modal styles
│   └── js/
│       ├── appsCatalog.js      # Central registry (AlgoStruct.CATALOG + registerApp/getApp)
│       ├── bootstrap.js        # Auto-mounts hub (data-page="hub") or app (data-app="<id>")
│       ├── core/
│       │   ├── themes.js               # Canvas light/dark palettes (CORE_THEMES)
│       │   ├── sceneInterpolation.js   # Frame interpolation + bounds merging
│       │   ├── trace.js                # TraceRecorder & C-style PointerTraceBuilder
│       │   └── SceneEngine.js          # Canvas renderer, camera pan/zoom, playback FSM
│       └── ui/
│           ├── icons.js        # Inline SVG icon factory
│           ├── session.js      # Reactive session state, undo stack, theme persistence
│           └── chrome.js       # Header, nav pills, playback bar, status, legend, drawer, modal
└── apps/
    ├── avl/
    │   ├── model.js            # Domain data model + trace emission
    │   ├── layout.js           # Node/structure coordinate solver + getBounds
    │   ├── adapter.js          # SceneCompiler -> visual primitives
    │   ├── descriptor.js       # Title, subtitle, default status, legend items, help text
    │   └── app.js              # Seed builder, toolbar controls, stats, AlgoStruct.registerApp(...)
    ├── singly/ ...
    ├── playlist/ ...
    ├── taskscheduler/ ...
    ├── heap/ ...
    ├── linkedstack/ ...
    ├── linkedqueue/ ...
    ├── linkedlist/ ...
    ├── clinkedlist/ ...
    ├── carraylist/ ...
    ├── separatechaining/ ...
    └── sortedlinkedset/ ...
```

---

## 2. Why Classic Scripts (`<script defer>`) Instead of ES Modules?

- **Browsers block ES module imports (`import ...`) on `file://` URLs** due to CORS restrictions (`null` origin).
- Using classic `<script defer src="shared/...">` tags guarantees strict execution order without a local web server.
- All asset and page links (`shared/...`, `apps/...`, `avl.html`) are **relative paths** (never leading `/`), so deploying to GitHub Pages under a repository subpath like `https://user.github.io/repo/` resolves cleanly.
- Every module wraps itself in an IIFE `(function (root) { ... })(globalThis)` and attaches symbols onto `globalThis.AlgoStruct`:
  - `AlgoStruct.core` (`CORE_THEMES`, `TraceRecorder`, `PointerTraceBuilder`, `Ref`, `UNINITIALIZED`, `SceneEngine`, `interpolateScenes`, `mergeBounds`, `easeInOut`, `lerp`)
  - `AlgoStruct.ui` (`el`, `createBtn`, `createDivider`, `createInstantToggle`, `createLabeledInput`, `flashInputError`, `createIcon`, `createSession`, `mountWorkspace`)
  - `AlgoStruct.domains.<id>` (each domain's model, layout, compiler, and descriptor)
  - `AlgoStruct.CATALOG` and `AlgoStruct.registerApp(id, plugin)`

---

## 3. Core Architecture Contract

### A. Domain Pipeline

1. **Model (`apps/<id>/model.js`)**: Pure data structure operations. Mutates an internal copy or produces an immutable next state while pushing step snapshots (`{ state, meta, text, pause, visualOnly, keepStatus }`) to either `AlgoStruct.core.TraceRecorder` or `AlgoStruct.core.PointerTraceBuilder`.
2. **Layout Engine (`apps/<id>/layout.js`)**:
   - `resolve(snapshot, viewOpts, prevResolved)` → computes coordinates from snapshot metadata and view options.
   - `getBounds(resolved)` → returns `{ minX, minY, maxX, maxY, hasNodes }` for camera auto-fit.
3. **Scene Compiler (`apps/<id>/adapter.js`)**:
   - `handlesInterpolation`: `false` to let `SceneEngine` smoothly interpolate compiled primitives between `snapA` and `snapB`; `true` if the domain interpolates custom geometry (e.g., `singly` interpolating pointer tip coordinates and detour curve amounts).
   - `compile({ snapA, snapB, t, viewOpts, theme, hoveredRecordId })` → returns `{ records, pointers, connectors, dots, overlays, bounds }`.
4. **Descriptor (`apps/<id>/descriptor.js`)**:
   - `{ id, shortLabel, fullTitle, subtitle, drawerTitle, defaultStatus, helpTitle, getLegendItems(viewOpts), helpSections }`.
5. **App Registration (`apps/<id>/app.js`)**:
   - Calls `AlgoStruct.registerApp('<id>', plugin)` with:
     - `descriptor`, `layoutEngine`, `sceneCompiler`
     - `initialViewOpts`, `viewOptionDefs` (rendered automatically in the playback bar)
     - `buildInitial()` → `{ state, snapshots }`
     - `getStats(domainState)` → `{ metaText, rows: [{ label, value }] }`
     - `onUndo(engine, domainState)`
     - `onRecordClick(payload, engine, toolbarApi)` / optional `onRecordRightClick(...)`
     - `createToolbar({ engine, getState })` → returns `{ element, clearInputs?, update({ isBusy, canUndo, domainState }), ...customHelpers }`

---

## 4. How to Add a New Visualizer App (Step-by-Step)

To add a new structure (for example, `stack`):

1. **Create `apps/stack/`** with:
   - `model.js` — Define your data structure & trace operations onto `AlgoStruct.domains.stack`.
   - `layout.js` — Define `StackLayout` (`resolve`, `getBounds`) onto `AlgoStruct.domains.stack`.
   - `adapter.js` — Define `StackSceneCompiler` (`handlesInterpolation`, `compile`) onto `AlgoStruct.domains.stack`.
   - `descriptor.js` — Define `stack.descriptor` (legend items & help modal sections).
   - `app.js` — Call `AlgoStruct.registerApp('stack', { ... })` using `AlgoStruct.ui` helpers (`createLabeledInput`, `createBtn`, `createInstantToggle`, etc.).

2. **Register in `shared/js/appsCatalog.js`**:
   Add an entry to `AlgoStruct.CATALOG`:
   ```js
   {
     id: 'stack',
     href: 'stack.html',
     shortLabel: 'Stack',
     fullTitle: 'Stack · LIFO Linked / Array Implementation',
     subtitle: 'Push, pop, and peek with live stack pointer inspection'
   }
   ```
   All headers (`index.html` and every `*.html` app page) dynamically render navigation links from `AlgoStruct.CATALOG`.

3. **Create `<id>.html` (`stack.html`)** at the repository root:
   ```html
   <!doctype html>
   <html lang="en">
     <head>
       <meta charset="UTF-8" />
       <meta name="viewport" content="width=device-width, initial-scale=1.0" />
       <title>Stack · AlgoStruct Studio</title>
       <link rel="stylesheet" href="shared/css/studio.css" />
       <script defer src="shared/js/core/themes.js"></script>
       <script defer src="shared/js/core/sceneInterpolation.js"></script>
       <script defer src="shared/js/core/trace.js"></script>
       <script defer src="shared/js/core/SceneEngine.js"></script>
       <script defer src="shared/js/ui/icons.js"></script>
       <script defer src="shared/js/ui/session.js"></script>
       <script defer src="shared/js/ui/chrome.js"></script>
       <script defer src="shared/js/appsCatalog.js"></script>
       <script defer src="apps/stack/model.js"></script>
       <script defer src="apps/stack/layout.js"></script>
       <script defer src="apps/stack/adapter.js"></script>
       <script defer src="apps/stack/descriptor.js"></script>
       <script defer src="apps/stack/app.js"></script>
       <script defer src="shared/js/bootstrap.js"></script>
     </head>
     <body class="visualizer-page" data-app="stack">
       <div id="app"></div>
     </body>
   </html>
   ```

4. **Verify**:
   - Open `stack.html` directly in a browser (via `file://` or static server) and check DevTools for zero console/404 errors.
   - Add pure-logic unit tests under `tests/stack.test.mjs` and run `node --test tests/*.test.mjs`.
