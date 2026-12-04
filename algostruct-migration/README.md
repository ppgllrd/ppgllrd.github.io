# AlgoStruct migration

The original project is preserved at `current/`. `migrated/` is independent and
currently contains the first migrated app, ArrayStack, plus its minimal runtime.
LinkedList and AVL have not been migrated yet.

## Run ArrayStack

From the repository root, start a static server:

```sh
python3 -m http.server 8000 --directory algostruct-migration/migrated
```

Open <http://localhost:8000/arraystack.html>. No build, bundler, package
installation, or external runtime dependency is needed.

ArrayStack includes push, pop, top, size, isEmpty, clear, empty allocation,
random state, undo, playback controls, step-by-step mode, speed, theme, zoom,
pan, hover tooltips, and resizing.

## Run tests

```sh
npm test --prefix algostruct-migration/migrated
```

To open the unchanged reference app instead, serve `algostruct-migration/` as
the document root and visit `/current/arraystack.html`.
