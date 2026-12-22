const NODE_COLOR_DEFAULT_BG = '#B0F9B0', NODE_COLOR_DEFAULT_BORDER = '#B0F9B0';
const NODE_COLOR_VISITED_BG = '#FFFF33', NODE_COLOR_VISITED_BORDER = '#FFFF33';
const NODE_COLOR_CURRENT_BG = '#CC99FF', NODE_COLOR_CURRENT_BORDER = '#CC99FF';
const NODE_COLOR_CONSIDERING_BORDER = '#7F00FF', NODE_COLOR_LABEL = '#E60000';
const EDGE_COLOR_DEFAULT = '#1668BD', EDGE_COLOR_TREE = '#cc0000', EDGE_COLOR_CONSIDERED = '#7F00FF';
        // --- Predefined Graphs ---
        const predefinedGraphs = {
          graph1: {
            nodes: [{
              id: 1,
              label: 'A', y: -175, x: -225
            }, {
              id: 2,
              label: 'B', y: -50, x: -125
            }, {
              id: 3,
              label: 'C', y: -175, x: 75
            }, {
              id: 4,
              label: 'D', y: 175, x: -225
            }, {
              id: 5,
              label: 'E', y: 175, x: 75
            }, {
              id: 6,
              label: 'F', y: 75, x: -125
            }, {
              id: 7,
              label: 'G', y: -50, x: 225
            }, {
              id: 8,
              label: 'H', y: -50, x: 75
            }],
            edges: [{
              from: 1,
              to: 3
            }, {
              from: 1,
              to: 4
            }, {
              from: 1,
              to: 8
            }, {
              from: 2,
              to: 8
            }, {
              from: 3,
              to: 7
            }, {
              from: 4,
              to: 5
            }, {
              from: 4,
              to: 6
            }, {
              from: 5,
              to: 6
            }, {
              from: 5,
              to: 7
            }, {
              from: 5,
              to: 8
            }],
            physics: {
                enabled: false
            }
          }
        };
        function generateCustomRandomGraph(minNodes = 8, maxNodes = 25) {
          const nodes = [];
          const edges = [];
          const edgeSet = new Set();
          const numNodes = Math.floor(Math.random() * (maxNodes - minNodes + 1)) + minNodes;
          for (let i = 1; i <= numNodes; i++) nodes.push({
            id: i,
            label: ` ${String.fromCharCode('A'.charCodeAt(0) + i - 1)} `
          });
          if (numNodes <= 1) return {
            nodes,
            edges
          };
          const desiredDegrees = new Array(numNodes + 1).fill(0);
          let totalDesiredDegreeSum = 0;
          const degreeProbRanges = [{
            degree: 0,
            weight: 5
          }, {
            degree: 1,
            weight: 20
          }, {
            degree: 2,
            weight: 30
          }, {
            degree: 3,
            weight: 30
          }, {
            degree: 4,
            weight: 10
          }, {
            degree: 5,
            weight: 5
          }];
          const totalWeight = degreeProbRanges.reduce((sum, item) => sum + item.weight, 0);
          for (let i = 1; i <= numNodes; i++) {
            const rand = Math.random() * totalWeight;
            let cumulativeWeight = 0;
            for (const range of degreeProbRanges) {
              cumulativeWeight += range.weight;
              if (rand <= cumulativeWeight) {
                desiredDegrees[i] = Math.min(range.degree, numNodes - 1);
                break;
              }
            }
            totalDesiredDegreeSum += desiredDegrees[i];
          }
          while (totalDesiredDegreeSum % 2 !== 0) {
            const nodeToAdjust = Math.floor(Math.random() * numNodes) + 1;
            if (desiredDegrees[nodeToAdjust] < Math.min(4, numNodes - 1)) {
              desiredDegrees[nodeToAdjust]++;
              totalDesiredDegreeSum++;
            } else if (desiredDegrees[nodeToAdjust] > 0) {
              desiredDegrees[nodeToAdjust]--;
              totalDesiredDegreeSum--;
            }
          }
          const nodesNeedingEdges = [];
          for (let i = 1; i <= numNodes; i++) {
            if (desiredDegrees[i] > 0) nodesNeedingEdges.push([i, desiredDegrees[i]]);
          }
          let attempts = 0;
          const maxAttempts = numNodes * numNodes * 2;
          while (nodesNeedingEdges.length >= 2 && attempts < maxAttempts) {
            attempts++;
            nodesNeedingEdges.sort(() => Math.random() - 0.5);
            const [nodeA, degreeA] = nodesNeedingEdges[0];
            const [nodeB, degreeB] = nodesNeedingEdges[1];
            if (nodeA === nodeB) continue;
            const edgeKey = `${Math.min(nodeA, nodeB)}-${Math.max(nodeA, nodeB)}`;
            if (!edgeSet.has(edgeKey)) {
              edges.push({
                from: nodeA,
                to: nodeB,
                id: `e-${nodeA}-${nodeB}`
              });
              edgeSet.add(edgeKey);
              nodesNeedingEdges[0][1]--;
              nodesNeedingEdges[1][1]--;
              if (nodesNeedingEdges[1][1] === 0) nodesNeedingEdges.splice(1, 1);
              if (nodesNeedingEdges[0][1] === 0) nodesNeedingEdges.splice(0, 1);
              attempts = 0;
            }
          }
          if (attempts >= maxAttempts) console.warn("generateCustomRandomGraph: Reached max attempts...");
          edges.forEach((edge, index) => {
            if (!edge.id) edge.id = `e-${index}`;
          });
          return {
            nodes,
            edges,
            physics: {
                    enabled: true,
                    solver: 'barnesHut',
                    barnesHut: {
                        gravitationalConstant: -8000,
                        centralGravity: 0.3,
                        springLength: 100,
                        springConstant: 0.02,
                        damping: 0.08
                    },
                    stabilization: {
                        iterations: 250
                    }
                }
          };
        }

        function generateCompleteGraph() {
          let n = Math.floor(Math.random() * 4) + 5;
          if (n < 1) n = 1;
          if (n > 25) n = 25;
          const nodes = [];
          const edges = [];
          const r = 500;
          for (let i = 1; i <= n; i++) {
            const alpha = (i - 1) * (2 * Math.PI) / n;
            const x = Math.round(r * Math.cos(alpha));
            const y = Math.round(r * Math.sin(alpha));
            nodes.push({
              id: i,
              label: ` ${String.fromCharCode('A'.charCodeAt(0) + i - 1)} `,
              x: x,
              y: y
            });
            for (let j = i + 1; j <= n; j++) edges.push({
              from: i,
              to: j,
              id: `e-${i}-${j}`
            });
          }
          return {
            nodes,
            edges,
            physics: {
                    enabled: true,
                    solver: 'barnesHut',
                    barnesHut: {
                        gravitationalConstant: -2000,
                        centralGravity: 0.3,
                        springLength: 225,
                        springConstant: 0.2,
                        damping: 0.2
                    },
                    stabilization: {
                        iterations: 250
                    }
                }
          };
        }

        function generateCycleGraph() {
          let n = Math.floor(Math.random() * 10) + 5;
          if (n < 3) n = 3;
          if (n > 25) n = 25;
          const nodes = [];
          const edges = [];
          for (let i = 1; i <= n; i++) {
            nodes.push({
              id: i,
              label: ` ${String.fromCharCode('A'.charCodeAt(0) + i - 1)} `
            });
            const nextNode = (i === n) ? 1 : i + 1;
            edges.push({
              from: i,
              to: nextNode,
              id: `e-${i}-${nextNode}`
            });
          }
          return {
            nodes,
            edges
          };
        }

        function generateStarGraph() {
          let n = Math.floor(Math.random() * 10) + 5;
          if (n < 2) n = 2;
          if (n > 25) n = 25;
          const nodes = [];
          const edges = [];
          const centerNodeId = 1;
          nodes.push({
            id: centerNodeId,
            label: ` A `
          });
          for (let i = 2; i <= n; i++) {
            nodes.push({
              id: i,
              label: ` ${String.fromCharCode('B'.charCodeAt(0) + i - 2)} `
            });
            edges.push({
              from: centerNodeId,
              to: i,
              id: `e-${centerNodeId}-${i}`
            });
          }
          return {
            nodes,
            edges
          };
        }

        function generateGridGraph() {
          let rows = Math.floor(Math.random() * 5) + 2;
          let cols = Math.floor(Math.random() * 5) + 4;

          if (rows < 1) rows = 1;
          if (cols < 1) cols = 1;
          if (rows * cols > 25) {
            cols = Math.floor(Math.min(cols, 25 / rows));
          }
          const nodes = [];
          const edges = [];
          const edgeSet = new Set();

          function getNodeId(r, c) {
            return r * cols + c + 1;
          }
          let i = 0;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const nodeId = getNodeId(r, c);
              nodes.push({
                id: nodeId,
                label: ` ${String.fromCharCode('A'.charCodeAt(0) + i)} `
              });
              i++;
              if (c + 1 < cols) {
                const rightNeighborId = getNodeId(r, c + 1);
                const edgeKey = `${Math.min(nodeId, rightNeighborId)}-${Math.max(nodeId, rightNeighborId)}`;
                if (!edgeSet.has(edgeKey)) {
                  edges.push({
                    from: nodeId,
                    to: rightNeighborId,
                    id: `e-${nodeId}-${rightNeighborId}`
                  });
                  edgeSet.add(edgeKey);
                }
              }
              if (r + 1 < rows) {
                const bottomNeighborId = getNodeId(r + 1, c);
                const edgeKey = `${Math.min(nodeId, bottomNeighborId)}-${Math.max(nodeId, bottomNeighborId)}`;
                if (!edgeSet.has(edgeKey)) {
                  edges.push({
                    from: nodeId,
                    to: bottomNeighborId,
                    id: `e-${nodeId}-${bottomNeighborId}`
                  });
                  edgeSet.add(edgeKey);
                }
              }
            }
          }
          return {
            nodes,
            edges
          };
        }

        function generateBinaryTree() {
          const levels = Math.floor(Math.random() * 7) + 3;

          const nodes = [];
          const edges = [];
          let nodeIdCounter = 0;

          function addNodeAndChildren(level, parentId) {
            if (level > levels || nodeIdCounter > 25) return;
            const currentNodeId = nodeIdCounter++;
            nodes.push({
              id: currentNodeId,
              label: ` ${String.fromCharCode('A'.charCodeAt(0) + nodeIdCounter - 1)} `
            });
            if (parentId !== null) edges.push({
              from: parentId,
              to: currentNodeId,
              id: `e-${parentId}-${currentNodeId}`
            });
            if (level < levels && nodeIdCounter <= 25) {
              addNodeAndChildren(level + 1, currentNodeId);
              if (nodeIdCounter <= 25) addNodeAndChildren(level + 1, currentNodeId);
            }
          }
          addNodeAndChildren(1, null);
          return {
            nodes,
            edges,
            physics: {
                    enabled: true,
                    solver: 'barnesHut',
                    barnesHut: {
                        gravitationalConstant: -8000,
                        centralGravity: 0.3,
                        springLength: 50,
                        springConstant: 0.05,
                        damping: 0.035
                    },
                    stabilization: {
                        iterations: 250
                    }
                }
          };
        }

        function generateBridgeGraph() {
          let sizePerComponent = Math.floor(Math.random() * 12) + 6;

          if (sizePerComponent < 2) sizePerComponent = 2;
          if (sizePerComponent * 2 > 25) sizePerComponent = Math.floor(25 / 2) - 1;
          const graph1 = generateCustomRandomGraphInternal(1, sizePerComponent);
          const graph2 = generateCustomRandomGraphInternal(sizePerComponent + 1, sizePerComponent);
          const bridgeNode1 = 1 + Math.floor(Math.random() * graph1.nodes.length);
          const bridgeNode2 = (sizePerComponent + 1) + Math.floor(Math.random() * graph2.nodes.length);
          const nodes = [...graph1.nodes, ...graph2.nodes];
          const edges = [...graph1.edges, ...graph2.edges];
          edges.push({
            from: bridgeNode1,
            to: bridgeNode2,
            id: `e-bridge-${bridgeNode1}-${bridgeNode2}`
          });
          return {
            nodes,
            edges,
            physics: {
                    enabled: true,
                    solver: 'barnesHut',
                    barnesHut: {
                        gravitationalConstant: -8000,
                        centralGravity: 0.3,
                        springLength: 150,
                        springConstant: 0.02,
                        damping: 0.06
                    },
                    stabilization: {
                        iterations: 250
                    }
                }
          };
        }

        function generateCustomRandomGraphInternal(idOffset, numNodes) {
          const nodes = [];
          const edges = [];
          const edgeSet = new Set();
          if (numNodes <= 0) return {
            nodes,
            edges
          };
          for (let i = 0; i < numNodes; i++) {
            const nodeId = idOffset + i;
            nodes.push({
              id: nodeId,
              label: ` ${String.fromCharCode('A'.charCodeAt(0) + nodeId - 1)} `
            });
          }
          if (numNodes <= 1) return {
            nodes,
            edges
          };
          const edgeProb = 0.4;
          for (let i = 0; i < numNodes; i++) {
            for (let j = i + 1; j < numNodes; j++) {
              if (Math.random() < edgeProb) {
                const nodeA = idOffset + i;
                const nodeB = idOffset + j;
                const edgeKey = `${Math.min(nodeA, nodeB)}-${Math.max(nodeA, nodeB)}`;
                if (!edgeSet.has(edgeKey)) {
                  edges.push({
                    from: nodeA,
                    to: nodeB,
                    id: `e-${nodeA}-${nodeB}`
                  });
                  edgeSet.add(edgeKey);
                }
              }
            }
          }
          edges.forEach((edge, index) => {
            if (!edge.id) edge.id = `e-${idOffset}-${index}`;
          });
          return {
            nodes,
            edges
          };
        }
        // --- END NEW GRAPH GENERATION FUNCTIONS ---

