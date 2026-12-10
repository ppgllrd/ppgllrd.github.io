(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bft = domains.bft || {});

  const descriptor = {
    id: 'bft',
    title: 'BFTPaths<V>',
    shortLabel: 'BFT (Graphs)',
    fullTitle: 'BFTPaths<V> · Breadth-First Traversal',
    subtitle: 'Undirected graph breadth-first traversal with queue, shortest-path spanning tree, parentOf dictionary, and pathTo',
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

    helpTitle: 'BFTPaths<V> · Breadth-First Traversal',
    helpSections: [
      {
        title: 'Overview',
        paragraphs: [
          'Breadth-First Traversal (BFTPaths<V>) systematically explores an undirected graph G = (V, E) level by level starting from a source vertex s. It uses a FIFO queue of pending directed edges (v → w), visiting all vertices at distance d from s before visiting any vertex at distance d + 1.',
          'Because it expands vertices in non-decreasing distance order, the resulting spanning tree and parentOf dictionary guarantee a shortest unweighted path (fewest edges) from s to every reachable vertex.'
        ]
      },
      {
        title: 'How the Algorithm Works',
        bullets: [
          {
            lead: '1. Initialization:',
            text: 'Set visited ← ∅, traversal ← [], parentOf ← ∅, and enqueue the initial dummy edge (null → source) into the empty FIFO queue.'
          },
          {
            lead: '2. Dequeue next edge:',
            text: 'While the queue is not empty, dequeue the front directed edge (v → w) into Edge.'
          },
          {
            lead: '3. Visited test:',
            text: 'If w ∈ visited, discard (v → w) and skip the body of the if-statement (duplicate edges enter the queue when multiple vertices discover w before it reaches the front).'
          },
          {
            lead: '4. Visit vertex:',
            text: 'If w ∉ visited, mark w visited (flashing on the graph), append w to traversal, insert (w → v) into parentOf, and add edge v–w to the Spanning Tree (when v ≠ null).'
          },
          {
            lead: '5. Enqueue adjacent edges:',
            text: 'For each unvisited neighbor u ∈ adj(w) \\ visited, highlight the edge w–u cumulatively and enqueue (w → u) at the rear of the queue one by one in ascending alphabetical order.'
          }
        ]
      },
      {
        title: 'Complexity (Adjacency Lists)',
        bullets: [
          {
            lead: 'Time — BFT(source):',
            text: 'Each vertex is visited and expanded at most once, and each undirected edge {v, w} is inspected at most twice (once from each endpoint), enqueueing and dequeueing at most 2|E| edges. Assuming O(1) expected set/dictionary operations: ',
            complexity: 'O(|V| + |E|)'
          },
          {
            lead: 'Space — BFT(source):',
            text: 'Visited set, traversal list, and parentOf hold up to |V| items; the explicit edge queue can hold up to O(|E|) pending edges in dense graphs: ',
            complexity: 'O(|V| + |E|)'
          },
          {
            lead: 'Time — pathTo(dest):',
            text: 'Follows parentOf links backward from dest to source (at most |V| − 1 hops) and reverses the sequence: ',
            complexity: 'O(|V|)'
          }
        ]
      },
      {
        title: 'Shortest Paths & Disconnected Graphs',
        paragraphs: [
          'After running BFT, select any destination vertex (or click a visited node in the graph) to animate backward path reconstruction via parentOf across the Graph, Spanning Tree, and Dictionary. Every reconstructed path is guaranteed to have the minimum possible number of edges. Tap empty canvas space to clear the highlighted path.',
          'On disconnected graphs, BFT visits only the connected component containing source and reports unreachable destinations cleanly.'
        ]
      },
      {
        title: 'Canvas & View Options',
        paragraphs: [
          'All canvas zones stay in fixed positions so the camera never jumps mid-animation, and the Queue automatically compacts its rows for larger graphs (such as the 4×4 grid). Toggle Pseudocode in View Options to hide the syntax-highlighted code and expand Queue, Graph, and Traversal into the reclaimed space.'
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(window);
