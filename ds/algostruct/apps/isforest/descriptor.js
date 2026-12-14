(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.isforest = domains.isforest || {});

  const descriptor = {
    id: 'isforest',
    title: 'IsForest<V>',
    shortLabel: 'Forest Check',
    fullTitle: 'IsForest<V> · Connected-Component Forest Detector',
    subtitle: 'Checks whether an undirected graph is a forest by extracting each component via DFT/BFT in one step, building its induced subgraph, and verifying |E| = |V| − 1',
    drawerTitle: 'Inspector',
    defaultStatus: 'Forest (3 trees, A–I) ready. Click Check Forest to run.',

    getLegendItems() {
      return [
        {
          id: 'unprocessed',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Unprocessed vertex (pending)'
        },
        {
          id: 'processed',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          label: 'Vertex in found component'
        },
        {
          id: 'edge-default',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Graph / subgraph edge'
        },
        {
          id: 'edge-active',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Active component edge'
        },
        {
          id: 'edge-tree',
          swatchKind: 'line',
          thick: true,
          colorKey: 'POSITIVE_LABEL',
          label: 'Verified tree component edge'
        },
        {
          id: 'edge-cycle',
          swatchKind: 'line',
          thick: true,
          colorKey: 'DELETE',
          label: 'Cycle edge (|E| > |V| − 1)'
        }
      ];
    },

    helpTitle: 'IsForest<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'IsForest<V> decides whether an undirected graph G = (V, E) with 0, 1, or more connected components is a forest (every connected component is an acyclic tree).',
          'It maintains a Set of unprocessed vertices (shown in green), marks each discovered component in yellow via a single-step DFT or BFT call, builds its induced subgraph, and checks the tree edge identity |E_c| = |V_c| − 1.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Check Forest (isForest(G)):',
            text: 'Repeatedly picks an unprocessed vertex v, computes its connected component comp via DFT/BFT, removes comp from unprocessed, constructs the induced subgraph sub = subgraph(G, comp), and verifies |sub.E| == |sub.V| − 1.',
            complexity: 'Time O(|V| + |E|), Space O(|V| + |E|)'
          },
          {
            lead: 'Method (DFT / BFT):',
            text: 'Switches whether each connected component is extracted using Depth-First Traversal or Breadth-First Traversal.',
            complexity: 'O(|V_c| + |E_c|)'
          },
          {
            lead: 'Reset / Random:',
            text: 'Restores all vertices to the unprocessed green set or generates a new random undirected graph with 2–3 components.',
            complexity: 'O(1) / O(|V| + |E|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Set of unprocessed vertices:',
            text: 'Because unprocessed is a Set rather than an ordered list, vertices are partitioned dynamically as components are discovered without assuming any fixed index order.'
          },
          {
            lead: 'Induced subgraph tree test:',
            text: 'A connected undirected subgraph on |V_c| ≥ 1 vertices is a tree if and only if it has exactly |V_c| − 1 edges; any higher count proves a cycle exists and immediately falsifies isForest.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
