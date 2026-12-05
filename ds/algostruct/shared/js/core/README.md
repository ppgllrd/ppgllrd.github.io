# AlgoStruct Core JavaScript Modules

This directory contains browser-side infrastructure shared by the algorithm visualizations.
Modules use the global `AlgoStruct.core` namespace and expose plain JavaScript objects and classes
so applications can run them without a module bundler.

## Module map

| File | Responsibility |
| --- | --- |
| `SceneEngine.js` | Canvas lifecycle, snapshots, animation, playback controls, camera, mouse/touch input, hover, and drawing. |
| `arrayCommon.js` | Array interpolation, semantic colors, reference arrows, scene bounds, and pointer-pill construction. |
| `cListPort.js` | Adapts a circular-list domain into layout, snapshot resolution, and scene compilation contracts. |
| `linkedJavaCommon.js` | Shared Java-style linked-list constants, node layout, snapshot cloning, and scene interpolation. |
| `linkedJavaPort.js` | Shared layout/snapshot/undo adapter for Java-style linked structures. |
| `sceneInterpolation.js` | Camera policies, easing, bounds merging, connector interpolation, and complete scene interpolation. |
| `semanticScene.js` | Declarative scene compilation plus interpolation of linked nodes and pointer variables. |
| `themes.js` | Immutable light/dark canvas palettes and CSS custom-property injection. |
| `trace.js` | Deterministic trace snapshots, seed generation, pointer references, and mutation/highlight recording. |
| `visualPrimitives.js` | Low-level scene primitives: cells, labels, arrows, dots, pointers, flashes, and scene canvases. |
| `visualComponents.js` | Reusable array, structure, linked-node, hash-table, and tree component builders. |

## Core namespaces and public structures

The modules attach APIs to `globalThis.AlgoStruct.core`. `visualPrimitives.js` and
`visualComponents.js` also expose their APIs through `AlgoStruct.visual`.

### SceneEngine

`core.SceneEngine` renders a sequence of resolved snapshots.

- `SceneEngine(canvas, config)` initializes a 2D canvas and requires `config.layoutEngine`,
  `config.sceneCompiler`, and optionally `config.theme`, `config.viewOpts`, and `config.callbacks`.
- `snapshots` is an ordered array of resolved scene snapshots.
- `camera` contains the current and target `scale`, `x`, and `y` values.
- `state` is the playback state; `stepMode` and `isPaused` control manual playback.
- `setPlugin()`, `setTheme()`, `setSpeed()`, `setStepMode()`, and `setViewOptions()` update engine configuration.
- `enqueueOperation()`, `reset()`, `togglePause()`, `stepForward()`, `stepBackward()`, and
  `skipToEnd()` control playback.

### Trace and snapshots

`core.TraceRecorder` records one state transition at a time:

- `emit(state, options)` appends a snapshot.
- `step(state, text, options)` records a normal execution step.
- `transition(state, text, options)` records a transition step.
- `pushSnapshot(snapshot)` adds an already-normalized snapshot.
- `toSnapshots(mapper)` returns the recorder's snapshots, optionally mapped.

A snapshot contains the execution `state`, display `text`, normalized `pause` duration, `meta`,
and optional visual fields such as status, highlights, pointers, and nodes.
`createStepSnapshot()` builds the canonical structure and `normalizeStepSnapshot()` fills defaults
and validates it.

`core.Ref` represents a named pointer/reference target. `core.PointerTraceBuilder` extends
`TraceRecorder` and provides node allocation, pointer declaration, scopes, assignments, highlights,
and flash operations.

### Linked structures

`core.linkedJava.LinkedJavaRecorder` and `core.linkedJava.LinkedJavaLayout` represent and position
Java-style linked-list snapshots.

The scene shape commonly includes:

- `nodes`: node objects with stable IDs, positions, values, and visual metadata.
- `ptrs`: pointer variables that target a node or the uninitialized sentinel.
- `pnode`: package-level pointer information.
- `iterator`: iterator label and target information.
- `bounds`: the horizontal and vertical scene bounds used by the camera.

`core.linkedJavaPort.layout()`, `snapshots()`, `idle()`, `randomState()`, and `undo()` implement
the standard linked-structure adapter workflow.

### Semantic scenes

A scene canvas is created with `core.createSceneCanvas(options)`. The returned builder supports
`addRecord()`, `addPointer()`, `addConnector()`, `addBackConnector()`, `addDot()`, `addOverlay()`,
and `build()` to construct records, relationships, and visual overlays.

The canonical low-level scene collections are:

- `records`: interactive entities displayed in the scene.
- `pointers`: pointer variables and named reference arrows.
- `connectors` / `backConnectors`: forward and reverse relationships.
- `dots`: arrow endpoints and custom circle targets.
- `overlays`: text or animation overlays.
- `guides` / `bounds`: layout aids and camera boundaries.

`core.visualPrimitives` contains primitive factories for these structures.
`core.visualComponents` contains higher-level factories for arrays, hash boxes, linked nodes,
search callouts, tree nodes, edges, and rotation/swap animations.

## Interpolation and camera functions

Key exported helpers include:

- `easeInOut()`, `lerp()`, and `mergeBounds()` for basic animation math.
- `resolveCameraPolicy()`, `computeFittedCamera()`, and `computeDefaultCamera()` for camera setup.
- `interpolateScenes()` for frame-by-frame merging of complete scene structures.
- `mixById()` and `mixArrayStates()` for stable entity interpolation.
- `interpolateLinkedNodes()`, `interpolatePointerVars()`, and `compileDeclarativeSpec()` for semantic scenes.
- `getTheme()` and `injectThemeVariables()` for theme selection and CSS integration.

## Deterministic random data

`core.createSeededRng(seed)` returns a reproducible pseudo-random number generator.
`core.pickUniqueInts(count, minVal, maxVal, rng, options)` returns unique integers unless
`allowDuplicates` is enabled. These helpers keep trace and visual states reproducible.
