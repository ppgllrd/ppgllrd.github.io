(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.findcycle = domains.findcycle || {});

  const descriptor = {
    id: 'findcycle',
    title: 'FindCycle<V>',
    shortLabel: 'Cycle Finder',
    fullTitle: 'FindCycle<V> · Undirected Cycle Detection & Extraction',
    subtitle: 'Finds and extracts a simple cycle in an undirected graph via step-by-step DFT/BFT over (parent → v) edges, parentOf dictionary, unprocessed set, and LCA trace',
    drawerTitle: 'Inspector',
    defaultStatus: 'Stem + Cycle (A–F) ready. Choose start vertex and click Find Cycle.',

    getLegendItems() {
      return [
        {
          id: 'unprocessed',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Unprocessed vertex'
        },
        {
          id: 'visited',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          label: 'Visited in component'
        },
        {
          id: 'cycle-vertex',
          swatchKind: 'dot',
          colorKey: 'EMPTY_FILL',
          label: 'Vertex on extracted cycle'
        },
        {
          id: 'edge-default',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Graph edge / LCA trace'
        },
        {
          id: 'edge-candidate',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Pushed edge (stack / queue)'
        },
        {
          id: 'edge-tree',
          swatchKind: 'line',
          thick: true,
          colorKey: 'POSITIVE_LABEL',
          label: 'Spanning tree edge'
        },
        {
          id: 'edge-cycle',
          swatchKind: 'line',
          thick: true,
          colorKey: 'DELETE',
          label: 'Extracted simple cycle'
        }
      ];
    },

    helpTitle: 'FindCycle<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'FindCycle<V> detects and extracts a simple cycle in an undirected graph G = (V, E) using either Depth-First Traversal (LIFO stack) or Breadth-First Traversal (FIFO queue).',
          'It tracks unvisited vertices in an unprocessed Set, builds a component spanning tree via a parentOf dictionary without backtracking to immediate parents, and reconstructs the cycle once any edge closes onto an already-visited vertex.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Find Cycle (findCycle(G)):',
            text: 'Iterates over unprocessed vertices, running DFT/BFT over (v → w) edges. When w ∈ parentOf, (v — w) closes a cycle; the simple cycle is extracted by tracing parentOf upward from both v and w to their Lowest Common Ancestor (LCA).',
            complexity: 'Time O(|V| + |E|), Space O(|V| + |E|)'
          },
          {
            lead: 'Method (DFT / BFT):',
            text: 'DFT explores deeply (stack, reverse alphabetical push) and finds the first cycle encountered along a branch; BFT explores level by level (queue) and often discovers a shorter cycle.',
            complexity: 'O(|V| + |E|)'
          },
          {
            lead: 'Reset / Random:',
            text: 'Restores all vertices to unprocessed or generates a random planar cyclic or acyclic graph.',
            complexity: 'O(1) / O(|V| + |E|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Why LCA extraction in parentOf?:',
            text: 'In BFT (and whenever a stem precedes a cycle), the closing edge (v — w) can link two vertices whose ancestor chains meet at an LCA below the root, trimming away any stem vertices outside the cycle.'
          },
          {
            lead: 'Unprocessed Set & sentinel:',
            text: 'Maintaining an unprocessed Set handles disconnected graphs cleanly while a boolean sentinel found exits both loops without inner returns.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
