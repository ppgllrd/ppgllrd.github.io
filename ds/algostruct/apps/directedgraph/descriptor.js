(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const dg = (domains.directedgraph = domains.directedgraph || {});

  const descriptor = {
    id: 'directedgraph',
    title: 'Directed Graph',
    shortLabel: 'Directed Graph',
    fullTitle: 'Directed Graph<V> · Adjacency Dictionary Mapping',
    subtitle:
      'Generic directed graph (DictionaryDiGraph<V>) backed by a successorsOf : V → Set<V> dictionary with arrowed directed edges, bidirectional curved arcs, and predecessor/degree queries',
    drawerTitle: 'Inspector',
    defaultStatus: 'Directed graph ready. Select a vertex or directed edge, or run an operation.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'vertex',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Vertex / Key in V (red label)'
        },
        {
          id: 'succset',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          label: 'Non-empty successor set successorsOf[v]'
        },
        {
          id: 'sink',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          label: 'No outgoing edges (successorsOf[v] = ∅)'
        },
        {
          id: 'active',
          swatchKind: 'dot',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Active / inspected vertex or entry'
        },
        {
          id: 'found',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Query match / successor / predecessor'
        },
        {
          id: 'delete',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Vertex or directed edge being removed'
        },
        {
          id: 'edge',
          swatchKind: 'symbol',
          symbol: '→',
          colorKey: 'PTR_BLUE',
          label: 'Directed edge (u → v) / mapping v → successorsOf[v]'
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

    helpTitle: 'DictionaryDiGraph<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'DictionaryDiGraph<V> implements a directed graph G = (V, E) where each edge is an ordered pair (source → destination) drawn with a directional arrowhead. Antiparallel edges (u → v) and (v → u) curve apart so both directions remain visible, and self-loops (u → u) are supported.',
          'The internal state is a single dictionary successorsOf : Dictionary<V, Set<V>> mapping each vertex in Keys (V) to its set of direct outgoing neighbors. Vertices with zero outgoing edges stay in Keys mapped to ∅.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'addVertex(v):',
            text: 'Inserts key v into successorsOf mapped to HashSet.empty() if v is not already defined.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'deleteVertex(v):',
            text: 'Deletes key v (removing its outgoing edges), then scans every remaining successor set in successorsOf.values() to delete incoming edges targeting v.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'addDiEdge(u, v):',
            text: 'Verifies both destination v and source u exist in successorsOf, then inserts v into successorsOf[u] (asymmetric: u → v only).',
            complexity: 'O(1) expected'
          },
          {
            lead: 'deleteDiEdge(u, v):',
            text: 'Looks up successorsOf.valueOf(u) and removes v from its successor set without affecting any reverse edge (v → u).',
            complexity: 'O(1) expected'
          },
          {
            lead: 'successors(u) / outDegree(u):',
            text: 'Direct dictionary lookup successorsOf.valueOf(u) returns the outgoing neighbor set or its size.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'predecessors(v) / inDegree(v):',
            text: 'Because incoming edges are not indexed separately, scans all entries in successorsOf checking successors.contains(v).',
            complexity: 'O(|V|)'
          },
          {
            lead: 'vertices() / numberOfVertices():',
            text: 'Collects all keys from successorsOf.keys() or reads successorsOf.size().',
            complexity: 'O(|V|) / O(1)'
          },
          {
            lead: 'edges() / numberOfEdges():',
            text: 'Iterates successorsOf.entries() emitting each DiEdge(source, destination), or sums successors.size() across all keys (∑ outDegree(v) = |E|).',
            complexity: 'O(|V| + |E|) / O(|V|)'
          },
          {
            lead: 'Clear:',
            text: 'Resets both V and E so successorsOf is empty.',
            complexity: 'O(|V|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Asymmetric Out-List Representation:',
            text: 'Total space is Θ(|V| + |E|): |V| dictionary entries plus exactly |E| directed references (each directed edge u → v is stored once, inside successorsOf[u], rather than twice).'
          },
          {
            lead: 'Outgoing vs. Incoming Trade-off:',
            text: 'Storing only successorsOf makes out-queries (successors, outDegree) O(1) expected, while in-queries (predecessors, inDegree) and deleteVertex must scan all |V| successor sets.'
          }
        ]
      }
    ]
  };

  dg.descriptor = descriptor;
})(globalThis);
