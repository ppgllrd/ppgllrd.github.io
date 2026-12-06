# AlgoStruct Studio — Arquitectura y Guía para Portar Visualizadores

Este documento describe la arquitectura modular de **AlgoStruct Studio** y el procedimiento exacto para portar aplicaciones HTML/Canvas monolíticas (estilo punteros en C / estructuras de datos con trazas paso a paso, como `SinglyLinkedList.html`) respetando con precisión milimétrica sus coordenadas, desplazamientos, estados de punteros y animaciones.

Las páginas independientes de Singly Linked List, Linked List, PlayList, ArrayList y TaskScheduler se generan desde
`sample/c/` en `c/`. Para regenerarlas,
instala las dependencias de `sample` con `npm install --legacy-peer-deps` y
ejecuta `npm run build:ports` en ese directorio. Los archivos generados en
`assets/` se comparten y deben publicarse junto al HTML. La ruta relativa de
los recursos permite servir la página bajo el subdirectorio de GitHub Pages.
Las páginas independientes `AVL.html`, `AVLSet.html`, `AVLDictionary.html`, `BST.html`, `LinkedStack.html`, `LinkedQueue.html`, `LinkedList.html`, `ArrayStack.html`, `ArrayQueue.html`, `ArrayList.html`, `BFT.html`, `DFT.html`, `LeftistHeap.html`, `MaxiphobicHeap.html`, `HashFunctions.html`, `DijkstraShortestPaths.html`, `DijkstraShortestPathsOpt.html`, `LinearProbing.html`, `SeparateChaining.html`, `SortedArraySet.html`, `SortedLinkedSet.html` y `BinaryHeap.html` se generan desde `sample/` mediante el mismo comando.

---

## 1. Visión General de la Arquitectura

La aplicación sigue una arquitectura **orientada a plugins de dominio** desacoplada en 4 capas:

1. **Modelo de dominio + Grabador de trazas (`src/domains/<id>/model.ts`)**: lógica pura de la estructura de datos (sin DOM ni Canvas) que produce una secuencia de `TraceSnapshot<TState, TMeta>`.
2. **Motor de Layout (`src/domains/<id>/layout.ts`)**: implementa `LayoutEngine` para resolver geometría y calcular `SceneBounds`.
3. **Compilador de Escena (`src/domains/<id>/adapter.ts`)**: implementa `SceneCompiler` para transformar snapshots en primitivas agnósticas `CompiledScene` (records, pointers, connectors, dots, overlays).
4. **Núcleo agnóstico y Shell React (`src/core/*`, `src/components/*`, `src/App.tsx`)**: renderizado Canvas 2D, cámara (zoom/pan/auto-fit), máquina de estados de reproducción, temas claro/oscuro, barra de reproducción, leyenda flotante, inspector y modal de ayuda.

### Estructura de archivos

