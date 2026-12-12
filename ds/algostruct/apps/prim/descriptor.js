(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.prim = domains.prim || {});

  const descriptor = {
    id: 'prim',
    title: 'PrimMST<V>',
    shortLabel: 'Prim MST (Graphs)',
    fullTitle: 'PrimMST<V> · Minimum Spanning Tree',
    subtitle: 'Generic minimum spanning tree algorithm for weighted undirected graphs using a min-priority queue, spanningTree dictionary, and progressive vertex coloring',
    drawerTitle: 'Inspector',
    defaultStatus: 'Sample (Undirected) ready. Choose a source vertex and click Run Prim.',

    getLegendItems() {
      return [
        {
          id: 'unvisited',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Unvisited vertex (not in tree)'
        },
        {
          id: 'in-tree',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          label: 'Vertex in spanning tree'
        },
        {
          id: 'path-vertex',
          swatchKind: 'dot',
          colorKey: 'HANDLE_BG',
          label: 'Vertex on tree pathTo'
        },
        {
          id: 'edge-default',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Graph edge / PQ & pathTo arrows'
        },
        {
          id: 'edge-active',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Candidate edge being enqueued'
        },
        {
          id: 'edge-rejected',
          swatchKind: 'dashedLine',
          colorKey: 'DELETE',
          label: 'Rejected cycle edge (already in tree)'
        },
        {
          id: 'edge-tree',
          swatchKind: 'line',
          thick: true,
          colorKey: 'RED',
          label: 'Minimum spanning tree edge'
        }
      ];
    },

    helpTitle: 'PrimMST<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'PrimMST<V> computes a Minimum Spanning Tree (MST) over a weighted undirected graph G = (V, E) starting from a source vertex.',
          'A min-priority queue orders candidate crossing edges (from, to, w) strictly by edge weight w, while a spanningTree dictionary maps each reached vertex to its tree parent and connecting edge weight (from, w).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Run Prim (Prim(source)):',
            text: 'Enqueues (null, source, 0), repeatedly extracts the lightest candidate edge, adds unseen vertices to inTree, records tree[to] ← (from, w), and enqueues edges (to, v, w) to neighbors outside the tree.',
            complexity: 'Time O((|V| + |E|) log |V|), Space O(|V| + |E|)'
          },
          {
            lead: 'Path To (pathTo(dest)):',
            text: 'Follows recorded parent links inside the spanningTree dictionary backward from dest to source to highlight the unique tree path.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'Reset:',
            text: 'Clears the inTree vertex set, spanningTree dictionary, priority queue, and tree edges while keeping the active graph.',
            complexity: 'O(1)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Priority queue & spanningTree dictionary:',
            text: 'The spanningTree dictionary and inTree set hold at most |V| entries (one parent and weight per tree vertex), while the priority queue may temporarily store up to O(|E|) crossing edge candidates.'
          },
          {
            lead: 'Progressive tree coloring:',
            text: 'Vertices transition color as they join inTree, separating tree vertices from remaining unvisited vertices so crossing edges are immediately distinguishable from rejected internal cycle edges.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(window);
