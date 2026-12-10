# Validation record

## ArrayStack

- `npm test --prefix algostruct-migration/migrated`: 10 tests pass. They cover
  scene bounds, stable-ID interpolation, enter/exit fades, hit testing, custom
  transitions, ArrayStack model operations, scene labels/GC/reallocation, and
  Timeline play/pause/step/back/end/speed behavior.
- `node --check` passes for the app, scene builder, VisualEngine, Timeline, and
  visual objects.
- `cmp current/apps/arraystack/model.js migrated/apps/arraystack/model.js`
  passes: model source is identical.
- Browser-tested push, top, pop, clear, empty, random, undo, speed change,
  step-by-step pause/next/end, light/dark theme, zoom in/out, pan by drag,
  viewport resize, and hover tooltip. The browser showed no migrated-app
  console errors. At 1280×800 the canvas resized to its viewport without page
  overflow. Checked initial fit at that viewport: the scene bounds stay inside
  the canvas and the diagram no longer overlaps the reserved legend area.
- The original and migrated initial diagrams were opened at the same viewport.
  Their world-space ArrayStack dimensions and snapshot semantics are preserved;
  no pixel-diff comparison has been run.
- `current/` matches the source project, the migrated model matches the original
  model byte-for-byte, and no migrated file references `current/`.
- `algostruct-migration.zip` was created and passes `unzip -t`.

## Known differences

The migrated page uses a reduced toolbar/sidebar rather than the original
studio's navigation and playback rows. This changes the available canvas area
and therefore the on-screen scale/placement; the diagram is built from the
original coordinates and component styles. Exact pixel identity of the full
page and animation frames has not been established.

## Not yet validated

LinkedList and AVL are not migrated. Their operations, interactions, and
visuals have not been tested against a new runtime. Full-page pixel identity
and every intermediate animation frame have not been compared.
