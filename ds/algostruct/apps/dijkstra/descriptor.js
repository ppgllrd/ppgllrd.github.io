(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dijkstra = domains.dijkstra || {});

  const descriptor = {
    id: 'dijkstra',
    title: 'DijkstraPaths<V>',
    shortLabel: 'Dijkstra (Graphs)',
    fullTitle: 'DijkstraPaths<V> · Shortest Paths',
    subtitle: 'Weighted graph shortest paths with a priority queue of extensions (from, to, cost), finalized dictionary, spanning tree, and pathTo',
    drawerTitle: 'Inspector',
    defaultStatus: 'Sample (Trace) (Undirected) ready. Choose a source vertex and click Run Dijkstra.',

    getLegendItems(viewOpts, _theme) {
      const showPaths = Boolean(viewOpts?.showPaths);
      const items = [
        {
          id: 'unseen',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Unseen vertex'
        },
        {
          id: 'finalized',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          label: 'Finalized vertex'
        }
      ];
      if (showPaths) {
        items.push({
          id: 'path-vertex',
          swatchKind: 'dot',
          colorKey: 'HANDLE_BG',
          label: 'Vertex on pathTo'
        });
      }
      items.push(
        {
          id: 'edge-default',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: showPaths ? 'Edge / PQ & pathTo arrows' : 'Edge / PQ arrows'
        },
        {
          id: 'edge-active',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Extension edge being enqueued'
        },
        {
          id: 'edge-tree',
          swatchKind: 'line',
          thick: true,
          colorKey: 'RED',
          label: showPaths ? 'Spanning tree edge' : 'Shortest-path tree edge'
        }
      );
      return items;
    },

    helpTitle: 'DijkstraPaths<V> · Shortest Paths',
    helpSections: [
      {
        title: 'Overview',
        paragraphs: [
          'Dijkstra’s algorithm computes shortest weighted paths from a source vertex s to every reachable vertex in a graph G = (V, E) with non-negative weights (w ≥ 0). Both undirected and directed graphs (with visible edge arrowheads) are supported.',
          'Each vertex is either unseen (green) or finalized (yellow). A min-priority queue stores candidate extensions (from, to, totalCost), and a dictionary records finalized vertices mapped to (optimalCost, parent) in the spanning tree.'
        ]
      },
      {
        title: 'How the Algorithm Works',
        bullets: [
          {
            lead: '1. Initialization:',
            text: 'Start with empty dict, finalized set, and priority queue pq. Enqueue the initial extension (null, source, 0).'
          },
          {
            lead: '2. Dequeue best extension:',
            text: 'While pq is not empty, extract the extension (from, to, cost) with the smallest total cost.'
          },
          {
            lead: '3. Process only if unfinalized:',
            text: 'If to ∉ finalized, finalize to and inspect its outgoing extensions; otherwise discard this obsolete extension.'
          },
          {
            lead: '4. Finalize & record:',
            text: 'Move to into finalized (yellow), insert dict[to] ← (cost, from), and add (from, to) to the shortest-path spanning tree.'
          },
          {
            lead: '5. Enqueue adjacent extensions:',
            text: 'For each unfinalized adjacent vertex (v, w) of to, enqueue the new extension (to, v, cost + w) into pq.'
          }
        ]
      },
      {
        title: 'Complexity (Binary Heap Priority Queue)',
        bullets: [
          {
            lead: 'Time — Dijkstra(source):',
            text: 'Each vertex is finalized once and each edge generates at most one extension pushed into the priority queue (O(log |E|) = O(log |V|) per operation): ',
            complexity: 'O((|V| + |E|) log |V|)'
          },
          {
            lead: 'Space — Dijkstra(source):',
            text: 'The dictionary and finalized set hold up to |V| entries; the priority queue holds up to O(|E|) pending extensions: ',
            complexity: 'O(|V| + |E|)'
          },
          {
            lead: 'Time — pathTo(dest):',
            text: 'Follows parent links backward from dest to source in the dictionary and reverses the sequence: ',
            complexity: 'O(|V|)'
          }
        ]
      },
      {
        title: 'Controls & Path Reconstruction',
        paragraphs: [
          'Choose one of the 5 weighted presets or click Random to generate a new connected weighted graph (6–8 vertices), and switch between Undirected and Directed via Type.',
          'After running Dijkstra, click any finalized vertex (or use Dest + Path To) to animate backward shortest-path reconstruction across the Graph, Spanning Tree, and Dictionary. Click empty canvas space to clear the highlighted path.'
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(window);
