(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const ug = (domains.undirectedgraph = domains.undirectedgraph || {});

  const descriptor = {
    id: 'undirectedgraph',
    title: 'Undirected Graph',
    shortLabel: 'Undirected Graph',
    fullTitle: 'Undirected Graph<V> · Adjacency Dictionary Mapping',
    subtitle: 'Generic simple undirected graph backed by a V → Set<V> dictionary with mathematical mapping diagram, symmetric edges, and isolated vertices',
    drawerTitle: 'Inspector',
    defaultStatus: 'Undirected graph ready. Select a vertex or edge, or run an operation.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'vertex',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'NODE_VAL_STROKE',
          label: 'Vertex / Key in V (red label)'
        },
        {
          id: 'adjset',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          borderColorKey: 'NODE_PTR_BORDER',
          label: 'Non-empty adjacency set adj(v)'
        },
        {
          id: 'isolated',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'EMPTY_STROKE',
          label: 'Isolated vertex adjacency set (∅)'
        },
        {
          id: 'active',
          swatchKind: 'dot',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Active / inspected vertex or set'
        },
        {
          id: 'found',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Query match / neighbor'
        },
        {
          id: 'delete',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Vertex or edge being removed'
        },
        {
          id: 'edge',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Undirected edge {u, v} / mapping v → adj(v)'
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

    helpTitle: 'Undirected Graph<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'UndirectedGraph<V> models a generic simple undirected graph G = (V, E) over vertex values of type V (shown here with uppercase vertex labels such as A, B, C), without self-loops or parallel edges.',
          'The internal representation is a dictionary dict : V → Set<V> mapping each vertex v ∈ V in the left domain set to its own separate adjacency set adj(v) in the right codomain. An isolated vertex remains in Keys mapped to the empty set ∅.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'addVertex(v):',
            text: 'Inserts vertex v into the dictionary mapped to an empty adjacency set ∅ if v is not already in V.',
            complexity: 'O(1) expected (hash dict) / O(log |V|) (sorted dict)'
          },
          {
            lead: 'deleteVertex(v):',
            text: 'Removes v from the adjacency set of every neighbor w ∈ adj(v) to delete all incident edges, then removes key v from the dictionary.',
            complexity: 'O(deg(v))'
          },
          {
            lead: 'addEdge(u, v):',
            text: 'Requires both u and v to already exist in V and u ≠ v (no self-loops); adds v to adj(u) and u to adj(v) symmetrically.',
            complexity: 'O(1) expected'
          },
          {
            lead: 'deleteEdge(u, v):',
            text: 'Removes v from adj(u) and u from adj(v) if the edge exists, keeping both vertices in V (becoming ∅ if isolated).',
            complexity: 'O(1) expected'
          },
          {
            lead: 'successors(v):',
            text: 'Looks up key v in the dictionary and returns the set adj(v) of adjacent vertices (neighbors).',
            complexity: 'O(1) reference / O(deg(v)) copy'
          },
          {
            lead: 'degree(v):',
            text: 'Follows v → adj(v) in the dictionary and returns |adj(v)|, the number of edges incident to v.',
            complexity: 'O(1)'
          },
          {
            lead: 'vertices():',
            text: 'Returns the set V of all keys currently stored in the dictionary.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'edges():',
            text: 'Scans the dictionary adjacency sets and collects every undirected edge {u, v} once (ignoring symmetric duplicates).',
            complexity: 'O(|V| + |E|)'
          },
          {
            lead: 'numVertices():',
            text: 'Returns |V|, the total number of vertices stored as keys in the dictionary.',
            complexity: 'O(|V|) (O(1) if size is tracked)'
          },
          {
            lead: 'numEdges():',
            text: 'Returns |E|, the total number of undirected edges by summing adjacency set sizes (∑ |adj(v)| = 2|E|) and dividing by 2.',
            complexity: 'O(|V|) (O(1) if edge count is tracked)'
          },
          {
            lead: 'Clear:',
            text: 'Empties both V and E so the dictionary contains no keys.',
            complexity: 'O(|V|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Adjacency Dictionary (V → Set<V>):',
            text: 'Total memory is Θ(|V| + |E|): |V| dictionary key entries plus 2|E| references across the adjacency sets, since each undirected edge {u, v} appears symmetrically in adj(u) and adj(v).'
          },
          {
            lead: 'Separate Subsets & Cascades:',
            text: 'Each key holds a reference to its own distinct Set<V> instance, so isolated vertices stay explicitly present in Keys pointing to ∅, and deleting a vertex must strip its incident references from neighbors first.'
          }
        ]
      }
    ]
  };

  ug.descriptor = descriptor;
})(globalThis);
