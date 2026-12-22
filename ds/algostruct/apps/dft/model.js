(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dft = domains.dft || {});
  const gt = AlgoStruct.families.graphTraversal;

  const DFT_PSEUDOCODE = [
    {
      text: 'DFT(source):',
      indent: 0,
      tokens: [
        { t: 'kw', v: 'procedure ' },
        { t: 'fn', v: 'DFT' },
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
      text: 'parentOf ← ∅; stack ← empty',
      indent: 1,
      tokens: [
        { t: 'var', v: 'parentOf' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' },
        { t: 'op', v: '; ' },
        { t: 'var', v: 'stack' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: 'empty' }
      ]
    },
    {
      text: 'stack.push(null → source)',
      indent: 1,
      tokens: [
        { t: 'var', v: 'stack' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'push' },
        { t: 'op', v: '(' },
        { t: 'lit', v: 'null' },
        { t: 'op', v: ' → ' },
        { t: 'var', v: 'source' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'while not stack.isEmpty():',
      indent: 1,
      tokens: [
        { t: 'kw', v: 'while not ' },
        { t: 'var', v: 'stack' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'isEmpty' },
        { t: 'op', v: '():' }
      ]
    },
    {
      text: '(v → w) ← stack.pop()',
      indent: 2,
      tokens: [
        { t: 'op', v: '(' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ' → ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ') ← ' },
        { t: 'var', v: 'stack' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'pop' },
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
      text: 'stack.push(w → u)',
      indent: 4,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'stack' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'push' },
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

  class DftModel {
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
        stack: [],
        stackAction: null,
        pushedCount: 0,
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
        ? `DFT from ${this.state.source} on ${preset.name}: ${this.state.traversal.join(' - ')}.`
        : `${preset.name} ready. Choose a source vertex and click Run DFT.`;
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
        `Path cleared. DFT(${this.state.source}) on ${preset.name}: ${this.state.traversal.join(' - ')}.`
      );
    }

    selectPreset(presetId) {
      this.state = createEmptyState(presetId);
      const preset = getActiveGraph(this.state);
      return this.showCurrent(
        `Loaded ${preset.name} (${preset.nodes.length} vertices, ${preset.edges.length} edges). Click Run DFT.`
      );
    }

    generateRandom(rng) {
      const graph = gt.buildRandomGraph(rng);
      this.state = createEmptyState('random', graph.defaultSource, graph.defaultDest, graph);
      return this.showCurrent(
        `Generated ${graph.name} (${graph.nodes.length} vertices, ${graph.edges.length} edges). Click Run DFT.`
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
      return this.showCurrent(`Source set to ${source}. Click Run DFT to traverse.`);
    }

    resetTraversal() {
      this.state = createEmptyState(this.state.presetId, this.state.source, this.state.dest, this.state.customGraph);
      return this.showCurrent(`Reset traversal on ${getActiveGraph(this.state).name}.`);
    }

    /**
     * Runs exact DFTPaths<V> matching the lecture slides (slides 38–71).
     * Neighbors are sorted alphabetically and pushed in reverse alphabetical
     * order so the alphabetically smallest neighbor sits on top of the stack.
     */
    runDft(sourceOverride) {
      const preset = getActiveGraph(this.state);
      const verts = gt.getVertexIds(preset);
      const source = sourceOverride && verts.includes(sourceOverride) ? sourceOverride : this.state.source;
      const adj = gt.buildAdjacency(preset);

      this.state = createEmptyState(preset.id, source, this.state.dest, this.state.customGraph);
      this.scenes = [];

      const stack = [];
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
          stack: stack.map(e => [e[0], e[1]]),
          stackAction: null,
          pushedCount: 0,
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
        text: `DFT(${source}): initialize visited ← ∅, traversal ← [], parentOf ← ∅, and empty stack.`
      });

      // Step 1: Push dummy edge null → source
      stack.push([null, source]);
      snap({
        stackAction: 'push',
        pushedCount: 1,
        activeLine: 3,
        text: `Push initial dummy edge (null → ${source}) onto stack.`
      });

      while (stack.length > 0) {
        const edge = stack.pop();
        const [v, w] = edge;

        // Pop edge from stack to Edge slot (curved purple arrow + arc flight)
        snap({
          stackAction: 'pop',
          currentEdge: [v, w],
          currentVertex: w,
          activeLine: 5,
          text: `Pop (${gt.formatEdge(v, w)}) from top of stack into Edge.`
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

        // Collect unvisited neighbors and highlight + push them ONE BY ONE cumulatively
        // in reverse alphabetical order so the smallest neighbor ends up on top of the stack.
        const unvisitedNeighbors = (adj[w] || []).filter(u => !visitedSet.has(u));
        if (unvisitedNeighbors.length > 0) {
          const toPush = unvisitedNeighbors.slice().reverse();
          const cumulativeCandidates = [];
          for (let k = 0; k < toPush.length; k++) {
            const u = toPush[k];
            cumulativeCandidates.push([w, u]);
            stack.push([w, u]);
            snap({
              stackAction: 'push',
              pushedCount: 1,
              currentEdge: [v, w],
              currentVertex: w,
              flashVertex: w,
              candidateEdges: cumulativeCandidates.map(e => [e[0], e[1]]),
              newCandidateEdge: [w, u],
              activeLine: 10,
              activeLines: [9, 10],
              text: `Highlight unvisited edge ${w}–${u} and push (${w} → ${u}) onto stack (${k + 1}/${toPush.length}).`
            });
          }
        } else {
          snap({
            currentEdge: [v, w],
            currentVertex: w,
            flashVertex: w,
            activeLine: 9,
            text: `Vertex ${w} has no unvisited adjacent vertices — backtrack.`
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
        text: `DFT(${source}) complete! Stack is empty. Traversal: ${traversal.join(' - ')} (${traversal.length}/${preset.nodes.length} vertices). Click any visited vertex for pathTo.`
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
        return this.showCurrent('Run DFT first before querying pathTo(dest).');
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

  domain.DFT_PSEUDOCODE = DFT_PSEUDOCODE;
  domain.getActiveGraph = getActiveGraph;
  domain.createEmptyState = createEmptyState;
  domain.cloneState = cloneState;
  domain.DftModel = DftModel;
  domain.createModel = state => new DftModel(state);
})(window);
