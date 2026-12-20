(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const wd = (domains.weighteddigraph = domains.weighteddigraph || {});

  const descriptor = {
    id: 'weighteddigraph',
    title: 'Weighted DiGraph',
    shortLabel: 'Weighted DiGraph',
    fullTitle: 'Weighted DiGraph<V, W> · Nested Dictionary Mapping',
    subtitle:
      'Directed weighted graph backed by a nested dictionary successorsOf : V → Dictionary<V, W> with arrowed edges, curved antiparallel arcs, weight pills, self-loops, and weighted successor/predecessor queries',
    drawerTitle: 'Inspector',
    defaultStatus: 'Weighted digraph ready. Select a vertex or directed edge, or run an operation.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'vertex',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Vertex / Key in V (red label)'
        },
        {
          id: 'innerdict',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          label: 'Non-empty inner dictionary { target → weight }'
        },
        {
          id: 'sink',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          label: 'Sink / isolated vertex inner dictionary (∅)'
        },
        {
          id: 'active',
          swatchKind: 'dot',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Active / inspected vertex, edge, or entry'
        },
        {
          id: 'found',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Query match / weighted successor or predecessor'
        },
        {
          id: 'delete',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Vertex, directed edge, or entry being removed'
        },
        {
          id: 'edge',
          swatchKind: 'symbol',
          symbol: '→',
          colorKey: 'PTR_BLUE',
          label: 'Weighted directed edge (u → v, w) / mapping v → d[v]'
        },
        {
          id: 'new-edge',
          swatchKind: 'symbol',
          symbol: '→',
          colorKey: 'GREEN',
          label: 'Newly added or matched directed edge'
        }
      ];
    },

    helpTitle: 'Weighted DiGraph<V, W>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'DictionaryWeightedDiGraph<V, W> models a directed weighted graph G = (V, E, W) where each directed edge (u → v, w) carries an integer weight w. Antiparallel edges (u → v, w₁) and (v → u, w₂) are stored independently with their own weights and drawn as separated curved arcs; self-loops (u → u, w) are also supported.',
          'The internal representation is a nested dictionary successorsOf : Dictionary<V, Dictionary<V, W>> mapping each vertex u ∈ V to its inner dictionary of { destination → weight } entries. Vertices with zero outgoing edges stay mapped to ∅.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'addVertex(v):',
            text: 'Inserts vertex v into successorsOf mapped to an empty inner dictionary ∅ if not already present.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'deleteVertex(v):',
            text: 'Scans every other inner dictionary to remove incoming edges targeting v first, then deletes key v and its outgoing edges from successorsOf last.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'addDiEdge(u, v, w):',
            text: 'Requires u, v ∈ V; inserts or overwrites (v → w) inside successorsOf[u] only without affecting any reverse edge (v → u).',
            complexity: 'O(1) expected'
          },
          {
            lead: 'deleteDiEdge(u, v):',
            text: 'Removes v from successorsOf[u] only while keeping both vertices in V and leaving any reverse edge (v → u) untouched.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'successors(u):',
            text: 'Direct lookup of successorsOf[u] returning the set of (vertex, weight) pairs for outgoing edges from u.',
            complexity: 'O(outDegree(u))'
          },
          {
            lead: 'predecessors(v):',
            text: 'Scans all inner dictionaries in successorsOf checking for key v and returns the set of (source, weight) pairs for incoming edges into v.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'outDegree(u) / inDegree(v):',
            text: 'Reads |successorsOf[u]| directly in O(1) expected, or scans all inner dictionaries to count incoming edges to v in O(|V|).',
            complexity: 'O(1) / O(|V|)'
          },
          {
            lead: 'vertices() / numberOfVertices():',
            text: 'Collects all keys from successorsOf.keys() or counts the outer dictionary size.',
            complexity: 'O(|V|) / O(1)'
          },
          {
            lead: 'edges() / numberOfEdges():',
            text: 'Collects each weighted directed edge (u → v, w) once across all inner dictionaries, or sums ∑ |d[v]| = |E|.',
            complexity: 'O(|V| + |E|) / O(|V|)'
          },
          {
            lead: 'Clear:',
            text: 'Empties successorsOf so no vertices or directed edges remain.',
            complexity: 'O(|V|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Nested Asymmetric Dictionary (V → Dictionary<V, W>):',
            text: 'Total memory is Θ(|V| + |E|): one outer entry per vertex plus exactly |E| inner (destination → weight) entries because each directed edge is stored once in its source vertex dictionary.'
          },
          {
            lead: 'Outgoing vs. Incoming Trade-off:',
            text: 'Storing only outgoing dictionaries makes successors and outDegree direct lookups, while predecessors, inDegree, and deleteVertex scan all |V| inner dictionaries to inspect incoming weights.'
          }
        ]
      }
    ]
  };

  wd.descriptor = descriptor;
})(globalThis);
