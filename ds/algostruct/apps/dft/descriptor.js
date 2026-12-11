(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dft = domains.dft || {});

  const descriptor = {
    id: 'dft',
    title: 'DFTPaths<V>',
    shortLabel: 'DFT (Graphs)',
    fullTitle: 'DFTPaths<V> · Depth-First Graph Traversal',
    subtitle: 'Generic depth-first traversal on undirected graphs with explicit edge stack, spanning tree, parentOf dictionary, and path reconstruction',
    drawerTitle: 'Inspector',
    defaultStatus: 'Slides (A–H) ready. Choose a source vertex and click Run DFT.',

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
          label: 'Pushed edge (stack)'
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
          label: 'Push / Pop / pathTo'
        },
        {
          id: 'edge-discard',
          swatchKind: 'dashedLine',
          colorKey: 'DELETE',
          label: 'Already visited (discard)'
        }
      ];
    },

    helpTitle: 'DFTPaths<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'DFTPaths<V> implements Depth-First Traversal over a generic graph G = (V, E) whose vertices have type V, starting from a chosen source vertex s.',
          'Using an explicit LIFO stack of pending directed edges (v → w), it explores each branch deeply before backtracking and produces a visited order, a spanning tree for the connected component of s, and a parentOf dictionary.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Run DFT (DFTPaths(s)):',
            text: 'Pushes (null → s), repeatedly pops (v → w), and when w ∉ visited marks w visited, records (w → v) in parentOf, adds v–w to the spanning tree, and pushes unvisited incident edges.',
            complexity: 'Time O(|V| + |E|), Space O(|V| + |E|)'
          },
          {
            lead: 'Path To (pathTo(dest)):',
            text: 'Follows parentOf links backward from dest to source across the spanning tree and reverses the vertex sequence.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'Reset:',
            text: 'Clears the traversal, stack, spanning tree, parentOf dictionary, and highlighted paths.',
            complexity: 'O(1)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Auxiliary traversal structures:',
            text: 'Maintains a visited set, a traversal sequence, a parentOf<V, V> dictionary, and a LIFO edge stack holding up to O(|E|) candidate edges in dense graphs.'
          },
          {
            lead: 'Connected components:',
            text: 'Only vertices reachable from source enter visited and parentOf; paths found by DFT are valid component paths rather than guaranteed shortest unweighted paths.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(window);