export function makeGraph(name) {
  const factories = { weightedRandom: generateCustomRandomGraph, complete7: generateCompleteGraph,
    cycle10: generateCycleGraph, star12: generateStarGraph, grid5x5: generateGridGraph,
    tree5: generateBinaryTree, bridge8: generateBridgeGraph };
  if (name === 'graph1') return structuredClone(predefinedGraphs.graph1);
  if (!factories[name]) throw new RangeError(`Unknown graph: ${name}`);
  return factories[name]();
}
export function traversal(graph, start, depthFirst) {
  const currentGraphData = structuredClone(graph);
  const currentVisSizes = { nodeSize: 24, fontSize: 18, edgeWidth: 2, treeEdgeWidth: 3 };
  const allNodesMap = new Map(currentGraphData.nodes.map(n => [n.id, n]));
  let algorithmSteps = [];
  const getNodeLabel = id => id == null ? null : (allNodesMap.get(id)?.label ?? `ID ${id}`).trim();
  const reconstructAndFormatPath = (id, parents) => {
    const path = []; while (id != null) { path.unshift(getNodeLabel(id)); id = parents.get(id); }
    return `Path: ${path.join(' → ')}`;
  };
  const cloneMapValues = map => [...map.values()].map(value => ({ ...value,
    color: typeof value.color === 'object' && value.color !== null ? { ...value.color } : value.color,
    font: value.font ? { ...value.font } : value.font }));
  const buildAdjacencyList = edges => { const adj = new Map(); for (const e of edges) {
    if (!adj.has(e.from)) adj.set(e.from, []); if (!adj.has(e.to)) adj.set(e.to, []);
    adj.get(e.from).push(e.to); adj.get(e.to).push(e.from);
  } return adj; };
  const addStep = (line, pending, visited, parentMap, sequence, v, w, u, action, graphNodesState, graphEdgesState, treeNodesState, treeEdgesState) => {
    algorithmSteps.push({ line, pending, visited, parentMap, visitedSequence: sequence, currentV: v, currentW: w, currentU: u,
      action, graphNodeUpdates: graphNodesState, graphEdgeUpdates: graphEdgesState, treeNodeUpdates: treeNodesState, treeEdgeUpdates: treeEdgesState });
  };
        function simulateBFT(startNodeId) {
          algorithmSteps = [];
          const localGraphNodes = new Map();
          const localGraphEdges = new Map();
          const localTreeNodes = new Map();
          const localTreeEdges = new Map();

          currentGraphData.nodes.forEach(n => localGraphNodes.set(n.id, {
            id: n.id,
            label: n.label,
            size: currentVisSizes.nodeSize,
            color: {
              background: NODE_COLOR_DEFAULT_BG,
              border: NODE_COLOR_DEFAULT_BORDER
            },
            font: {
              size: currentVisSizes.fontSize,
              color: NODE_COLOR_LABEL,
              bold: {
                color: NODE_COLOR_LABEL
              }
            }
          }));
          currentGraphData.edges.forEach((e, index) => {
            const edgeId = e.id || `g-${e.from}-${e.to}-${index}`;
            e.id = edgeId;
            localGraphEdges.set(edgeId, {
              id: edgeId,
              from: e.from,
              to: e.to,
              color: EDGE_COLOR_DEFAULT,
              width: currentVisSizes.edgeWidth
            });
          });

          const queue = [];
          const visited = new Set();
          const parentMap = new Map();
          const visitedSequence = [];
          const adjacencyList = buildAdjacencyList(currentGraphData.edges);

          function getNeighbors(nodeId) {
            return adjacencyList.get(nodeId) || [];
          }

          function findEdgeId(u, v) {
            for (const edge of currentGraphData.edges) {
              if ((edge.from === u && edge.to === v) || (edge.from === v && edge.to === u)) return edge.id;
            }
            return null;
          }

          const L_INIT_QUEUE = 0,
            L_INIT_V = 1,
            L_INIT_PA = 2,
            L_INIT_R = 3,
            L_WHILE = 4,
            L_DEQUEUE = 5,
            L_IF_NOT_VISITED = 6,
            L_MARK_VISITED = 7,
            L_ADD_SEQUENCE = 8,
            L_SET_PARENT = 9,
            L_FOR_NEIGHBORS = 10,
            L_IF_NEIGHBOR_NOT_VISITED = 11,
            L_ENQUEUE_NEIGHBOR = 12;

          addStep(L_INIT_QUEUE, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "Initialization", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
          if (startNodeId === null) {
            addStep(L_INIT_QUEUE, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "No start node selected", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            return;
          }

          queue.push({
            dest: startNodeId,
            src: null,
            treeLevel: 0
          });
          addStep(L_INIT_QUEUE, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, `Enqueue initial node (${getNodeLabel(startNodeId)}, null)`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

          while (queue.length > 0) {
            addStep(L_WHILE, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "Check queue emptiness", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            const {
              dest: w,
              src: v,
              treeLevel: lv
            } = queue.shift(); // use pop() for stack
            const dequeuedNodeUpdate = localGraphNodes.get(w);
            if (dequeuedNodeUpdate && !visited.has(w)) {
              dequeuedNodeUpdate.color = {
                background: NODE_COLOR_CURRENT_BG,
                border: NODE_COLOR_CURRENT_BORDER
              };
              dequeuedNodeUpdate.font = {
                size: currentVisSizes.fontSize,
                color: NODE_COLOR_LABEL,
                bold: {
                  color: NODE_COLOR_LABEL
                }
              };
            }
            addStep(L_DEQUEUE, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `Dequeue (${getNodeLabel(w)}, ${getNodeLabel(v) ?? 'null'})`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

            addStep(L_IF_NOT_VISITED, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `Check if ${getNodeLabel(w)} visited`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            if (!visited.has(w)) {
              visited.add(w);
              localGraphNodes.get(w).color = {
                background: NODE_COLOR_VISITED_BG,
                border: NODE_COLOR_VISITED_BORDER
              };
              localGraphNodes.get(w).font = {
                size: currentVisSizes.fontSize,
                color: NODE_COLOR_LABEL,
                bold: {
                  color: NODE_COLOR_LABEL
                }
              };
              visitedSequence.push(w);
              addStep(L_MARK_VISITED, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], w, v, null, `Mark ${getNodeLabel(w)} as visited and add to sequence`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));


              parentMap.set(w, v);
              let parentActionDesc = `Set parent of ${getNodeLabel(w)} to ${getNodeLabel(v) ?? 'null'}`;
              if (v !== null) {
                const treeEdgeId = `tree-${v}-${w}`;
                localTreeEdges.set(treeEdgeId, {
                  id: treeEdgeId,
                  from: v,
                  to: w,
                  color: EDGE_COLOR_TREE,
                  width: currentVisSizes.treeEdgeWidth
                });
                const graphEdgeId = findEdgeId(v, w);
                if (graphEdgeId && localGraphEdges.has(graphEdgeId)) {
                  localGraphEdges.get(graphEdgeId).color = {
                    color: EDGE_COLOR_TREE
                  };
                  localGraphEdges.get(graphEdgeId).width = currentVisSizes.treeEdgeWidth;
                }
              }
              if (!localTreeNodes.has(w)) localTreeNodes.set(w, {
                id: w,
                label: ` ${getNodeLabel(w)} `,
                title: reconstructAndFormatPath(w, parentMap, startNodeId),
                level: lv,
                size: currentVisSizes.nodeSize,
                color: {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                },
                font: {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                }
              });
              else {
                const t = localTreeNodes.get(w);
                t.color = {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                };
                t.font = {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                };
                t.size = currentVisSizes.nodeSize;
                localTreeNodes.update(t);
              }
              addStep(L_SET_PARENT, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, parentActionDesc, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

              addStep(L_FOR_NEIGHBORS, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `Iterate neighbors of ${getNodeLabel(w)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
              const neighbors = getNeighbors(w).sort();

              if (dequeuedNodeUpdate) {
                dequeuedNodeUpdate.color.background = NODE_COLOR_CURRENT_BG;
                dequeuedNodeUpdate.color.border = NODE_COLOR_CURRENT_BORDER;
              }

              for (const u of neighbors) {
                let consideredEdgeId = findEdgeId(w, u);
                let originalEdgeColor = EDGE_COLOR_DEFAULT;
                let originalEdgeWidth = currentVisSizes.edgeWidth;
                let originalWBorder = NODE_COLOR_DEFAULT_BORDER;
                const nodeWUpdate = localGraphNodes.get(u);
                if (nodeWUpdate) {
                  originalWBorder = nodeWUpdate.color.border;
                  nodeWUpdate.color.border = NODE_COLOR_CONSIDERING_BORDER;
                  nodeWUpdate.borderWidth = 3;
                }
                if (consideredEdgeId && localGraphEdges.has(consideredEdgeId)) {
                  const edgeState = localGraphEdges.get(consideredEdgeId);
                  originalEdgeColor = edgeState.color;
                  originalEdgeWidth = edgeState.width;
                  edgeState.color = {
                    color: EDGE_COLOR_CONSIDERED
                  };
                  edgeState.width = 1.5 * originalEdgeWidth;
                }

                addStep(L_FOR_NEIGHBORS, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Considering neighbor ${getNodeLabel(u)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

                addStep(L_IF_NEIGHBOR_NOT_VISITED, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Check if ${getNodeLabel(u)} visited`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
                if (!visited.has(u)) {
                  queue.push({
                    dest: u,
                    src: w,
                    treeLevel: lv + 1
                  });
                  addStep(L_ENQUEUE_NEIGHBOR, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Enqueue (${getNodeLabel(u)}, ${getNodeLabel(w)})`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
                }

                if (nodeWUpdate) {
                  nodeWUpdate.color.border = visited.has(u) ? NODE_COLOR_VISITED_BORDER : NODE_COLOR_DEFAULT_BORDER;
                  nodeWUpdate.borderWidth = currentVisSizes.edgeWidth;
                }
                if (consideredEdgeId && localGraphEdges.has(consideredEdgeId)) {
                  const edgeState = localGraphEdges.get(consideredEdgeId);
                  if (typeof edgeState.color === 'object' && edgeState.color !== null && edgeState.color.color === EDGE_COLOR_CONSIDERED) {
                    edgeState.color = originalEdgeColor;
                    edgeState.width = originalEdgeWidth;
                  } else if (edgeState.color === EDGE_COLOR_CONSIDERED) {
                    edgeState.color = originalEdgeColor;
                    edgeState.width = originalEdgeWidth;
                  }
                }
                addStep(L_FOR_NEIGHBORS, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Finished considering ${getNodeLabel(u)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
              }
              if (dequeuedNodeUpdate && dequeuedNodeUpdate.color.background === NODE_COLOR_CURRENT_BG) {
                dequeuedNodeUpdate.color = {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                };
                dequeuedNodeUpdate.font = {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                };
                addStep(L_FOR_NEIGHBORS, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], w, v, null, `Finished processing ${getNodeLabel(w)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
              }
            } else {
              if (dequeuedNodeUpdate && dequeuedNodeUpdate.color.background === NODE_COLOR_CURRENT_BG) {
                dequeuedNodeUpdate.color = {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                };
                dequeuedNodeUpdate.font = {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                };
              }
              addStep(L_IF_NOT_VISITED, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `${getNodeLabel(w)} already visited, skipping`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            }
          }
          addStep(L_WHILE, [...queue], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "Queue empty, BFT complete", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
        }
        function simulateDFT(startNodeId) {
          algorithmSteps = [];
          const localGraphNodes = new Map();
          const localGraphEdges = new Map();
          const localTreeNodes = new Map();
          const localTreeEdges = new Map();

          currentGraphData.nodes.forEach(n => localGraphNodes.set(n.id, {
            id: n.id,
            label: n.label,
            size: currentVisSizes.nodeSize,
            color: {
              background: NODE_COLOR_DEFAULT_BG,
              border: NODE_COLOR_DEFAULT_BORDER
            },
            font: {
              size: currentVisSizes.fontSize,
              color: NODE_COLOR_LABEL,
              bold: {
                color: NODE_COLOR_LABEL
              }
            }
          }));
          currentGraphData.edges.forEach((e, index) => {
            const edgeId = e.id || `g-${e.from}-${e.to}-${index}`;
            e.id = edgeId;
            localGraphEdges.set(edgeId, {
              id: edgeId,
              from: e.from,
              to: e.to,
              color: EDGE_COLOR_DEFAULT,
              width: currentVisSizes.edgeWidth
            });
          });

          const stack = [];
          const visited = new Set();
          const parentMap = new Map();
          const visitedSequence = [];
          const adjacencyList = buildAdjacencyList(currentGraphData.edges);

          function getNeighbors(nodeId) {
            return adjacencyList.get(nodeId) || [];
          }

          function findEdgeId(u, v) {
            for (const edge of currentGraphData.edges) {
              if ((edge.from === u && edge.to === v) || (edge.from === v && edge.to === u)) return edge.id;
            }
            return null;
          }

          const L_INIT_STACK = 0,
            L_INIT_V = 1,
            L_INIT_PA = 2,
            L_INIT_R = 3,
            L_WHILE = 4,
            L_DESTACK = 5,
            L_IF_NOT_VISITED = 6,
            L_MARK_VISITED = 7,
            L_ADD_SEQUENCE = 8,
            L_SET_PARENT = 9,
            L_FOR_NEIGHBORS = 10,
            L_IF_NEIGHBOR_NOT_VISITED = 11,
            L_ENSTACK_NEIGHBOR = 12;

          addStep(L_INIT_STACK, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "Initialization", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
          if (startNodeId === null) {
            addStep(L_INIT_STACK, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "No start node selected", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            return;
          }

          stack.push({
            dest: startNodeId,
            src: null,
            treeLevel: 0
          });
          addStep(L_INIT_STACK, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, `Enstack initial node (${getNodeLabel(startNodeId)}, null)`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

          while (stack.length > 0) {
            addStep(L_WHILE, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "Check stack emptiness", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            const {
              dest: w,
              src: v,
              treeLevel: lv
            } = stack.pop(); // use shift() for queue
            const destackdNodeUpdate = localGraphNodes.get(w);
            if (destackdNodeUpdate && !visited.has(w)) {
              destackdNodeUpdate.color = {
                background: NODE_COLOR_CURRENT_BG,
                border: NODE_COLOR_CURRENT_BORDER
              };
              destackdNodeUpdate.font = {
                size: currentVisSizes.fontSize,
                color: NODE_COLOR_LABEL,
                bold: {
                  color: NODE_COLOR_LABEL
                }
              };
            }
            addStep(L_DESTACK, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `Destack (${getNodeLabel(w)}, ${getNodeLabel(v) ?? 'null'})`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

            addStep(L_IF_NOT_VISITED, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `Check if ${getNodeLabel(w)} visited`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            if (!visited.has(w)) {
              visited.add(w);
              localGraphNodes.get(w).color = {
                background: NODE_COLOR_VISITED_BG,
                border: NODE_COLOR_VISITED_BORDER
              };
              localGraphNodes.get(w).font = {
                size: currentVisSizes.fontSize,
                color: NODE_COLOR_LABEL,
                bold: {
                  color: NODE_COLOR_LABEL
                }
              };
              visitedSequence.push(w);
              addStep(L_MARK_VISITED, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], w, v, null, `Mark ${getNodeLabel(w)} as visited and add to sequence`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));


              parentMap.set(w, v);
              let parentActionDesc = `Set parent of ${getNodeLabel(w)} to ${getNodeLabel(v) ?? 'null'}`;
              if (v !== null) {
                const treeEdgeId = `tree-${v}-${w}`;
                localTreeEdges.set(treeEdgeId, {
                  id: treeEdgeId,
                  from: v,
                  to: w,
                  color: EDGE_COLOR_TREE,
                  width: currentVisSizes.treeEdgeWidth
                });
                const graphEdgeId = findEdgeId(v, w);
                if (graphEdgeId && localGraphEdges.has(graphEdgeId)) {
                  localGraphEdges.get(graphEdgeId).color = {
                    color: EDGE_COLOR_TREE
                  };
                  localGraphEdges.get(graphEdgeId).width = currentVisSizes.treeEdgeWidth;
                }
              }
              if (!localTreeNodes.has(w)) {
                localTreeNodes.set(w, {
                id: w,
                label: ` ${getNodeLabel(w)} `,
                title: reconstructAndFormatPath(w, parentMap, startNodeId),
                level: lv,
                size: currentVisSizes.nodeSize,
                color: {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                },
                font: {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                }
              });
            } else {
                const t = localTreeNodes.get(w);
                t.color = {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                };
                t.font = {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                };
                t.size = currentVisSizes.nodeSize;
                localTreeNodes.update(t);
              }
              addStep(L_SET_PARENT, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, parentActionDesc, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

              addStep(L_FOR_NEIGHBORS, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `Iterate neighbors of ${getNodeLabel(w)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
              const neighbors = getNeighbors(w).sort();

              if (destackdNodeUpdate) {
                destackdNodeUpdate.color.background = NODE_COLOR_CURRENT_BG;
                destackdNodeUpdate.color.border = NODE_COLOR_CURRENT_BORDER;
              }

              for (const u of neighbors) {
                let consideredEdgeId = findEdgeId(w, u);
                let originalEdgeColor = EDGE_COLOR_DEFAULT;
                let originalEdgeWidth = currentVisSizes.edgeWidth;
                let originalWBorder = NODE_COLOR_DEFAULT_BORDER;
                const nodeWUpdate = localGraphNodes.get(u);
                if (nodeWUpdate) {
                  originalWBorder = nodeWUpdate.color.border;
                  nodeWUpdate.color.border = NODE_COLOR_CONSIDERING_BORDER;
                  nodeWUpdate.borderWidth = 3;
                }
                if (consideredEdgeId && localGraphEdges.has(consideredEdgeId)) {
                  const edgeState = localGraphEdges.get(consideredEdgeId);
                  originalEdgeColor = edgeState.color;
                  originalEdgeWidth = edgeState.width;
                  edgeState.color = {
                    color: EDGE_COLOR_CONSIDERED
                  };
                  edgeState.width = 1.5 * originalEdgeWidth;
                }

                addStep(L_FOR_NEIGHBORS, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Considering neighbor ${getNodeLabel(u)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));

                addStep(L_IF_NEIGHBOR_NOT_VISITED, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Check if ${getNodeLabel(u)} visited`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
                if (!visited.has(u)) {
                  stack.push({
                    dest: u,
                    src: w,
                    treeLevel: lv + 1
                  });
                  addStep(L_ENSTACK_NEIGHBOR, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Enstack (${getNodeLabel(u)}, ${getNodeLabel(w)})`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
                }

                if (nodeWUpdate) {
                  nodeWUpdate.color.border = visited.has(u) ? NODE_COLOR_VISITED_BORDER : NODE_COLOR_DEFAULT_BORDER;
                  nodeWUpdate.borderWidth = currentVisSizes.edgeWidth;
                }
                if (consideredEdgeId && localGraphEdges.has(consideredEdgeId)) {
                  const edgeState = localGraphEdges.get(consideredEdgeId);
                  if (typeof edgeState.color === 'object' && edgeState.color !== null && edgeState.color.color === EDGE_COLOR_CONSIDERED) {
                    edgeState.color = originalEdgeColor;
                    edgeState.width = originalEdgeWidth;
                  } else if (edgeState.color === EDGE_COLOR_CONSIDERED) {
                    edgeState.color = originalEdgeColor;
                    edgeState.width = originalEdgeWidth;
                  }
                }
                addStep(L_FOR_NEIGHBORS, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, u, `Finished considering ${getNodeLabel(u)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
              }
              if (destackdNodeUpdate && destackdNodeUpdate.color.background === NODE_COLOR_CURRENT_BG) {
                destackdNodeUpdate.color = {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                };
                destackdNodeUpdate.font = {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                };
                addStep(L_FOR_NEIGHBORS, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], w, v, null, `Finished processing ${getNodeLabel(w)}`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
              }
            } else {
              if (destackdNodeUpdate && destackdNodeUpdate.color.background === NODE_COLOR_CURRENT_BG) {
                destackdNodeUpdate.color = {
                  background: NODE_COLOR_VISITED_BG,
                  border: NODE_COLOR_VISITED_BORDER
                };
                destackdNodeUpdate.font = {
                  size: currentVisSizes.fontSize,
                  color: NODE_COLOR_LABEL,
                  bold: {
                    color: NODE_COLOR_LABEL
                  }
                };
              }
              addStep(L_IF_NOT_VISITED, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], v, w, null, `${getNodeLabel(w)} already visited, skipping`, cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
            }
          }
          addStep(L_WHILE, [...stack], new Set(visited), new Map(parentMap), [...visitedSequence], null, null, null, "Stack empty, DFT complete", cloneMapValues(localGraphNodes), cloneMapValues(localGraphEdges), cloneMapValues(localTreeNodes), cloneMapValues(localTreeEdges));
        }

  if (depthFirst) simulateDFT(start); else simulateBFT(start);
  return algorithmSteps;
}
