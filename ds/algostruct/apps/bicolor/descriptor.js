(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bicolor = domains.bicolor || {});

  const descriptor = {
    id: 'bicolor',
    title: 'BiColor<V>',
    shortLabel: '2-Coloring (Graphs)',
    fullTitle: 'BiColor<V> · Bipartite 2-Coloring Checker',
    subtitle: 'Determines whether an undirected graph is 2-colorable using step-by-step DFT/BFT over (parent → v, color) triples, a colorOf dictionary, and contradiction detection',
    drawerTitle: 'Inspector',
    defaultStatus: 'Bipartite Graph (A–H) ready. Choose source and click Check 2-Color.',

    getLegendItems(_viewOpts, theme) {
      return [
        {
          id: 'unvisited',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Unvisited vertex'
        },
        {
          id: 'red-vertex',
          swatchKind: 'dot',
          colorKey: 'DELETE',
          label: 'Assigned color: Red'
        },
        {
          id: 'blue-vertex',
          swatchKind: 'dot',
          colorKey: theme?.IS_DARK ? 'VISIT' : 'PTR_BLUE',
          label: 'Assigned color: Blue'
        },
        {
          id: 'edge-default',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Graph edge'
        },
        {
          id: 'edge-pushed',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Pushed successor triple'
        },
        {
          id: 'edge-compatible',
          swatchKind: 'line',
          thick: true,
          colorKey: 'POSITIVE_LABEL',
          label: 'Compatible assignment edge'
        },
        {
          id: 'edge-conflict',
          swatchKind: 'line',
          thick: true,
          colorKey: 'DELETE',
          label: 'Coloring contradiction'
        }
      ];
    },

    helpTitle: 'BiColor<V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'BiColor<V> determines whether an undirected graph G = (V, E) is 2-colorable (equivalently, bipartite, containing no odd-length cycles) starting from a source vertex.',
          'It runs either DFT (LIFO stack) or BFT (FIFO queue) storing triples (parent → v, color) paired with a colorOf : V → {Red, Blue} dictionary.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Check 2-Color (biColor(G, source)):',
            text: 'Pushes (null → source, Red). When popping (v → w, c), if w ∉ colorOf it sets colorOf[w] ← c and pushes (w → u, ¬c) for u ∈ adj(w) \\ {v}. If w ∈ colorOf and colorOf[w] ≠ c, sets biColored ← false.',
            complexity: 'Time O(|V| + |E|), Space O(|V| + |E|)'
          },
          {
            lead: 'Method (DFT / BFT):',
            text: 'Switches between Depth-First Traversal (stack, pushing successors in reverse alphabetical order) and Breadth-First Traversal (queue, enqueuing alphabetically).',
            complexity: 'O(|V| + |E|)'
          },
          {
            lead: 'Reset / Random:',
            text: 'Clears the colorOf dictionary and container or generates a new random bipartite or odd-cycle planar graph.',
            complexity: 'O(1) / O(|V| + |E|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Why triples (parent → v, color)?:',
            text: 'Tracking the immediate predecessor parent avoids immediately backtracking along the incoming edge (v → parent) and pinpoints the exact edge responsible for each color assignment or contradiction.'
          },
          {
            lead: 'Sentinel termination:',
            text: 'A boolean sentinel biColored keeps the traversal loop structured without inner returns, halting cleanly on the first parity conflict.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