```text
src/
├── App.tsx                         # Cabecera global, selector DOMAIN_ORDER, tema claro/oscuro, HelpModal
├── components/
│   ├── VisualizerWorkspace.tsx     # Contenedor por dominio + WorkspaceChrome compartido + atajos
│   ├── DomainToolbars.tsx          # Barras de botones e inputs específicas de cada dominio
│   ├── PlaybackBar.tsx             # Speed, |<, Pause/Resume/Next, >|, >>|, Step-by-step, Auto-Fit
│   ├── LegendPanel.tsx             # Leyenda flotante top-left (ancho ~224px, safe-left = 248px)
│   ├── InspectorDrawer.tsx         # Panel inferior colapsable con filas de estado + log de operaciones
│   └── HelpModal.tsx               # Modal de ayuda generado desde DOMAIN_DESCRIPTORS
├── core/
│   ├── types.ts                    # Contratos: ThemePalette, CompiledScene, LayoutEngine, SceneCompiler, TraceSnapshot
│   ├── themes.ts                   # CORE_THEMES.light y CORE_THEMES.dark
│   ├── trace.ts                    # TraceRecorder (árboles/heaps) y PointerTraceBuilder (listas C genéricas)
│   ├── sceneInterpolation.ts       # easeInOut, lerp, mergeBounds, interpolateScenes
│   ├── SceneEngine.ts              # Motor Canvas 2D, cámara, hit-testing, tooltips, máquina de reproducción
│   └── useVisualizerSession.ts     # Hook puente entre React y SceneEngine (historial Undo, logs, viewOpts)
└── domains/
    ├── registry.ts                 # VisualizerDomainId y DOMAIN_DESCRIPTORS (leyenda, títulos, ayuda)
    ├── avl/                        # Plugin AVL Tree
    ├── avlset/                     # Operaciones de conjunto sobre el layout AVL
    ├── avldictionary/              # Diccionario AVL con entradas clave-valor
    ├── bst/                        # Árbol de búsqueda sin equilibrado y recorrido in-order
    ├── linkedstack/                # Pila enlazada con referencias Java y recolección de basura
    ├── linkedqueue/                # Cola enlazada Java con referencias first y last
    ├── javalinkedlist/             # Lista enlazada Java indexada y su iterador
    ├── javaarraystack/             # Pila Java de referencias con array redimensionable
    ├── javaarrayqueue/             # Cola Java de referencias con array circular redimensionable
    ├── javaarraylist/              # Lista Java de referencias indexadas y su iterador
    ├── traversal/                  # Recorridos de grafos BFT y DFT y árbol resultante
    ├── mergeheap/                  # Montículos leftist y maxiphobic fusionables
    ├── hashfunctions/              # Simulación de distribuciones hash
    ├── dijkstra/                   # Trazas de caminos mínimos y grafos ponderados
    ├── hashtable/                  # Tablas hash con sondeo lineal y encadenamiento
    ├── sortedset/                  # Conjuntos ordenados sobre array y lista enlazada
    ├── singly/                     # Plugin Singly Linked List (referencia directa de portado fiel)
    ├── linked/                     # Plugin Linked List (p_first, p_last y size)
    ├── arraylist/                  # Plugin ArrayList con buffer y capacidad
    ├── scheduler/                  # Plugin de planificación con lista circular
    ├── binaryheap/                 # Binary Heap con mapeo árbol-array y heapify
    ├── playlist/                   # Plugin Doubly Linked PlayList
    └── heap/                       # Plugin Binary Min-Heap
```

---

## 2. Pipeline de Ejecución y Renderizado

```text
Acción en Toolbar (<Domain>Toolbar)
  └─> Model.<op>(..., recorder)
        └─> TraceSnapshot<TState, TMeta>[]
              └─> engineHandle.runOperation(snapshots, opts)
                    └─> SceneEngine.enqueueOperation()
                          ├─ resolveAllSnapshots(): LayoutEngine.resolve(snap, viewOpts, prevResolved)
                          ├─ Cámara Auto-Fit: LayoutEngine.getBounds() + safeLeft para LegendPanel
                          └─ Bucle rAF -> currentScene() -> SceneCompiler.compile() -> Canvas 2D
```

### Dos modos de interpolación en `SceneCompiler`

1. **Interpolación genérica (`handlesInterpolation` omitido o `false`)**:
   - `SceneEngine` compila `snapA` y `snapB` por separado y llama a `interpolateScenes(sceneA, sceneB, t)` emparejando elementos por `id`.
   - Recomendado para estructuras basadas en nodos/árboles/arrays (`avl`, `heap`).
2. **Interpolación personalizada (`handlesInterpolation: true`)**:
   - `SceneCompiler.compile(ctx)` recibe directamente `snapA`, `snapB` y `t = easeInOut(rawMorphProgress)`.
   - **Obligatorio cuando se porta una app estilo `SinglyLinkedList.html`** donde:
     - Los punteros/enlaces interpolan dinámicamente sus puntas (`tipX`, `tipY`) hacia coordenadas explícitas (p. ej. al pasar de `NULL` a un nodo, o hacia una posición liberada/dangling).
     - Existen curvas animadas graduales (`detourAmount` de `0` a `1` y vuelta a `0` al reacomodar nodos).
     - Los nodos recién asignados o eliminados hacen fade-in (`t * 1.6`) o fade-out (`1 - t * 1.15`).
   - Referencia exacta: `interpolateSinglyMeta` y `SinglySceneCompiler` en `src/domains/singly/adapter.ts`.

