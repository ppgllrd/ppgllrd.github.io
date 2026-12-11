(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dijkstra = domains.dijkstra || {});

  const descriptor = {
    id: 'dijkstra',
    title: 'DijkstraPaths<V>',
    shortLabel: 'Dijkstra (Graphs)',
    fullTitle: 'DijkstraPaths<V> · Weighted Shortest Paths',
    subtitle: 'Generic shortest-path algorithm for non-negatively weighted directed or undirected graphs using a min-priority queue and optional path recovery',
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

    helpTitle: 'DijkstraPaths<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'DijkstraPaths<V> computes single-source shortest paths over a generic graph G = (V, E) with vertex type V and non-negative edge weights (w >= 0), supporting both directed and undirected edges.',
          'A min-priority queue orders candidate extensions (from, to, totalCost) while a finalized dictionary stores each reachable vertex mapped to its optimal cost (or (optimalCost, parent) when path tracking is enabled).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Run Dijkstra (Dijkstra(source)):',
            text: 'Enqueues (null, source, 0), extracts minimum-cost extensions, finalizes unseen vertices into dict, and enqueues extensions (to, v, cost + w) to unseen neighbors.',
            complexity: 'Time O((|V| + |E|) log |V|), Space O(|V| + |E|)'
          },
          {
            lead: 'Path To (pathTo(dest)):',
            text: 'When path tracking is enabled, follows recorded parent links backward from dest to source and reverses the sequence.',
            complexity: 'O(|V|)'
          },
          {
            lead: 'Reset:',
            text: 'Clears finalized vertices, dictionary entries, the priority queue, and any highlighted shortest path.',
            complexity: 'O(1)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Priority queue & dictionary:',
            text: 'The dictionary and finalized set hold at most |V| entries; the binary-heap priority queue may hold up to O(|E|) candidate extensions in memory simultaneously.'
          },
          {
            lead: 'Costs-only vs. path recovery:',
            text: 'Storing only optimal distances requires one cost per vertex, whereas full path reconstruction stores (optimalCost, parent) pairs to recover exact routes.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(window);
