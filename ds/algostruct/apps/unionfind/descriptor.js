(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const uf = (domains.unionfind = domains.unionfind || {});

  const descriptor = {
    id: 'unionfind',
    title: 'Union-Find (Disjoint Set)',
    shortLabel: 'Union-Find',
    fullTitle: 'Union-Find · Disjoint-Set Equivalence Classes',
    subtitle: 'Disjoint-set partition forest with root self-loops, synchronized parent[] array, union by size/rank, and path compression',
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

    helpTitle: 'Union-Find · Disjoint Set<T>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Union-Find (Disjoint Set Union) maintains a dynamic partition of n elements (generically elements of type T indexed by integers {0, …, n − 1}) into disjoint equivalence classes.',
          'Each class forms a rooted directed tree where every element x points to parent[x], and each class representative r satisfies parent[r] = r (drawn as a self-loop).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Find(x):',
            text: 'Follows parent pointers from x until reaching a root r with parent[r] = r; with path compression, re-links every visited node directly to r.',
            complexity: 'O(α(n)) amortized (O(log n) union by size/rank only, O(n) naive)'
          },
          {
            lead: 'Union(x, y):',
            text: 'Finds roots rx and ry and merges the two classes if rx ≠ ry via By Size, By Rank, or Quick-Union (Naive).',
            complexity: 'O(α(n)) amortized (O(log n) without compression, O(n) naive)'
          },
          {
            lead: 'Connected?(x, y):',
            text: 'Checks whether Find(x) == Find(y), returning whether x and y belong to the same equivalence class.',
            complexity: 'O(α(n)) amortized'
          },
          {
            lead: 'Reset / Clear:',
            text: 'Reinitializes n singleton classes where every element satisfies parent[i] = i.',
            complexity: 'O(n)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Contiguous parent[] array:',
            text: 'The entire forest is encoded without tree-node pointers using a single integer array parent[0 .. n − 1] (plus optional size[] or rank[] metadata, O(n) space).'
          },
          {
            lead: 'Path compression flattening:',
            text: 'Updating parent[v] = r along find paths rewrites parent[] entries directly so subsequent finds take near-constant time.'
          }
        ]
      }
    ]
  };

  uf.descriptor = descriptor;
})(globalThis);
