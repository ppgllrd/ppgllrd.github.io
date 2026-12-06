            class Node {
                constructor(value, left = null, right = null, id = Node.nextId++) {
                    this.value = value;
                    this.left = left;
                    this.right = right;
                    this.id = id;
                    Object.freeze(this);
                }
            }
            Node.nextId = 0;

            const TreeUtils = {
                getCount(root) {
                    if (!root) return 0;
                    return 1 + this.getCount(root.left) + this.getCount(root.right);
                },

                getHeight(root) {
                    if (!root) return 0;
                    return 1 + Math.max(this.getHeight(root.left), this.getHeight(root.right));
                },

                getTraversals(root) {
                    const inorder = [], preorder = [], postorder = [], level = [];
                    const inFn = n => { if (!n) return; inFn(n.left); inorder.push(n.value); inFn(n.right); };
                    const preFn = n => { if (!n) return; preorder.push(n.value); preFn(n.left); preFn(n.right); };
                    const postFn = n => { if (!n) return; postFn(n.left); postFn(n.right); postorder.push(n.value); };
                    inFn(root);
                    preFn(root);
                    postFn(root);

                    if (root) {
                        const q = [root];
                        for (let i = 0; i < q.length; i++) {
                            const cur = q[i];
                            level.push(cur.value);
                            if (cur.left) q.push(cur.left);
                            if (cur.right) q.push(cur.right);
                        }
                    }
                    return { inorder, preorder, postorder, level };
                }
            };

            /**
             * Standardized snapshot contract:
             * { root, highlights, pathIds, floating, activeNull, arrows, transfer, sequence, text, pause }
             */
            class SnapshotRecorder {
                constructor(initialRoot = null, initialText = null) {
                    this.snapshots = [{
                        root: initialRoot,
                        highlights: new Map(),
                        pathIds: [],
                        floating: null,
                        activeNull: null,
                        arrows: [],
                        transfer: null,
                        sequence: null,
                        text: initialText,
                        pause: false
                    }];
                }

                emit(root, options = {}) {
                    const rawH = options.highlights;
                    const highlights = rawH instanceof Map
                        ? new Map(rawH)
                        : new Map(Array.isArray(rawH) ? rawH : []);

                    this.snapshots.push({
                        root: root || null,
                        highlights,
                        pathIds: options.pathIds ? [...options.pathIds] : [],
                        floating: options.floating || null,
                        activeNull: options.activeNull || null,
                        arrows: options.arrows ? [...options.arrows] : [],
                        transfer: options.transfer || null,
                        sequence: options.sequence ? [...options.sequence] : null,
                        text: options.text ?? null,
                        pause: Boolean(options.pause)
                    });
                }
            }

            /* =================================================================
             * 3. BINARY SEARCH TREE ENGINE (STRATEGY)
             * ================================================================= */
            class BinarySearchTree {
                constructor() {
                    this.root = null;
                    this.history = [];
                    this.maxHistory = 30;
                }

                pushHistory(prevRoot) {
                    if (prevRoot === this.root) return false;
                    this.history.push(prevRoot);
                    if (this.history.length > this.maxHistory) this.history.shift();
                    return true;
                }

                restoreFromHistory() {
                    if (this.history.length === 0) return undefined;
                    this.root = this.history.pop();
                    return this.root;
                }

                clear() {
                    this.root = null;
                }

                insert(value, recorder) {
                    let insertedId = null;
                    let finalPath = [];

                    const _insert = (node, wrap, path) => {
                        if (node) {
                            const nextPath = [...path, node.id];
                            recorder.emit(wrap(node), {
                                pathIds: nextPath,
                                floating: { val: value, targetId: node.id, targetVal: node.value },
                                text: `Comparing ${value} with ${node.value}...`
                            });

                            if (value < node.value) {
                                if (!node.left) {
                                    recorder.emit(wrap(node), {
                                        pathIds: nextPath,
                                        floating: { val: value, targetId: node.id, side: 'L', isNullTarget: true },
                                        activeNull: { nodeId: node.id, side: 'L', colorKey: 'VISIT' },
                                        text: `Reached null link (Left of ${node.value})`
                                    });
                                }
                                const nextLeft = _insert(
                                    node.left,
                                    sub => sub === node.left ? wrap(node) : wrap(new Node(node.value, sub, node.right, node.id)),
                                    nextPath
                                );
                                return nextLeft === node.left ? node : new Node(node.value, nextLeft, node.right, node.id);
                            }

                            if (value > node.value) {
                                if (!node.right) {
                                    recorder.emit(wrap(node), {
                                        pathIds: nextPath,
                                        floating: { val: value, targetId: node.id, side: 'R', isNullTarget: true },
                                        activeNull: { nodeId: node.id, side: 'R', colorKey: 'VISIT' },
                                        text: `Reached null link (Right of ${node.value})`
                                    });
                                }
                                const nextRight = _insert(
                                    node.right,
                                    sub => sub === node.right ? wrap(node) : wrap(new Node(node.value, node.left, sub, node.id)),
                                    nextPath
                                );
                                return nextRight === node.right ? node : new Node(node.value, node.left, nextRight, node.id);
                            }

                            recorder.emit(wrap(node), {
                                pathIds: nextPath,
                                highlights: [[node.id, 'FOUND']],
                                pause: true,
                                text: `Value ${value} already exists.`
                            });
                            return node;
                        }

                        const nn = new Node(value);
                        insertedId = nn.id;
                        finalPath = [...path, nn.id];
                        return nn;
                    };

                    const newRoot = _insert(this.root, sub => sub, []);

                    if (insertedId === null) {
                        recorder.emit(this.root, { text: `Value ${value} already exists.` });
                        return false;
                    }

                    this.root = newRoot;
                    recorder.emit(this.root, {
                        pathIds: finalPath,
                        highlights: [[insertedId, 'NEW']],
                        text: `Inserted ${value}`
                    });
                    recorder.emit(this.root, { text: `Inserted ${value}. Ready.` });
                    return true;
                }

                delete(value, recorder) {
                    let found = false;

                    const _delete = (node, val, showSearch, wrap, path, fixedHighlights = []) => {
                        if (!node) return node;

                        const nextPath = [...path, node.id];
                        if (showSearch) {
                            recorder.emit(wrap(node), {
                                pathIds: nextPath,
                                highlights: [...fixedHighlights, [node.id, 'VISIT']],
                                floating: { val, targetId: node.id, targetVal: node.value, pillOnly: true },
                                text: `Comparing ${val} with ${node.value}...`
                            });
                        }

                        if (val < node.value) {
                            if (showSearch && !node.left) {
                                recorder.emit(wrap(node), {
                                    pathIds: nextPath,
                                    highlights: fixedHighlights,
                                    activeNull: { nodeId: node.id, side: 'L', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `${val} not found (Left of ${node.value} is null)`
                                });
                            }
                            const nextLeft = _delete(
                                node.left,
                                val,
                                showSearch,
                                sub => sub === node.left ? wrap(node) : wrap(new Node(node.value, sub, node.right, node.id)),
                                nextPath,
                                fixedHighlights
                            );
                            return nextLeft === node.left ? node : new Node(node.value, nextLeft, node.right, node.id);
                        }

                        if (val > node.value) {
                            if (showSearch && !node.right) {
                                recorder.emit(wrap(node), {
                                    pathIds: nextPath,
                                    highlights: fixedHighlights,
                                    activeNull: { nodeId: node.id, side: 'R', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `${val} not found (Right of ${node.value} is null)`
                                });
                            }
                            const nextRight = _delete(
                                node.right,
                                val,
                                showSearch,
                                sub => sub === node.right ? wrap(node) : wrap(new Node(node.value, node.left, sub, node.id)),
                                nextPath,
                                fixedHighlights
                            );
                            return nextRight === node.right ? node : new Node(node.value, node.left, nextRight, node.id);
                        }

                        found = true;

                        if (!node.left) {
                            recorder.emit(wrap(node), {
                                pathIds: showSearch ? nextPath : [],
                                highlights: [...fixedHighlights, [node.id, 'DELETE']],
                                pause: true,
                                text: `Deleting ${node.value}`
                            });
                            return node.right;
                        }

                        if (!node.right) {
                            recorder.emit(wrap(node), {
                                pathIds: showSearch ? nextPath : [],
                                highlights: [...fixedHighlights, [node.id, 'DELETE']],
                                pause: true,
                                text: `Deleting ${node.value}`
                            });
                            return node.left;
                        }

                        // Two children: find inorder successor (min of right subtree)
                        const baseRoot = wrap(node);
                        let temp = node.right;
                        const succPath = [...nextPath, temp.id];

                        recorder.emit(baseRoot, {
                            pathIds: nextPath,
                            highlights: [[node.id, 'DELETE']],
                            text: `Finding inorder successor of ${node.value}...`
                        });

                        while (temp.left) {
                            recorder.emit(baseRoot, {
                                pathIds: succPath,
                                highlights: [[node.id, 'DELETE'], [temp.id, 'VISIT']],
                                text: `Visiting: ${temp.value}`
                            });
                            temp = temp.left;
                            succPath.push(temp.id);
                        }

                        recorder.emit(baseRoot, {
                            pathIds: succPath,
                            highlights: [[node.id, 'DELETE'], [temp.id, 'PIVOT']],
                            activeNull: { nodeId: temp.id, side: 'L', colorKey: 'VISIT' },
                            text: `Successor ${temp.value} found (Left is null)`
                        });

                        recorder.emit(baseRoot, {
                            pathIds: succPath,
                            highlights: [[node.id, 'DELETE'], [temp.id, 'PIVOT']],
                            arrows: [{ from: temp.id, to: node.id }],
                            pause: true,
                            text: `Successor ${temp.value} replaces ${node.value}`
                        });

                        const replacedNode = new Node(temp.value, node.left, node.right, node.id);
                        recorder.emit(wrap(replacedNode), {
                            pathIds: succPath,
                            highlights: [[node.id, 'NEW'], [temp.id, 'PIVOT']],
                            transfer: { from: temp.id, to: node.id, val: temp.value },
                            text: `Value replaced with ${temp.value}`
                        });

                        const nextRight = _delete(
                            replacedNode.right,
                            temp.value,
                            false,
                            sub => sub === replacedNode.right
                                ? wrap(replacedNode)
                                : wrap(new Node(replacedNode.value, replacedNode.left, sub, replacedNode.id)),
                            nextPath,
                            [[node.id, 'NEW']]
                        );
                        return new Node(replacedNode.value, replacedNode.left, nextRight, replacedNode.id);
                    };

                    const newRoot = _delete(this.root, value, true, sub => sub, []);

                    if (!found) {
                        recorder.emit(this.root, { text: `Value ${value} not found.` });
                        return false;
                    }

                    this.root = newRoot;
                    recorder.emit(this.root, { text: `Deleted ${value}` });
                    recorder.emit(this.root, { text: `Deleted ${value}. Ready.` });
                    return true;
                }

                search(value, recorder) {
                    let current = this.root;
                    let found = false;
                    const path = [];

                    if (!current) {
                        recorder.emit(null, { pause: true, text: 'Tree is empty.' });
                        return false;
                    }

                    while (current) {
                        path.push(current.id);
                        const isMatch = current.value === value;
                        recorder.emit(this.root, {
                            pathIds: path,
                            highlights: [[current.id, isMatch ? 'FOUND' : 'VISIT']],
                            floating: { val: value, targetId: current.id, targetVal: current.value, pillOnly: true },
                            text: isMatch ? `Found ${value}!` : `Comparing ${value} with ${current.value}...`,
                            pause: isMatch
                        });
                        if (isMatch) {
                            found = true;
                            break;
                        } else if (value < current.value) {
                            if (!current.left) {
                                recorder.emit(this.root, {
                                    pathIds: path,
                                    activeNull: { nodeId: current.id, side: 'L', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `${value} not found (Left of ${current.value} is null)`
                                });
                            }
                            current = current.left;
                        } else {
                            if (!current.right) {
                                recorder.emit(this.root, {
                                    pathIds: path,
                                    activeNull: { nodeId: current.id, side: 'R', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `${value} not found (Right of ${current.value} is null)`
                                });
                            }
                            current = current.right;
                        }
                    }

                    recorder.emit(this.root, {
                        text: found ? `Found ${value}. Ready.` : `Value ${value} not found.`
                    });
                    return found;
                }

                findMin(recorder) {
                    let current = this.root;
                    if (!current) {
                        recorder.emit(null, { pause: true, text: 'Tree is empty.' });
                        return null;
                    }
                    let minVal = null;
                    const path = [];
                    while (current) {
                        path.push(current.id);
                        recorder.emit(this.root, {
                            pathIds: path,
                            highlights: [[current.id, 'VISIT']],
                            text: `Checking ${current.value}...`
                        });
                        if (current.left) {
                            current = current.left;
                        } else {
                            minVal = current.value;
                            recorder.emit(this.root, {
                                pathIds: path,
                                highlights: [[current.id, 'FOUND']],
                                activeNull: { nodeId: current.id, side: 'L', colorKey: 'FOUND' },
                                pause: true,
                                text: `Minimum value is ${minVal} (Left is null)`
                            });
                            break;
                        }
                    }
                    recorder.emit(this.root, { text: `Minimum value: ${minVal}. Ready.` });
                    return minVal;
                }

                findMax(recorder) {
                    let current = this.root;
                    if (!current) {
                        recorder.emit(null, { pause: true, text: 'Tree is empty.' });
                        return null;
                    }
                    let maxVal = null;
                    const path = [];
                    while (current) {
                        path.push(current.id);
                        recorder.emit(this.root, {
                            pathIds: path,
                            highlights: [[current.id, 'VISIT']],
                            text: `Checking ${current.value}...`
                        });
                        if (current.right) {
                            current = current.right;
                        } else {
                            maxVal = current.value;
                            recorder.emit(this.root, {
                                pathIds: path,
                                highlights: [[current.id, 'FOUND']],
                                activeNull: { nodeId: current.id, side: 'R', colorKey: 'FOUND' },
                                pause: true,
                                text: `Maximum value is ${maxVal} (Right is null)`
                            });
                            break;
                        }
                    }
                    recorder.emit(this.root, { text: `Maximum value: ${maxVal}. Ready.` });
                    return maxVal;
                }

                inOrder(recorder) {
                    if (!this.root) {
                        recorder.emit(null, { pause: true, text: 'Tree is empty.' });
                        return [];
                    }
                    const result = [];
                    const colors = new Map();

                    const _traverse = node => {
                        if (!node) return;
                        if (node.left) {
                            colors.set(node.id, 'VISIT');
                            recorder.emit(this.root, {
                                highlights: colors,
                                sequence: result,
                                text: `Going to left subtree of ${node.value}...`
                            });
                        }
                        _traverse(node.left);

                        colors.set(node.id, 'PROCESSED');
                        result.push(node.value);
                        recorder.emit(this.root, {
                            highlights: colors,
                            sequence: result,
                            pause: true,
                            text: `In-Order: [${result.join(', ')}]`
                        });

                        if (node.right) {
                            recorder.emit(this.root, {
                                highlights: colors,
                                sequence: result,
                                text: `Going to right subtree of ${node.value}...`
                            });
                        }
                        _traverse(node.right);
                    };

                    _traverse(this.root);
                    recorder.emit(this.root, {
                        highlights: colors,
                        sequence: result,
                        pause: true,
                        text: `Traversal Complete: [${result.join(', ')}]`
                    });
                    recorder.emit(this.root, { text: `In-Order: [${result.join(', ')}]. Ready.` });
                    return result;
                }
            }

export { Node, SnapshotRecorder, BinarySearchTree };
