(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kruskal = domains.kruskal || {});

  const descriptor = {
    id: 'kruskal',
    title: 'KruskalMST<V>',
    shortLabel: 'Kruskal MST (Graphs)',
    fullTitle: 'KruskalMST<V> · Minimum Spanning Tree',
    subtitle: 'Generic minimum spanning tree algorithm for weighted undirected graphs using a min-priority queue of edges, Union-Find disjoint sets, and cycle rejection',
    drawerTitle: 'Inspector',
    defaultStatus: 'Sample ready (|V|=5, |E|=7). Click Run Kruskal.',

    getLegendItems() {
      return [
        {
          id: 'singleton',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Singleton vertex (not yet merged)'
        },
        {
          id: 'in-tree',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          label: 'Vertex connected in MST/MSF'
        },
        {
          id: 'edge-default',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Graph edge / PQ & parent arrows'
        },
        {
          id: 'edge-active',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Lightest edge being checked'
        },
        {
          id: 'edge-rejected',
          swatchKind: 'dashedLine',
          colorKey: 'DELETE',
          label: 'Rejected cycle edge (same root)'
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

    helpTitle: 'KruskalMST<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'KruskalMST<V> computes a Minimum Spanning Tree (or Minimum Spanning Forest when the graph is disconnected) over a weighted undirected graph G = (V, E).',
          'A min-priority queue orders all edges strictly by weight w, while a Union-Find (disjoint-set) structure with parent dictionary tracks connected components to reject cycle-forming edges in near-constant time.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Run Kruskal (Kruskal(G)):',
            text: 'Initializes |V| singleton sets and loads all |E| edges into a min-priority queue. Repeatedly extracts the lightest edge (u, v, w), finds roots ru and rv, and adds the edge plus merges components whenever ru ≠ rv.',
            complexity: 'Time O(|E| log |E|), Space O(|V| + |E|)'
          },
          {
            lead: 'Union Mode (By Size / Alphabetical):',
            text: 'Selects whether merging two disjoint-set trees attaches the smaller component under the larger one or breaks ties alphabetically.',
            complexity: 'O(α(|V|)) amortized'
          },
          {
            lead: 'Reset / Random:',
            text: 'Restores singleton components and clears the MST edges or generates a new random planar weighted graph.',
            complexity: 'O(1) / O(|V| + |E|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Priority queue & parent dictionary:',
            text: 'The Union-Find parent dictionary stores exactly |V| entries (each vertex pointing to its parent or itself as root), while the min-priority queue holds up to |E| undirected edges.'
          },
          {
            lead: 'Early stopping & disconnected graphs:',
            text: 'Kruskal stops as soon as |mst| = |V| − 1 edges are accepted (forming a spanning tree) or when the priority queue empties (yielding a Minimum Spanning Forest).'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
