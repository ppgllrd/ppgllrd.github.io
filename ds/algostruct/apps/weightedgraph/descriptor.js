(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const wg = (domains.weightedgraph = domains.weightedgraph || {});

  const descriptor = {
    id: 'weightedgraph',
    title: 'Weighted Graph',
    shortLabel: 'Weighted Graph',
    fullTitle: 'Weighted Graph<V, W> · Nested Dictionary Mapping',
    subtitle: 'Simple undirected weighted graph backed by a nested dictionary V → Dictionary<V, W> with arrow entries, symmetric edges, weight pills, and isolated vertices',
    drawerTitle: 'Inspector',
    defaultStatus: 'Weighted graph ready. Select a vertex or edge, or run an operation.',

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
          label: 'Non-empty inner dictionary { neighbor → weight }'
        },
        {
          id: 'isolated',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          label: 'Isolated vertex inner dictionary (∅)'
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
          label: 'Query match / successor'
        },
        {
          id: 'delete',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Vertex, edge, or entry being removed'
        },
        {
          id: 'edge',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Weighted edge u — v / mapping v → d[v]'
        },
        {
          id: 'new-edge',
          swatchKind: 'line',
          thick: true,
          colorKey: 'GREEN',
          label: 'Newly added edge or mapping'
        }
      ];
    },

    helpTitle: 'Weighted Graph<V, W>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'DictionaryWeightedGraph<V, W> models a simple undirected weighted graph G = (V, E, W) without self-loops (u ≠ v) or parallel edges, where each edge (u, v) carries an integer weight w.',
          'The internal representation is a nested dictionary dictionaryOf : Dictionary<V, Dictionary<V, W>> mapping each vertex v ∈ V to its own inner dictionary of { neighbor → weight } entries. Isolated vertices stay mapped to ∅.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'addVertex(v):',
            text: 'Inserts vertex v into dictionaryOf mapped to an empty inner dictionary ∅ if not already present.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'deleteVertex(v):',
            text: 'Removes v from the inner dictionary of each neighbor w in d[v] along with all incident edges first, then deletes key v and its entry from dictionaryOf last.',
            complexity: 'O(deg(v))'
          },
          {
            lead: 'addEdge(u, v, w):',
            text: 'Requires u, v ∈ V and u ≠ v (no self-loops); writes (v → w) into d[u] and (u → w) into d[v], overwriting the weight if the edge already exists.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'deleteEdge(u, v):',
            text: 'Removes v from d[u] and u from d[v] symmetrically while keeping both vertices in V (becoming ∅ if isolated).',
            complexity: 'O(1) expected'
          },
          {
            lead: 'successors(v):',
            text: 'Looks up d[v] and returns the set of (neighbor, weight) Successor<V, W> pairs.',
            complexity: 'O(deg(v))'
          },
          {
            lead: 'vertices():',
            text: 'Returns the set V of all keys currently stored in dictionaryOf.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'edges():',
            text: 'Collects each undirected weighted edge (u, v, w) once across all inner dictionaries.',
            complexity: 'O(|V| + |E|)'
          },
          {
            lead: 'numberOfVertices():',
            text: 'Returns |V|, the size of the outer dictionary.',
            complexity: 'O(1)'
          },
          {
            lead: 'numberOfEdges():',
            text: 'Sums the sizes of all inner dictionaries and divides by 2: (∑ |d[v]|) / 2 = |E|.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'Clear:',
            text: 'Empties dictionaryOf so no vertices or edges remain.',
            complexity: 'O(|V|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Nested Dictionary (V → Dictionary<V, W>):',
            text: 'Total memory is Θ(|V| + |E|): one outer dictionary entry per vertex plus 2|E| inner (neighbor → weight) entries because every undirected edge is stored symmetrically in both d[u] and d[v].'
          },
          {
            lead: 'Symmetric Writes & Deletion Scan:',
            text: 'Because every undirected edge has two copies, addEdge and deleteEdge update both endpoints atomically, and deleteVertex scans the remaining inner dictionaries to eliminate stale references.'
          }
        ]
      }
    ]
  };

  wg.descriptor = descriptor;
})(globalThis);