---

## 3. Contratos del Núcleo (`src/core/types.ts` y `SceneEngine.ts`)

### Orden exacto de dibujado en `SceneEngine.draw()`

El motor pinta en coordenadas de mundo (`dpr * camera.scale`, desplazado por `camera.x, camera.y`) en este orden fijo:
1. `scene.backConnectors` (conectores detrás de los nodos)
2. `scene.records` (`shape: 'circle' | 'cells'`)
3. `scene.pointers` (cajas de punteros locales/auxiliares con su etiqueta)
4. `scene.connectors` (flechas principales: `straight`, `routed`, `playing`, `line`, `nullTick`, `verticalExitArrow`, `bezierArrow`, `detour`)
5. `scene.dots` (puntos de origen de punteros o indicadores `NULL`)
6. `scene.overlays` (`circleFlash`, `boxFlash`, `cross`, `floatingText`, `pill`, `dashedLine`)
7. `tooltip` del `hoveredRecordId` activo

*(En espacio de pantalla, antes de aplicar la cámara, se pintan el grid de puntos y `scene.guides`.)*

### Primitivas clave para estructuras tipo memoria C

- **`SceneRecord` (`shape: 'cells'`)**:
  - `id`, `entityId`, `payload`, `interactive`, `x`, `y`, `w`, `h`, `alpha`
  - `cells`: array de `RecordCell` (`offsetX`, `offsetY?`, `w`, `h?`, `fill`, `radius`, `text`, `textColor`, `font`, `dotColor`, `dotR`, `topLabel`, `bottomLabel`).
  - `leftLabel`: etiqueta a la izquierda del struct (ej. `p_first`, `size`).
  - `headerLabel`: etiqueta encima del registro con control fino de `offsetX`, `offsetY`, `align`, `baseline` (usado para índices `0`, `1`, `2`...).
  - `ringColor`: anillo de foco en hover.
  - `hitBoxes` + `tooltip`: áreas interactivas y tooltip al pasar el ratón.
- **`ScenePointer`**:
  - Caja auxiliar (`p_current`, `p_previous`, `p_last`, `p_delete`, `p_node`).
  - Soporta `labelPosition: 'top' | 'left'`, `labelOffsetX`, `labelOffsetY`, `labelBaseline`, `radius`, `dotColor`, `dotR`, `showDot`.
- **`SceneConnector` relevantes**:
  - `route: 'straight'`: flecha recta con cabeza curva (`head`, `lineWidth`, `dashed`, `showHead`).
  - `route: 'detour'`: curva de desvío por debajo mediante `arcTo` (`amount` en `[0..1]`, `offset`, `head`, `lineWidth`). Ideal para cuando un puntero `p_first` o `p_next` salta sobre un nodo que va a insertarse o eliminarse.
  - `route: 'routed'`, `'playing'`, `'bezierArrow'`, `'verticalExitArrow'`: disponibles para listas dobles o árboles en vista struct.
- **`SceneOverlay` de ciclo de vida**:
  - `'boxFlash'`: parpadeo rojo alrededor de un campo o caja de puntero antes de mutar.
  - `'circleFlash'`: parpadeo rojo circular sobre el punto de un puntero (`p_first` o `p_next`).
  - `'cross'`: `X` roja parpadeante sobre punteros locales al salir de ámbito o sobre nodos antes de `free()`.

### Máquina de estados de reproducción y banderas de `TraceSnapshot`

Cada `TraceSnapshot<TState, TMeta>` contiene:
- `state`: estado de resumen/dominio asociado a ese instante (actualiza barras de metadatos, inspector y botones dependientes del estado en vivo mediante `onSnapshotChange`).
- `meta`: fotografía visual completa del paso.
- `text`: mensaje en la barra de estado.
- `pause`: si es `true` (y `visualOnly` es `false`), en reproducción normal espera `0.72 / speedMultiplier` segundos; en modo **Step-by-step**, se detiene en `STEP_WAIT` esperando `Next` o `Space`.
- `visualOnly`: `true` para pasos puramente visuales de reacomodación de coordenadas (p. ej. abrir hueco o compactar slots). No detienen el modo `Step-by-step`.
- `keepStatus`: si es `true` junto con `visualOnly: true`, conserva el texto de estado anterior en lugar de limpiarlo a `\u00A0`.
- `pauseSeconds`, `speedScale` y `morphDurationSeconds`: opcionales; permiten conservar la duración de pausa, la velocidad y la duración de transición de cada paso del visualizador original. Sin ellos se mantiene la temporización compartida.

