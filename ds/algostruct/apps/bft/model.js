(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bft = domains.bft || {});
  const gt = AlgoStruct.families.graphTraversal;

  const BFT_PSEUDOCODE = [
    {
      text: 'BFT(source):',
      indent: 0,
      tokens: [
        { t: 'kw', v: 'procedure ' },
        { t: 'fn', v: 'BFT' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'source' },
        { t: 'op', v: '):' }
      ]
    },
    {
      text: 'visited ← ∅; traversal ← []',
      indent: 1,
      tokens: [
        { t: 'var', v: 'visited' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' },
        { t: 'op', v: '; ' },
        { t: 'var', v: 'traversal' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '[]' }
      ]
    },
    {
      text: 'parentOf ← ∅; queue ← empty',
      indent: 1,
      tokens: [
        { t: 'var', v: 'parentOf' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' },
        { t: 'op', v: '; ' },
        { t: 'var', v: 'queue' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: 'empty' }
      ]
    },
    {
      text: 'queue.enqueue(null → source)',
      indent: 1,
      tokens: [
        { t: 'var', v: 'queue' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'enqueue' },
        { t: 'op', v: '(' },
        { t: 'lit', v: 'null' },
        { t: 'op', v: ' → ' },
        { t: 'var', v: 'source' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'while not queue.isEmpty():',
      indent: 1,
      tokens: [
        { t: 'kw', v: 'while not ' },
        { t: 'var', v: 'queue' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'isEmpty' },
        { t: 'op', v: '():' }
      ]
    },
    {
      text: '(v → w) ← queue.dequeue()',
      indent: 2,
      tokens: [
        { t: 'op', v: '(' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ' → ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ') ← ' },
        { t: 'var', v: 'queue' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'dequeue' },
        { t: 'op', v: '()' }
      ]
    },
    {
      text: 'if w ∉ visited:',
      indent: 2,
      isIfCheck: true,
      tokens: [
        { t: 'kw', v: 'if ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ' ∉ ' },
        { t: 'var', v: 'visited' },
        { t: 'op', v: ':' }
      ]
    },
    {
      text: 'visited.add(w); traversal.append(w)',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'visited' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'add' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'w' },
        { t: 'op', v: '); ' },
        { t: 'var', v: 'traversal' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'append' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'parentOf.insert(w → v)',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'parentOf' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'insert' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ' → ' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'for each u ∈ adj(w) \\ visited:',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'kw', v: 'for each ' },
        { t: 'var', v: 'u' },
        { t: 'op', v: ' ∈ ' },
        { t: 'fn', v: 'adj' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ') \\ ' },
        { t: 'var', v: 'visited' },
        { t: 'op', v: ':' }
      ]
    },
    {
      text: 'queue.enqueue(w → u)',
      indent: 4,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'queue' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'enqueue' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ' → ' },
        { t: 'var', v: 'u' },
        { t: 'op', v: ')' }
      ]
    }
  ];

  function getActiveGraph(state) {
    if (state?.presetId === 'random' && state.customGraph) {
      return state.customGraph;
    }
    return gt.getPreset(state?.presetId || 'slides');
  }

  function createEmptyState(presetId, source, dest, customGraph = null) {
    const resolvedId = presetId === 'random' && customGraph ? 'random' : gt.getPreset(presetId || 'slides').id;
    const preset = resolvedId === 'random' ? gt.cloneGraph(customGraph) : gt.getPreset(resolvedId);
    const verts = gt.getVertexIds(preset);
    const src = source && verts.includes(source) ? source : preset.defaultSource;
    const dst = dest && verts.includes(dest) ? dest : preset.defaultDest;
    return {
      presetId: preset.id,
      customGraph: resolvedId === 'random' ? gt.cloneGraph(preset) : null,
      source: src,
      dest: dst,
      hasRun: false,
      visited: [],
      traversal: [],
      parentOf: {},
      dictOrder: [],
      treeEdges: [],
      lastPath: null
    };
  }

  function cloneState(st) {
    return {
      presetId: st.presetId,
      customGraph: st.customGraph ? gt.cloneGraph(st.customGraph) : null,
      source: st.source,
      dest: st.dest,
      hasRun: Boolean(st.hasRun),
      visited: (st.visited || []).slice(),
      traversal: (st.traversal || []).slice(),
      parentOf: { ...(st.parentOf || {}) },
      dictOrder: (st.dictOrder || []).map(e => [e[0], e[1]]),
      treeEdges: (st.treeEdges || []).map(e => [e[0], e[1]]),
      lastPath: st.lastPath ? st.lastPath.slice() : null
    };
  }

  class BftModel {
    constructor(initialState) {
      this.state = cloneState(initialState || createEmptyState('slides'));
      this.scenes = [];
    }

    getState() {
      return cloneState(this.state);
    }

    _makeScene(overrides) {
      return {
        presetId: this.state.presetId,
        customGraph: this.state.customGraph ? gt.cloneGraph(this.state.customGraph) : null,
        source: this.state.source,
        dest: this.state.dest,
        hasRun: this.state.hasRun,
        queue: [],
        queueAction: null,
        enqueuedCount: 0,
        currentEdge: null,
        currentVertex: null,
        alreadyVisited: false,
        visited: this.state.visited.slice(),
        traversal: this.state.traversal.slice(),
        newVisited: null,
        parentOf: { ...this.state.parentOf },
        dictOrder: this.state.dictOrder.map(e => [e[0], e[1]]),
        newDictKey: null,
        treeEdges: this.state.treeEdges.map(e => [e[0], e[1]]),
        candidateEdges: [],
        activeLine: -1,
        activeLines: [],
        pathTrace: null,
        completed: false,
        text: '',
        pause: true,
        ...(overrides || {})
      };
    }

    showCurrent(statusMsg) {
      this.scenes = [];
      const preset = getActiveGraph(this.state);
      const defaultMsg = this.state.hasRun
        ? `BFT from ${this.state.source} on ${preset.name}: ${this.state.traversal.join(' - ')}.`
        : `${preset.name} ready. Choose a source vertex and click Run BFT.`;
      this.scenes.push(
        this._makeScene({
          completed: this.state.hasRun,
          text: statusMsg || defaultMsg,
          pause: false
        })
      );
      return this.scenes;
    }

    clearPath() {
      this.state.lastPath = null;
      const preset = getActiveGraph(this.state);
      return this.showCurrent(
        `Path cleared. BFT(${this.state.source}) on ${preset.name}: ${this.state.traversal.join(' - ')}.`
      );
    }

    selectPreset(presetId) {
      this.state = createEmptyState(presetId);
      const preset = getActiveGraph(this.state);
      return this.showCurrent(
        `Loaded ${preset.name} (${preset.nodes.length} vertices, ${preset.edges.length} edges). Click Run BFT.`
      );
    }

    generateRandom(rng) {
      const graph = gt.buildRandomGraph(rng);
      this.state = createEmptyState('random', graph.defaultSource, graph.defaultDest, graph);
      return this.showCurrent(
        `Generated ${graph.name} (${graph.nodes.length} vertices, ${graph.edges.length} edges). Click Run BFT.`
      );
    }

    setSource(source) {
      const preset = getActiveGraph(this.state);
      const verts = gt.getVertexIds(preset);
      if (!verts.includes(source)) return this.scenes;
      if (this.state.hasRun) {
        this.state = createEmptyState(this.state.presetId, source, this.state.dest, this.state.customGraph);
      } else {
        this.state.source = source;
      }
      return this.showCurrent(`Source set to ${source}. Click Run BFT to traverse.`);
    }

    resetTraversal() {
      this.state = createEmptyState(this.state.presetId, this.state.source, this.state.dest, this.state.customGraph);
      return this.showCurrent(`Reset traversal on ${getActiveGraph(this.state).name}.`);
    }

    /**
     * Runs exact BFTPaths<V> using a FIFO queue of pending directed edges.
     * Unvisited neighbors are highlighted and enqueued one by one in ascending
     * alphabetical order so vertices at each distance are visited alphabetically.
     */
    runBft(sourceOverride) {
      const preset = getActiveGraph(this.state);
      const verts = gt.getVertexIds(preset);
      const source = sourceOverride && verts.includes(sourceOverride) ? sourceOverride : this.state.source;
      const adj = gt.buildAdjacency(preset);

      this.state = createEmptyState(preset.id, source, this.state.dest, this.state.customGraph);
      this.scenes = [];

      const queue = [];
      const visited = [];
      const visitedSet = new Set();
      const traversal = [];
      const parentOf = {};
      const dictOrder = [];
      const treeEdges = [];

      const snap = extra => {
        this.scenes.push({
          presetId: preset.id,
          customGraph: this.state.customGraph ? gt.cloneGraph(this.state.customGraph) : null,
          source,
          dest: this.state.dest,
          hasRun: false,
          queue: queue.map(e => [e[0], e[1]]),
          queueAction: null,
          enqueuedCount: 0,
          currentEdge: null,
          currentVertex: null,
          alreadyVisited: false,
          visited: visited.slice(),
          traversal: traversal.slice(),
          newVisited: null,
          parentOf: { ...parentOf },
          dictOrder: dictOrder.map(e => [e[0], e[1]]),
          newDictKey: null,
          treeEdges: treeEdges.map(e => [e[0], e[1]]),
          candidateEdges: [],
          activeLine: -1,
          activeLines: [],
          pathTrace: null,
          completed: false,
          text: '',
          pause: true,
          ...extra
        });
      };

      // Step 0: Initialize structures
      snap({
        activeLine: 1,
        activeLines: [1, 2],
        text: `BFT(${source}): initialize visited ← ∅, traversal ← [], parentOf ← ∅, and empty queue.`
      });

      // Step 1: Enqueue dummy edge null → source
      queue.push([null, source]);
      snap({
        queueAction: 'enqueue',
        enqueuedCount: 1,
        activeLine: 3,
        text: `Enqueue initial dummy edge (null → ${source}) at rear of queue.`
      });

      while (queue.length > 0) {
        const edge = queue.shift();
        const [v, w] = edge;

        // Dequeue edge from front of queue to Edge slot (curved purple arrow + arc flight)
        snap({
          queueAction: 'dequeue',
          currentEdge: [v, w],
          currentVertex: w,
          activeLine: 5,
          text: `Dequeue (${gt.formatEdge(v, w)}) from front of queue into Edge.`
        });

        if (visitedSet.has(w)) {
          // Already visited: dim if-body and label "w already visited"
          snap({
            currentEdge: [v, w],
            currentVertex: null,
            alreadyVisited: true,
            activeLine: 6,
            text: `Check ${w} ∉ visited: false — ${w} is already visited, discard (${gt.formatEdge(v, w)}).`
          });
          continue;
        }

        // Visit w, append to traversal, record tree edge & parentOf[w] = v
        visitedSet.add(w);
        visited.push(w);
        traversal.push(w);
        parentOf[w] = v;
        dictOrder.push([w, v]);
        if (v !== null) {
          treeEdges.push([v, w]);
        }

        snap({
          currentEdge: [v, w],
          currentVertex: w,
          flashVertex: w,
          newVisited: w,
          newDictKey: w,
          activeLine: 7,
          activeLines: [7, 8],
          text:
            v === null
              ? `Visit source ${w}: append ${w} to traversal and insert parentOf[${w}] = null.`
              : `Visit ${w} via (${v} → ${w}): add tree edge ${v}–${w}, append ${w} to traversal, insert parentOf[${w}] = ${v}.`
        });

        // Collect unvisited neighbors and highlight + enqueue them ONE BY ONE cumulatively
        // in ascending alphabetical order (FIFO preserves alphabetical level order).
        const unvisitedNeighbors = (adj[w] || []).filter(u => !visitedSet.has(u));
        if (unvisitedNeighbors.length > 0) {
          const cumulativeCandidates = [];
          for (let k = 0; k < unvisitedNeighbors.length; k++) {
            const u = unvisitedNeighbors[k];
            cumulativeCandidates.push([w, u]);
            queue.push([w, u]);
            snap({
              queueAction: 'enqueue',
              enqueuedCount: 1,
              currentEdge: [v, w],
              currentVertex: w,
              flashVertex: w,
              candidateEdges: cumulativeCandidates.map(e => [e[0], e[1]]),
              newCandidateEdge: [w, u],
              activeLine: 10,
              activeLines: [9, 10],
              text: `Highlight unvisited edge ${w}–${u} and enqueue (${w} → ${u}) at rear of queue (${k + 1}/${unvisitedNeighbors.length}).`
            });
          }
        } else {
          snap({
            currentEdge: [v, w],
            currentVertex: w,
            flashVertex: w,
            activeLine: 9,
            text: `Vertex ${w} has no unvisited adjacent vertices — continue with next edge in queue.`
          });
        }
      }

      // Commit final state
      this.state.hasRun = true;
      this.state.visited = visited.slice();
      this.state.traversal = traversal.slice();
      this.state.parentOf = { ...parentOf };
      this.state.dictOrder = dictOrder.map(e => [e[0], e[1]]);
      this.state.treeEdges = treeEdges.map(e => [e[0], e[1]]);
      this.state.lastPath = null;

      snap({
        hasRun: true,
        completed: true,
        activeLine: 4,
        text: `BFT(${source}) complete! Queue is empty. Traversal: ${traversal.join(' - ')} (${traversal.length}/${preset.nodes.length} vertices). Click any visited vertex for shortest pathTo.`
      });

      return this.scenes;
    }

    runPathTo(destOverride) {
      const preset = getActiveGraph(this.state);
      const verts = gt.getVertexIds(preset);
      const dest = destOverride && verts.includes(destOverride) ? destOverride : this.state.dest;
      this.state.dest = dest;
      this.scenes = [];

      if (!this.state.hasRun) {
        return this.showCurrent('Run BFT first before querying pathTo(dest).');
      }

      const result = gt.buildPathToScenes(this.state, dest, extra =>
        this._makeScene({
          completed: true,
          ...extra
        })
      );

      this.state.lastPath = result.found ? result.path.slice() : null;
      this.scenes = result.scenes;
      return this.scenes;
    }
  }

  domain.BFT_PSEUDOCODE = BFT_PSEUDOCODE;
  domain.getActiveGraph = getActiveGraph;
  domain.createEmptyState = createEmptyState;
  domain.cloneState = cloneState;
  domain.BftModel = BftModel;
  domain.createModel = state => new BftModel(state);
})(window);
