(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const mg = (domains.matrixgraph = domains.matrixgraph || {});

  const descriptor = {
    id: 'matrixgraph',
    title: 'Undirected Graph (Matrix)',
    shortLabel: 'Undirected Graph (Matrix)',
    fullTitle: 'Undirected Graph<V> · Adjacency Matrix & Free-Index Pool',
    subtitle:
      'Generic simple undirected graph backed by a boolean[][] adjacency matrix, vertexToIndex map, indexToVertex[] array, and freeIndices min-priority queue without stored vertex or edge counts',
    drawerTitle: 'Inspector',
    defaultStatus: 'Matrix graph ready. Select a vertex, matrix cell, or edge, or run an operation.',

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
          colorKey: 'NODE_PTR_BG',
          borderColorKey: 'NODE_PTR_BORDER',
          label: 'matrix[i][j] = T (undirected edge present)'
        },
        {
          id: 'free-slot',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          label: 'Free slot in indexToVertex[] (null for GC)'
        },
        {
          id: 'pq-min',
          swatchKind: 'colorBox',
          colorKey: 'DIST_BADGE_BG',
          borderColorKey: 'PTR_BLUE',
          label: 'Next min index in freeIndices (head)'
        },
        {
          id: 'active',
          swatchKind: 'dot',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Active / inspected vertex, slot, or matrix row'
        },
        {
          id: 'found',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Added / matched vertex, edge, or matrix entry'
        },
        {
          id: 'delete',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Vertex, slot, or matrix entry being removed'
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

    helpTitle: 'Undirected Graph<V> (Adjacency Matrix)',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'UndirectedGraph<V> models a simple undirected graph G = (V, E) over generic vertices V using four synchronized internal fields: a symmetric boolean[][] matrix, a Map<V, Integer> vertexToIndex, a parallel V[] indexToVertex array, and a min-PriorityQueue<Integer> freeIndices.',
          'Vertex and edge counts are NOT stored as instance fields. When queried via numVertices() or numEdges(), the structure computes them directly by scanning indexToVertex[] or the upper triangle of matrix[][].'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'addVertex(v):',
            text: 'Expands capacity (2×) if freeIndices is empty, polls the lowest available slot index = freeIndices.poll(), and records vertexToIndex.put(v, index) and indexToVertex[index] = v.',
            complexity: 'O(log C) amortized (O(C²) on 2× resize)'
          },
          {
            lead: 'deleteVertex(v):',
            text: 'Removes v from vertexToIndex, clears its symmetric row and column in matrix, sets indexToVertex[index] = null for GC, and offers index back to freeIndices.',
            complexity: 'O(C + log C)'
          },
          {
            lead: 'addEdge(u, v) / deleteEdge(u, v):',
            text: 'Looks up both indices i1 and i2 in vertexToIndex and updates matrix[i1][i2] and matrix[i2][i1] symmetrically.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'successors(v) / degree(v):',
            text: 'Resolves v → index and scans row matrix[index][0..C-1], collecting or counting indexToVertex[i] whenever matrix[index][i] is true.',
            complexity: 'O(C)'
          },
          {
            lead: 'vertices():',
            text: 'Returns the set of active keys stored in vertexToIndex.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'edges():',
            text: 'Scans rows i = 0..C-1 (skipping null slots in indexToVertex) and upper-triangle columns j ≥ i to emit each undirected edge once without duplicates.',
            complexity: 'O(C²)'
          },
          {
            lead: 'numVertices() / numEdges():',
            text: 'Computed without stored counters by counting non-null slots in indexToVertex[] or true entries in the upper triangle of matrix[][].',
            complexity: 'O(C) / O(C²)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Adjacency Matrix & Slot Recycling (freeIndices):',
            text: 'The boolean[C][C] matrix occupies Θ(C²) space regardless of edge density, providing O(1) edge lookup/update. Deleting a vertex clears indexToVertex[index] = null so the vertex reference is eligible for garbage collection and returns index to the min-priority queue so the lowest slot is always reused first.'
          },
          {
            lead: 'Capacity Doubling (expandCapacity):',
            text: 'Starting at INITIAL_CAPACITY = 8, filling all slots triggers a 2× matrix and indexToVertex[] reallocation (8 → 16) while offering indices C..2C-1 into freeIndices.'
          }
        ]
      }
    ]
  };

  mg.descriptor = descriptor;
})(globalThis);
