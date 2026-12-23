(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kahn = domains.kahn || {});

  const descriptor = {
    id: 'kahn',
    title: 'Kahn · Topological Sort',
    shortLabel: 'Kahn (Topo Sort)',
    fullTitle: 'Kahn<V> · Topological Sort & Directed Cycle Detection',
    subtitle: 'Computes a topological ordering on a directed graph via live inDegree dictionary, FIFO Queue or lexicographical Min-PQ, relaxed edge dimming, and blocked-subgraph cycle detection',
    drawerTitle: 'Inspector',
    defaultStatus: 'Diamond DAG (A–G) ready. Choose Queue or Min-PQ and click Run Kahn.',

    getLegendItems() {
      return [
        {
          id: 'waiting',
          swatchKind: 'dot',
          colorKey: 'NODE_PTR_BG',
          label: 'Waiting vertex (inDegree > 0)'
        },
        {
          id: 'ready',
          swatchKind: 'dot',
          colorKey: 'NODE_VAL_BG',
          label: 'Ready source (inDegree = 0)'
        },
        {
          id: 'emitted',
          swatchKind: 'dot',
          colorKey: 'GRAPH_VISITED_BG',
          label: 'Placed in topological order'
        },
        {
          id: 'blocked',
          swatchKind: 'dot',
          colorKey: 'MISS_CELL_BG',
          label: 'Blocked on directed cycle'
        },
        {
          id: 'edge-active',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Unconsumed directed edge'
        },
        {
          id: 'edge-relax',
          swatchKind: 'line',
          thick: true,
          colorKey: 'PATH_EDGE',
          label: 'Relaxing outgoing edge'
        },
        {
          id: 'edge-consumed',
          swatchKind: 'line',
          colorKey: 'INACTIVE_STROKE',
          label: 'Consumed edge (dashed)'
        },
        {
          id: 'edge-cycle',
          swatchKind: 'line',
          thick: true,
          colorKey: 'DELETE',
          label: 'Cycle / blocked subgraph edge'
        }
      ];
    },

    helpTitle: 'Kahn<V> Topological Sort',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Kahn\'s algorithm orders the vertices of a directed graph G = (V, E) such that every directed edge (u → w) goes from earlier u to later w in the sequence, or proves that a directed cycle prevents a full ordering.',
          'It maintains a live inDegree[v] dictionary counting remaining incoming edges per vertex alongside a zero-in-degree container (a FIFO Queue or a lexicographical Min-PQ) and progressively appends emitted vertices to the topological order.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Run Kahn (topologicalSort(G)):',
            text: 'Computes initial in-degrees, seeds all vertices with inDegree = 0, then repeatedly removes u, appends it to order, consumes each outgoing edge (u → w), decrements inDegree[w], and enqueues w as soon as inDegree[w] hits 0.',
            complexity: 'Time O(|V| + |E|) with Queue, O((|V| + |E|) log |V|) with Min-PQ'
          },
          {
            lead: 'Container Mode (Queue vs Min-PQ):',
            text: 'Any vertex with inDegree = 0 may be emitted next; FIFO Queue yields a level-by-level topological order whereas Min-PQ produces the lexicographically smallest valid topological order.',
            complexity: 'Space O(|V| + |E|)'
          },
          {
            lead: 'Cycle Detection:',
            text: 'If the container empties while |order| < |V|, the graph contains at least one directed cycle; the remaining vertices with inDegree > 0 highlight the blocked cyclic subgraph.',
            complexity: 'O(|V| + |E|)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Non-destructive edge relaxation:',
            text: 'Rather than mutating G in memory, decrementing inDegree[w] when processing u → w tracks consumed edges monotonically so edges visually dim without destroying the original adjacency lists.'
          },
          {
            lead: 'Linearized DAG view:',
            text: 'Ordering vertices left-to-right by their emitted rank transforms every edge (u → w) in a DAG into a purely forward-pointing left-to-right arc, verifying the partial-order invariant at a glance.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
