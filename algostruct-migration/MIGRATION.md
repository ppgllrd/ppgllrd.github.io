# Architecture and migration notes

## Migrated stage: ArrayStack

The new flow is `ArrayStackModel → snapshots/steps → Scene → VisualEngine`.
The original `apps/arraystack/model.js` is copied byte-for-byte into
`migrated/apps/arraystack/model.js`; operation semantics, validation,
intermediate states, and didactic messages remain in that model.

`Scene` owns visual objects by stable ID, unions their bounds, draws by z-index,
hit-tests in reverse draw order, and interpolates shared objects while fading
entering and departing objects. `visualObjects.js` supplies Canvas 2D shapes
with their own geometry, bounds, hit testing, interpolation, and anchors.
`VisualEngine` owns the Canvas, camera, initial fit, resize behavior, zoom, pan,
hover, tooltip, and drawing. `Timeline` owns playback, pause/resume, forward
and backward stepping, jump-to-end, speed, and step-by-step boundaries.
`theme.js` is the shared source for ArrayStack visual constants and light/dark
colors.

The app's `scene.js` maps the model's real snapshots to these objects; it does
not calculate camera transforms or run a render loop. The app module owns UI,
metrics, history, model calls, and operation-specific messages.

## Replaced modules

| Original module(s) | Migrated replacement |
| --- | --- |
| `apps/arraystack/model.js` | Same model source, copied unchanged |
| `apps/arraystack/layout.js`, `adapter.js`, semantic scene compiler | `apps/arraystack/scene.js` creates scene objects directly from model snapshots |
| `core/SceneEngine.js` | `core/VisualEngine.js` and `core/Timeline.js` |
| `core/sceneInterpolation.js` | Stable-ID `Scene.interpolate()` plus `VisualObject.interpolateTo()` |
| `core/visualPrimitives.js`, `visualComponents.js` | Canvas drawing primitives in `core/visualObjects.js` |
| `core/themes.js` | Minimal shared constants and theme values in `core/theme.js` |
| Original app/chrome/bootstrap scripts | `arraystack.html`, `apps/arraystack/app.js`, and `css/app.css` |

`migrated/` contains no imports from `current/`, no legacy compilers, and no
framework files for the not-yet-migrated apps.

## Decisions and known scope

- IDs for array cells follow `fromId` during array reallocation so old and new
  storage slots can animate through the model's original copying steps.
- Cell values, labels, and semantic colors switch at the transition midpoint;
  numeric geometry interpolates continuously. A step may supply an optional
  custom transition to `Scene.interpolate()` for exceptional operations.
- Camera fitting derives from actual scene-object bounds and reserves room for
  the legend. Resize re-fits only when the user has not manually changed the
  camera; manual zoom and pan are preserved.
- The new page uses a simpler toolbar/sidebar than the original shared studio.
  The diagram uses the original ArrayStack coordinates, dimensions, colors,
  fonts, rounded cells, labels, arrows, highlights, and snapshot sequence.
- LinkedList and AVL remain solely in `current/`; their migration needs the
  next stage of reusable linked-node, iterator, tree-node, edge, and variable
  objects.

## Guide for the next app

1. Copy the app's model and operation tests into `migrated/` without changing
   operation order, intermediate snapshots, or educational text.
2. Read its snapshot and original rendering code, then write one small scene
   builder that creates stable-ID visual objects from those actual snapshots.
3. Add a reusable core object or engine behavior only when the next app needs
   it. Keep data-structure semantics in the app, not the engine.
4. Compare initial, intermediate, and final scenes with `current/`; test each
   operation and camera interaction in a browser before moving on.
