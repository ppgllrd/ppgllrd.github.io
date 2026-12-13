(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const mcg = (domains.matrixcompactgraph = domains.matrixcompactgraph || {});

  const descriptor = {
    id: 'matrixcompactgraph',
    title: 'Undirected Graph (Compact Matrix)',
    shortLabel: 'Undirected Graph (Compact Matrix)',
    fullTitle: 'Undirected Graph<V> · Compact Adjacency Matrix',
    subtitle:
      'Generic simple undirected graph backed by a boolean[][] adjacency matrix, vertexToIndex dictionary, indexToVertex[] array, and numVertices compact prefix [0..numVertices-1] without stored edge count',
    drawerTitle: 'Inspector',
    defaultStatus: 'Compact matrix graph ready. Select a vertex, matrix cell, or edge, or run an operation.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'vertex',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Active vertex / indexToVertex[i] (red label)'
        },
        {
          id: 'matrix-true',
          swatchKind: 'colorBox',
          colorKey: 'INACTIVE_FILL',
          borderColorKey: 'NODE_PTR_BORDER',
          label: 'matrix[i][j] = T (undirected edge present)'
        },
        {
          id: 'free-slot',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          label: 'Unused slot in indexToVertex[] (null, ≥ numVertices)'
        },
        {
          id: 'active',
          swatchKind: 'dot',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Active element, last vertex, or [0..numVertices-1] square'
        },
        {
          id: 'found',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Added / moved / matched vertex, edge, or matrix entry'
        },
        {
          id: 'delete',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Vertex, slot, or matrix entry being removed or cleared'
        },
        {
          id: 'edge',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Undirected edge u - v / vertexToIndex arrow'
        },
        {
          id: 'new-edge',
          swatchKind: 'line',
          thick: true,
          colorKey: 'GREEN',
          label: 'Newly added or matched edge'
        }
      ];
    },

    helpTitle: 'MatrixGraph<V> (Compact Matrix)',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'MatrixGraph<V> implements an undirected simple graph G = (V, E) using four internal fields: a symmetric boolean[][] matrix, a Dictionary<V, Integer> vertexToIndex, an inverse V[] indexToVertex array, and an integer numVertices.',
          'Occupied indices are always consecutive [0..numVertices - 1]. Self-loops are forbidden (matrix[i][i] == false), and the number of edges is NOT stored in any attribute—numberOfEdges() computes it directly from the strict upper triangle of matrix[][].'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'addVertex(v):',
            text: 'If v is absent, calls doubleCapacity() when numVertices == matrix.length, inserts v → numVertices in vertexToIndex, sets indexToVertex[numVertices] = v, and increments numVertices.',
            complexity: 'O(1) expected (O(C²) on 2× resize)'
          },
          {
            lead: 'deleteVertex(v):',
            text: 'Locates index and last = numVertices - 1. If index != last, copies row/column adjacencies of moved = indexToVertex[last] into index and updates both mappings; then clears row/column last, deletes v, sets indexToVertex[last] = null, and decrements numVertices.',
            complexity: 'O(n) expected'
          },
          {
            lead: 'addEdge(u, v) / deleteEdge(u, v):',
            text: 'Looks up both indices i and j in vertexToIndex (rejecting absent endpoints or self-loops on addEdge) and updates matrix[i][j] and matrix[j][i] symmetrically.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'successors(v) / degree(v):',
            text: 'Resolves v → index and scans row matrix[index][0..numVertices - 1], collecting or counting adjacent vertices directly.',
            complexity: 'O(n)'
          },
          {
            lead: 'edges() / numberOfEdges():',
            text: 'Scans the strict upper triangle (i = 0..numVertices - 1, j = i + 1..numVertices - 1) inside the occupied square to emit edges or sum true cells without a stored counter.',
            complexity: 'O(n²)'
          },
          {
            lead: 'isEmpty() / numberOfVertices() / vertices():',
            text: 'isEmpty() and numberOfVertices() read numVertices directly; vertices() returns the keys of vertexToIndex.',
            complexity: 'O(1) / O(1) / O(n)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Swap-With-Last Compaction:',
            text: 'Unlike free-index pools or BitSets, removing an interior vertex moves the last occupied vertex (at numVertices - 1) into the vacated row, column, and array slot, keeping occupied positions packed in [0..numVertices - 1] and leaving [numVertices..C-1] null/false.'
          },
          {
            lead: 'Capacity Doubling (doubleCapacity):',
            text: 'Starting at DEFAULT_INITIAL_CAPACITY = 8, inserting when numVertices == matrix.length allocates a 2× larger matrix and indexToVertex[] (8 → 16) and copies existing contents.'
          }
        ]
      }
    ]
  };

  mcg.descriptor = descriptor;
})(globalThis);
