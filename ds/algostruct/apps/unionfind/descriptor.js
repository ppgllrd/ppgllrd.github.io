(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const uf = (domains.unionfind = domains.unionfind || {});

  const descriptor = {
    id: 'unionfind',
    title: 'Union-Find (Disjoint Set)',
    shortLabel: 'Union-Find',
    fullTitle: 'Union-Find · Equivalence Classes & Parent Array',
    subtitle: 'Disjoint-set forest of equivalence classes with root self-loops (parent[r] = r), synchronized parent[] array, union by size/rank, and path compression',
    drawerTitle: 'Inspector',
    defaultStatus: 'Sample forest ready. Click nodes/cells or enter x, y to run Union, Find(x), or Connected?.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'default',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'NODE_VAL_STROKE',
          label: 'Element / parent[i] cell'
        },
        {
          id: 'active',
          swatchKind: 'dot',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Current element on find'
        },
        {
          id: 'visited',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Visited path ancestor'
        },
        {
          id: 'found',
          swatchKind: 'dot',
          colorKey: 'FOUND',
          borderColorKey: 'NODE_VAL_STROKE',
          label: 'Root / connected match'
        },
        {
          id: 'compress',
          swatchKind: 'dot',
          colorKey: 'CHECK',
          borderColorKey: 'CHECK_STROKE',
          label: 'Path compression target'
        },
        {
          id: 'winner-loser',
          swatchKind: 'dot',
          colorKey: 'SECONDARY_FILL',
          borderColorKey: 'PTR_BLUE',
          label: 'Root kept on union'
        },
        {
          id: 'absorbed',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'EMPTY_STROKE',
          label: 'Root attached / distinct'
        },
        {
          id: 'parent-arc',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Directed arc x → parent[x] (root loop)'
        },
        {
          id: 'active-arc',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Traversed arc'
        },
        {
          id: 'compress-arc',
          swatchKind: 'line',
          thick: true,
          colorKey: 'HANDLE_ARROW',
          label: 'Compressed parent link'
        }
      ];
    },

    helpTitle: 'Union-Find · Disjoint Set Union (DSU)',
    helpSections: [
      {
        title: 'Overview',
        paragraphs: [
          'A Union-Find (Disjoint Set Union) structure maintains a partition of elements {0, …, n − 1} into disjoint equivalence classes. Each class is drawn as a directed graph where every element x points to its parent (x → parent[x]).',
          'Because a root element r satisfies parent[r] = r, its graph node carries a self-loop arc connected to itself. Every node matches index i in the parent[] array below, which stores parent[i] directly.'
        ]
      },
      {
        title: 'Operations & Heuristics',
        bullets: [
          {
            lead: 'find(x):',
            text: 'Follow parent pointers from x upward until reaching an element r whose parent[r] = r (self-loop). When Path Compression is enabled, every visited node on the path is re-linked directly to r.'
          },
          {
            lead: 'union(x, y):',
            text: 'Compute rx = find(x) and ry = find(y). If rx ≠ ry, merge the two equivalence classes according to the chosen heuristic: By Size (smaller tree attaches to larger), By Rank (smaller rank attaches to larger), or Quick-Union (Naive).'
          },
          {
            lead: 'connected(x, y):',
            text: 'Returns true iff find(x) === find(y), meaning x and y belong to the same equivalence class.'
          }
        ]
      },
      {
        title: 'Complexity',
        bullets: [
          {
            lead: 'With Union by Size / Rank + Path Compression:',
            text: 'm operations over n elements run in virtually constant amortized time per operation (inverse Ackermann function α(n) ≤ 4 for all practical n): ',
            complexity: 'O(α(n)) amortized'
          },
          {
            lead: 'Space Complexity:',
            text: 'Stores parent[], plus optional size[] / rank[] metadata arrays of length n: ',
            complexity: 'O(n)'
          }
        ]
      },
      {
        title: 'Interactive Controls',
        paragraphs: [
          'Click any node in an equivalence class graph or any slot in the parent[] array to alternate filling x and y (right-click always sets y).',
          'Switch heuristics (By Size, By Rank, Quick-Union), toggle Path Compression, or load the Deep Chain preset to observe how Path Compression flattens trees in a single find().'
        ]
      }
    ]
  };

  uf.descriptor = descriptor;
})(globalThis);