> **Regla importante sobre `engine.runOperation(snapshots, opts)`**:
> En `useVisualizerSession.ts`, si pasas `opts.nextState`, `domainState` se fija inmediatamente al estado final al iniciar la animación. Si quieres que el resumen (`Size: ... | First: ...`) y restricciones de UI (como habilitar/deshabilitar `Sorted Insert`) se actualicen **exactamente en el paso en que muta el puntero**, **omite `nextState`** en `runOperation` y coloca el `state` correcto dentro de cada `TraceSnapshot` emitido por tu recorder (ver `SinglyToolbar` y `SinglySnapshotRecorder`).

---

## 4. Cómo Portar una App HTML Monolítica a AlgoStruct Studio

Usa como referencia viva el portado en `src/domains/singly/`. Sigue estas 6 fases en orden estricto.

### Fase 0: Auditoría del archivo HTML original

Antes de escribir código, extrae del HTML original todos los invariantes visuales y semánticos:
1. **Tabla completa de constantes geométricas**:
   - Ancho/alto de celda (`CELL`), separación (`NODE_GAP`, `NODE_STEP`), origen del primer nodo (`originX`, `originY`), coordenadas del struct (`STRUCT_X`, `STRUCT_Y`), altura de nodos temporales (`tempY`), posición de punteros locales, offset del `detour` (`detourOffset`), tamaño de fuentes, radios de puntos, padding de `getBounds`.
2. **Semántica de punteros**:
   - Diferenciar explícitamente los 3 estados: `'uninitialized'` (caja sin punto), `'null'` (punto centrado sin flecha) e `'initialized'` (punto + flecha), además de `'dangling'` (naranja si apunta a coordenadas previas de un nodo ya liberado).
3. **Secuencia exacta de snapshots de cada operación**:
   - Declaración de punteros locales, `malloc` (nodo flotante con campos `uninitialized`), asignación de campos, **protocolo de 4 fases** por cada asignación de puntero, reacomodo de slots (`visualOnly`), `free()` con `cross` + posible estado dangling, y salida de ámbito (`flashAuxCross` / `flashPtrCross`).

---

### Fase 1: Verificar extensiones necesarias en `src/core/` (mínimas y retrocompatibles)

La mayoría de apps encajan directamente con las primitivas existentes. Solo modifica `src/core/` si el HTML original usa un detalle visual no cubierto:
- **Colores**: añade tokens faltantes en `ThemePalette` (`src/core/types.ts`) y sus variantes `light`/`dark` en `src/core/themes.ts` (por ejemplo, `NODE_VAL_BG`, `VAL_TEXT`). Nunca reutilices tokens con significado incompatible entre temas.
- **Primitivas/offsets**: añade propiedades **opcionales** en `SceneRecord`, `ScenePointer`, `SceneConnector` o `SceneOverlay` (`src/core/types.ts`) y su soporte en `SceneEngine.ts` preservando exactamente el comportamiento por defecto para los plugins ya existentes (`avl`, `playlist`, `heap`, `singly`).

---

### Fase 2: Implementar `src/domains/<dominio>/model.ts`

1. **Constantes visuales congeladas (`<DOMAIN>_VISUAL`)**:
   - Replica exactamente cada número del bloque `VISUAL` o constantes del HTML original dentro de un objeto `Object.freeze(...)`. No "redondees" ni recalcules márgenes a ojo.
   - Presta especial atención a relaciones sutiles: p. ej. en `singly`, `struct:first` tiene `h = CELL (58)` para que `cell / 2 = 29` centre la etiqueta y el punto, mientras que la celda visual pintada tiene `h = CELL * 0.95 (55.1)`.
