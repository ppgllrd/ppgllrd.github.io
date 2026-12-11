(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bft = domains.bft || {});

  const descriptor = {
    id: 'bft',
    title: 'BFTPaths<V>',
    shortLabel: 'BFT (Graphs)',
    fullTitle: 'BFTPaths<V> · Breadth-First Graph Traversal',
    subtitle: 'Generic breadth-first traversal with FIFO edge queue, shortest-edge spanning tree, parentOf dictionary, and shortest unweighted paths',
    drawerTitle: 'Inspector',
    defaultStatus: 'Slides (A–H) ready. Choose a source vertex and click Run BFT.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'unvisited',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Unvisited vertex'
        },
        {
          id: 'visited',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          label: 'Visited vertex'
        },
        {
          id: 'path-vertex',
          swatchKind: 'dot',
          colorKey: 'HANDLE_BG',
          label: 'Vertex on pathTo'
        },
        {
          id: 'edge-default',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Graph edge'
        },
        {
          id: 'edge-candidate',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Enqueued edge (queue)'
        },
        {
          id: 'edge-tree',
          swatchKind: 'line',
          thick: true,
          colorKey: 'RED',
          label: 'Spanning tree edge'
        },
        {
          id: 'edge-action',
          swatchKind: 'line',
          thick: true,
          colorKey: 'HANDLE_ARROW',
          label: 'Enqueue / Dequeue / pathTo'
        },
        {
          id: 'edge-discard',
          swatchKind: 'dashedLine',
          colorKey: 'DELETE',
          label: 'Already visited (discard)'
        }
      ];
    },

    helpTitle: 'BFTPaths<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'BFTPaths<V> implements Breadth-First Traversal over a generic graph G = (V, E) whose vertices have type V, exploring vertices level by level from a source vertex s.',
          'Using a FIFO queue of pending directed edges (v → w), it visits all vertices at edge distance d before any at d + 1, building a shortest-edge spanning tree and a parentOf dictionary.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Run BFT (BFTPaths(s)):',
            text: 'Enqueues (null → s), dequeues (v → w), and when w ∉ visited marks w visited, records (w → v) in parentOf, adds v–w to the spanning tree, and enqueues unvisited incident edges.',
            complexity: 'Time O(|V| + |E|), Space O(|V| + |E|)'
          },
          {
            lead: 'Path To (pathTo(dest)):',
            text: 'Traces parentOf links backward from dest to source, yielding a shortest unweighted path (fewest edges).',
            complexity: 'O(|V|)'
          },
          {
            lead: 'Reset:',
            text: 'Clears the traversal, FIFO queue, spanning tree, parentOf dictionary, and active path highlights.',
            complexity: 'O(1)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Auxiliary traversal structures:',
            text: 'Stores a visited set, traversal sequence, parentOf<V, V> dictionary (at most |V| entries), and a FIFO edge queue holding up to O(|E|) candidate edges.'
          },
          {
            lead: 'Shortest-edge invariant:',
            text: 'FIFO ordering guarantees the first time any vertex w is dequeued and marked visited, it is reached via a path with minimum edge count from source.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(window);
