(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const mbg = (domains.matrixbitsetgraph = domains.matrixbitsetgraph || {});

  const descriptor = {
    id: 'matrixbitsetgraph',
    title: 'Undirected Graph (BitSet Matrix)',
    shortLabel: 'Undirected Graph (BitSet Matrix)',
    fullTitle: 'Undirected Graph<V> · Adjacency Matrix & BitSet',
    subtitle:
      'Generic simple undirected graph backed by a boolean[][] adjacency matrix, vertexToIndex dictionary, indexToVertex[] array, and occupiedIndices BitSet without stored edge count',
    drawerTitle: 'Inspector',
    defaultStatus: 'BitSet matrix graph ready. Select a vertex, matrix cell, or edge, or run an operation.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'vertex',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Active vertex / indexToVertex[i] (red label)'
        },
        {
          id: 'bitset-true',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          borderColorKey: 'NODE_PTR_BORDER',
          label: 'occupiedIndices[i] = T / matrix[i][j] = T'
        },
        {
          id: 'free-slot',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          label: 'Free slot in indexToVertex[] (null) / BitSet F'
        },
        {
          id: 'active',
          swatchKind: 'dot',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Active element, BitSet min/max bounds, or matrix sub-square'
        },
        {
          id: 'found',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Added / matched vertex, bit, edge, or matrix entry'
        },
        {
          id: 'delete',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Vertex, bit, or matrix entry being removed'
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

    helpTitle: 'MatrixGraph<V> (BitSet)',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'MatrixGraph<V> implements an undirected simple graph G = (V, E) using four internal structures: a symmetric boolean[][] matrix, a vertexToIndex dictionary, an inverse V[] indexToVertex array, and an occupiedIndices BitSet (displayed here as a boolean array).',
          'In this visualization, edge count is NOT stored in an attribute—numberOfEdges() computes it directly by scanning only the occupied [min..max] × [min..max] upper-triangle sub-square of matrix[][].'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'addVertex(v):',
            text: 'Calls occupiedIndices.nextMissing(0) to locate the lowest free F bit (expanding matrix, indexToVertex[], and BitSet 2× if full), maps v → index, sets indexToVertex[index] = v, and marks occupiedIndices[index] = T.',
            complexity: 'O(W) amortized (O(C²) on 2× resize)'
          },
          {
            lead: 'deleteVertex(v):',
            text: 'Locates index in vertexToIndex, focuses the [min..max] × [min..max] sub-square, iterates occupied indices via ceiling() to clear symmetric matrix entries, marks occupiedIndices[index] = F, and sets indexToVertex[index] = null.',
            complexity: 'O(R + W), R = max - min + 1'
          },
          {
            lead: 'addEdge(u, v) / deleteEdge(u, v):',
            text: 'Resolves indices i and j in vertexToIndex, highlights the occupied [min..max] bounds, and updates matrix[i][j] and matrix[j][i] symmetrically.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'successors(v) / degree(v):',
            text: 'Highlights the [min..max] BitSet bounds and active matrix sub-square, then traverses row index using occupiedIndices.ceiling() while skipping free F indices.',
            complexity: 'O(R), R = max + 1'
          },
          {
            lead: 'edges() / numberOfEdges():',
            text: 'Highlights the [min..max] × [min..max] sub-square and scans occupied pairs (i, j) with j > i via occupiedIndices.ceiling(), collecting edges or summing true cells without a stored counter.',
            complexity: 'O(n² + W)'
          },
          {
            lead: 'vertices() / numberOfVertices():',
            text: 'Collects keys from vertexToIndex.keys() or returns vertexToIndex.size() in O(1).',
            complexity: 'O(n) / O(1)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'BitSet Reuse & Bounded Sub-Square:',
            text: 'Representing occupiedIndices as a boolean bit array enables O(W) nextMissing(0) slot reuse starting from index 0 and lets matrix scans restrict work to [min..max] × [min..max], skipping F holes inside via ceiling().'
          },
          {
            lead: 'Capacity Doubling (expandCapacity):',
            text: 'Starting at DEFAULT_INITIAL_CAPACITY = 8, inserting when all bits are T doubles matrix[][], indexToVertex[], and the BitSet range (8 → 16).'
          }
        ]
      }
    ]
  };

  mbg.descriptor = descriptor;
})(globalThis);