2. **Estado inmutable de dominio**:
   - Define nodos inmutables con IDs únicos y monotónicos (`static nextId = 0`, `Object.freeze(this)`).
   - Exporta utilidades puras (`*Utils`) usadas luego por el Toolbar y el Inspector (`getSize`, `toArray`, invariantes como `isSortedAscending`).
3. **Recorder y Protocolo de Asignación en 4 Fases (`emitAssignment`)**:
   - Distingue **Caso A** (el destino es un puntero local o campo del struct como `p_first`) y **Caso B** (el destino es un campo de nodo en heap como `p_node->p_next`, pasando `accessPtr`):
     - **Fase 1 (`pause: true`)**: en Caso A, fuentes en verde (`green`); en Caso B, `accessPtr` en verde + `flash` en el campo destino.
     - **Fase 2 (`pause: true`)**: `accessPtr` y fuentes en verde + `flash` en el destino (avisa qué puntero va a sobreescribirse).
     - **Fase 3 (`pause: true`)**: aplica los nodos/enlaces post-mutación; fuentes en verde, destino en **rojo** (`red`). Si la operación altera el contenido lógico de la lista, actualiza `statsItems` aquí.
     - **Fase 4 (`visualOnly: true, keepStatus: true, pause: false`)**: limpia colores rojos/verdes y flashes antes de continuar.
4. **Métodos del modelo**:
   - Implementa cada operación pública recibiendo `recorder` y devolviendo el resultado escalar si aplica (`get`, `deleteAt`, `length`, etc.), manteniendo inmutable `this.items` al finalizar.

---

### Fase 3: Implementar `src/domains/<dominio>/layout.ts`

Define:
- `export interface <Domain>ViewOptions { ... }`
- `export function get<Domain>SceneBounds(meta): SceneBounds`: copia fielmente los paddings (`defaultMinX..defaultMaxY`, `node*Padding`, `pointer*Padding`, etc.) del HTML original para que `Auto-Fit` encuadre la estructura de forma idéntica.
- `export const <Domain>Layout: LayoutEngine<TState, TMeta, TViewOptions, TResolved>`:
  - En ports estilo punteros C donde `meta` ya contiene las coordenadas por snapshot, `resolve(snapshot)` simplemente devuelve `snapshot.meta`.
  - En estructuras tipo árbol/array, `resolve(snapshot, viewOpts)` calcula posiciones `(x, y)` y puede implementar `getCacheKey` y `getRelatedIds` (para atenuar nodos no relacionados en hover).

---

### Fase 4: Implementar `src/domains/<dominio>/adapter.ts`

1. **`interpolate<Domain>Meta(A, B, t)`**:
   - Interpola posiciones `(x, y)` de nodos presentes en `A` y `B`.
   - Interpola puntas de flechas (`tipX`, `tipY`): si un enlace pasa de `NULL` a apuntar a un nodo, interpola desde el centro de su celda origen hasta la esquina/centro del nodo destino; si pasa a `NULL`, interpola de vuelta hasta `t < 0.96`.
   - Interpola `detourAmount` (`dA + (dB - dA) * t`) para curvas `detour` suaves.
   - Interpola `ptrs` auxiliares y punteros del struct (`firstId` / `pnode`).
   - Aplica fade-in (`Math.min(1, t * 1.6)`) a nodos/punteros nuevos y fade-out (`Math.max(0, 1 - t * 1.15)` o `1.4`) a los eliminados.
2. **`<Domain>SceneCompiler` (`handlesInterpolation: true`)**:
   - Traduce el `meta` interpolado a `CompiledScene`:
     - **Struct boxes**: `records` (`shape: 'cells'`) + `dots` + `connectors` (`straight` o `detour` si `detourAmount > threshold`).
     - **Nodos**: `records` con sus celdas (`element` + `p_next`/`p_prev`), `headerLabel` para el índice, `hitBoxes`, `ringColor` si `hoveredRecordId === id`, y `tooltip` (respetando `anchorY` por encima de `headerLabel`).
     - **Punteros locales**: `pointers` con `labelPosition: 'top'` y los offsets de etiqueta exactos, más `connectors` hacia `tipX/tipY` o al nodo destino.
     - **Overlays**: `boxFlash`, `circleFlash` y `cross` (en nodos liberados y punteros que salen de ámbito).
   - **Nota crítica**: usa siempre colores de `ctx.theme` (nunca hexadecimales fijos dentro de `adapter.ts`) para que el modo **Dark** funcione automáticamente.

---

### Fase 5: Registrar e Integrar en el Host React

Debes tocar exactamente estos 4 puntos:

1. **`src/domains/registry.ts`**:
   - Añade el nuevo ID al union `VisualizerDomainId`.
   - Añade su entrada en `DOMAIN_DESCRIPTORS` con `shortLabel`, `fullTitle`, `subtitle`, `drawerTitle`, `defaultStatus`, `getLegendItems` (usando `LegendSampleItem` soportados por `LegendPanel.tsx`) y `helpSections`.
2. **`src/App.tsx`**:
   - Añade el ID en el array `DOMAIN_ORDER` para mostrar la pestaña en la barra de navegación superior.
3. **`src/components/DomainToolbars.tsx`**:
   - Crea `<Domain>Toolbar` usando los componentes compartidos (`Btn`, `Divider`, `InstantToggle`).
   - Valida inputs con retroalimentación visual (`animate-shake-error`) y mensajes claros en `engine.setStatus(...)`.
   - Implementa acciones de creación/muestra (`New`, `Clear`, `Build Random`, `Undo`) e interacciones con `Enter` en los inputs.
4. **`src/components/VisualizerWorkspace.tsx`**:
   - Crea `buildInitial<Domain>()` con un estado inicial representativo.
   - Crea `<Domain>Workspace` usando `useVisualizerSession`, `usePlaybackShortcuts` y `WorkspaceChrome`.
   - Conecta `onRecordClick` (y `onRecordRightClick` si aplica) para copiar valor/índice al hacer clic en un nodo.
   - Calcula `metaText` (ej. `Size: 4 | First: 12`) y las filas `rows: InspectorRow[]` para el `InspectorDrawer`.

---

## 5. Checklist de Pruebas y Verificación

1. **Tests unitarios puros (`src/domains/<dominio>/model.test.ts`)**:
   - Usar `node:test` y `node:assert/strict` (ejecutar con `npx tsx --test ...`).
   - Verificar invariantes de cada operación: estado final, valores devueltos, casos límite (lista vacía, índice `0`, último índice, fuera de rango), secuencia de fases del recorder (presencia de pasos `pause: true`, pasos `visualOnly`, enlaces `detour`, estado `dangling` al liberar).
2. **Compilación y tipos**:
   - `npm run lint` (`tsc --noEmit`) sin errores.
   - `npm run build` (`vite build`) limpio.
3. **Verificación visual y funcional en navegador**:
   - Comprobar en Light y Dark theme que las cajas de punteros, etiquetas (`p_first`, `size`, índices `0..n-1`), flechas rectas y curvas `detour` coinciden exactamente con el HTML original.
   - Verificar que la leyenda flotante superior izquierda no tapa `p_first` ni el primer nodo al cargar ni tras `Auto-Fit`.
   - Probar `Step-by-step` (`Next`, `Step Forward`, `Step Backward`, `Skip to end`), `Instant`, `Undo`, `Build Random`, `Clear` (incluyendo punteros dangling si aplica), clic en nodo y apertura del Inspector Drawer.

---

## 6. Reglas de Oro para un LLM que Porte Nuevos Visualizadores

- **No improvisar coordenadas**: copia todas las constantes numéricas, factores de altura (`0.95`), offsets de texto y paddings de `bounds` del HTML fuente en `<DOMAIN>_VISUAL`.
- **No mezclar colores hardcodeados en el Canvas**: todo color dibujado en `adapter.ts` debe salir de `ctx.theme` (`ThemePalette`).
- **Respetar el ciclo de vida en 4 fases**: toda escritura de puntero debe emitir Lectura/Acceso (verde) -> Flash en destino -> Escritura (rojo) -> Limpieza `visualOnly`.
- **Mantener el modelo libre de React/Canvas**: `model.ts` y `model.test.ts` deben ejecutarse en Node puro sin DOM.
- **Usar `handlesInterpolation: true`** si la app original tiene flechas cuya punta viaja entre centros/esquinas o curvas con `detourAmount` interpolado entre snapshots.