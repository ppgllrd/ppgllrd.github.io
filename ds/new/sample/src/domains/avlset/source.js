            class Node {
                constructor(value, left = null, right = null, id = Node.nextId++) {
                    this.value = value;
                    this.left = left;
                    this.right = right;
                    this.height = 1 + Math.max(left ? left.height : 0, right ? right.height : 0);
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
                    return root ? root.height : 0;
                },

                getBalance(node) {
                    if (!node) return 0;
                    return (node.left ? node.left.height : 0) - (node.right ? node.right.height : 0);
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
             * { root, highlights, pathIds, unbalancedPathIds, floating, activeNull, rotation, arrows, transfer, text, pause }
             */
            class SnapshotRecorder {
                constructor(initialRoot = null, initialText = null) {
                    this.snapshots = [{
                        root: initialRoot,
                        highlights: new Map(),
                        pathIds: [],
                        unbalancedPathIds: [],
                        floating: null,
                        activeNull: null,
                        rotation: null,
                        arrows: [],
                        transfer: null,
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
                        unbalancedPathIds: options.unbalancedPathIds ? [...options.unbalancedPathIds] : [],
                        floating: options.floating || null,
                        activeNull: options.activeNull || null,
                        rotation: options.rotation || null,
                        arrows: options.arrows ? [...options.arrows] : [],
                        transfer: options.transfer || null,
                        text: options.text ?? null,
                        pause: Boolean(options.pause)
                    });
                }
            }

            /* =================================================================
             * 3. AVLSet<T> ENGINE
             * ================================================================= */
            class AVLSet {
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

                rightRotate(y, wrap, recorder, fixedHighlights = []) {
                    const x = y.left;
                    const T2 = x.right;

                    recorder.emit(wrap(y), {
                        highlights: [...fixedHighlights, [y.id, 'PIVOT'], [x.id, 'CHILD']],
                        rotation: { pivotId: y.id, childId: x.id, dir: 'CW' },
                        pause: true,
                        text: `Right Rotation: ${y.value} moves down, ${x.value} moves up.`
                    });

                    const newY = new Node(y.value, T2, y.right, y.id);
                    return new Node(x.value, x.left, newY, x.id);
                }

                leftRotate(x, wrap, recorder, fixedHighlights = []) {
                    const y = x.right;
                    const T2 = y.left;

                    recorder.emit(wrap(x), {
                        highlights: [...fixedHighlights, [x.id, 'PIVOT'], [y.id, 'CHILD']],
                        rotation: { pivotId: x.id, childId: y.id, dir: 'CCW' },
                        pause: true,
                        text: `Left Rotation: ${x.value} moves down, ${y.value} moves up.`
                    });

                    const newX = new Node(x.value, x.left, T2, x.id);
                    return new Node(y.value, newX, y.right, y.id);
                }

                insert(value, recorder) {
                    let insertedId = null;

                    const _insert = (node, wrap, path) => {
                        if (node) {
                            const nextPath = [...path, node.id];
                            recorder.emit(wrap(node), {
                                pathIds: nextPath,
                                floating: { val: value, targetId: node.id, targetVal: node.value },
                                text: `Comparing ${value} with ${node.value}...`
                            });

                            let cur;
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
                                if (nextLeft === node.left) return node;
                                cur = new Node(node.value, nextLeft, node.right, node.id);
                            } else if (value > node.value) {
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
                                if (nextRight === node.right) return node;
                                cur = new Node(node.value, node.left, nextRight, node.id);
                            } else {
                                recorder.emit(wrap(node), {
                                    pathIds: nextPath,
                                    highlights: [[node.id, 'FOUND']],
                                    pause: true,
                                    text: `Element ${value} is already in the set (ignored).`
                                });
                                return node;
                            }

                            const balance = TreeUtils.getBalance(cur);
                            const fixedNew = [[insertedId, 'NEW']];

                            recorder.emit(wrap(cur), {
                                highlights: [...fixedNew, [cur.id, 'CHECK']],
                                text: `Backtracking: Checking balance of ${cur.value} (BF: ${balance > 0 ? '+' + balance : balance})`
                            });

                            if (balance > 1 && value < cur.left.value) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.left.id, cur.left.left.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.value}: Left-Left Case (Right Rotation)`
                                });
                                return this.rightRotate(cur, wrap, recorder, fixedNew);
                            }

                            if (balance < -1 && value > cur.right.value) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.right.id, cur.right.right.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.value}: Right-Right Case (Left Rotation)`
                                });
                                return this.leftRotate(cur, wrap, recorder, fixedNew);
                            }

                            if (balance > 1 && value > cur.left.value) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.value}: Left-Right Case (Double Rotation)`
                                });
                                const rotatedLeft = this.leftRotate(
                                    cur.left,
                                    sub => wrap(new Node(cur.value, sub, cur.right, cur.id)),
                                    recorder,
                                    fixedNew
                                );
                                const updatedCur = new Node(cur.value, rotatedLeft, cur.right, cur.id);
                                return this.rightRotate(updatedCur, wrap, recorder, fixedNew);
                            }

                            if (balance < -1 && value < cur.right.value) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.value}: Right-Left Case (Double Rotation)`
                                });
                                const rotatedRight = this.rightRotate(
                                    cur.right,
                                    sub => wrap(new Node(cur.value, cur.left, sub, cur.id)),
                                    recorder,
                                    fixedNew
                                );
                                const updatedCur = new Node(cur.value, cur.left, rotatedRight, cur.id);
                                return this.leftRotate(updatedCur, wrap, recorder, fixedNew);
                            }

                            return cur;
                        }

                        const nn = new Node(value);
                        insertedId = nn.id;
                        return nn;
                    };

                    const newRoot = _insert(this.root, sub => sub, []);

                    if (insertedId === null) {
                        recorder.emit(this.root, { text: `Element ${value} is already in the set. Ready.` });
                        return false;
                    }

                    this.root = newRoot;
                    recorder.emit(this.root, {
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

                        let cur = node;

                        if (val < node.value) {
                            if (showSearch && !node.left) {
                                recorder.emit(wrap(node), {
                                    pathIds: nextPath,
                                    highlights: fixedHighlights,
                                    activeNull: { nodeId: node.id, side: 'L', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `${val} not in set (Left of ${node.value} is null)`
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
                            if (!found) return node;
                            cur = new Node(node.value, nextLeft, node.right, node.id);
                        } else if (val > node.value) {
                            if (showSearch && !node.right) {
                                recorder.emit(wrap(node), {
                                    pathIds: nextPath,
                                    highlights: fixedHighlights,
                                    activeNull: { nodeId: node.id, side: 'R', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `${val} not in set (Right of ${node.value} is null)`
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
                            if (!found) return node;
                            cur = new Node(node.value, node.left, nextRight, node.id);
                        } else {
                            found = true;

                            if (!node.left || !node.right) {
                                recorder.emit(wrap(node), {
                                    pathIds: showSearch ? nextPath : [],
                                    highlights: [...fixedHighlights, [node.id, 'DELETE']],
                                    pause: true,
                                    text: `Deleting ${node.value}`
                                });
                                cur = node.left ? node.left : node.right;
                            } else {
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
                                    text: `Element replaced with ${temp.value}`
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
                                cur = new Node(replacedNode.value, replacedNode.left, nextRight, replacedNode.id);
                            }
                        }

                        if (!cur) return null;

                        const balance = TreeUtils.getBalance(cur);
                        recorder.emit(wrap(cur), {
                            highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                            text: `Backtracking: Checking balance of ${cur.value} (BF: ${balance > 0 ? '+' + balance : balance})`
                        });

                        if (balance > 1 && TreeUtils.getBalance(cur.left) >= 0) {
                            const grandchild = cur.left.left ? cur.left.left : cur.left.right;
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.left.id, grandchild ? grandchild.id : cur.left.id],
                                pause: true,
                                text: `Unbalanced at ${cur.value}: Left-Left Case (Right Rotation)`
                            });
                            return this.rightRotate(cur, wrap, recorder, fixedHighlights);
                        }

                        if (balance > 1 && TreeUtils.getBalance(cur.left) < 0) {
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id],
                                pause: true,
                                text: `Unbalanced at ${cur.value}: Left-Right Case (Double Rotation)`
                            });
                            const rotatedLeft = this.leftRotate(
                                cur.left,
                                sub => wrap(new Node(cur.value, sub, cur.right, cur.id)),
                                recorder,
                                fixedHighlights
                            );
                            const updatedCur = new Node(cur.value, rotatedLeft, cur.right, cur.id);
                            return this.rightRotate(updatedCur, wrap, recorder, fixedHighlights);
                        }

                        if (balance < -1 && TreeUtils.getBalance(cur.right) <= 0) {
                            const grandchild = cur.right.right ? cur.right.right : cur.right.left;
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.right.id, grandchild ? grandchild.id : cur.right.id],
                                pause: true,
                                text: `Unbalanced at ${cur.value}: Right-Right Case (Left Rotation)`
                            });
                            return this.leftRotate(cur, wrap, recorder, fixedHighlights);
                        }

                        if (balance < -1 && TreeUtils.getBalance(cur.right) > 0) {
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id],
                                pause: true,
                                text: `Unbalanced at ${cur.value}: Right-Left Case (Double Rotation)`
                            });
                            const rotatedRight = this.rightRotate(
                                cur.right,
                                sub => wrap(new Node(cur.value, cur.left, sub, cur.id)),
                                recorder,
                                fixedHighlights
                            );
                            const updatedCur = new Node(cur.value, cur.left, rotatedRight, cur.id);
                            return this.leftRotate(updatedCur, wrap, recorder, fixedHighlights);
                        }

                        return cur;
                    };

                    const newRoot = _delete(this.root, value, true, sub => sub, []);

                    if (!found) {
                        recorder.emit(this.root, { text: `Element ${value} not in set. Ready.` });
                        return false;
                    }

                    this.root = newRoot;
                    recorder.emit(this.root, { text: `Deleted ${value}` });
                    recorder.emit(this.root, { text: `Deleted ${value}. Ready.` });
                    return true;
                }

                contains(value, recorder) {
                    let current = this.root;
                    let found = false;
                    const path = [];

                    if (!current) {
                        recorder.emit(null, { pause: true, text: `Set is empty → contains(${value}) = false` });
                        return false;
                    }

                    while (current) {
                        path.push(current.id);
                        const isMatch = current.value === value;
                        recorder.emit(this.root, {
                            pathIds: path,
                            highlights: [[current.id, isMatch ? 'FOUND' : 'VISIT']],
                            floating: { val: value, targetId: current.id, targetVal: current.value, pillOnly: true },
                            text: isMatch ? `contains(${value}) = true` : `Comparing ${value} with ${current.value}...`,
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
                                    text: `Left of ${current.value} is null → contains(${value}) = false`
                                });
                            }
                            current = current.left;
                        } else {
                            if (!current.right) {
                                recorder.emit(this.root, {
                                    pathIds: path,
                                    activeNull: { nodeId: current.id, side: 'R', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `Right of ${current.value} is null → contains(${value}) = false`
                                });
                            }
                            current = current.right;
                        }
                    }

                    recorder.emit(this.root, {
                        text: found ? `contains(${value}) = true. Ready.` : `contains(${value}) = false. Ready.`
                    });
                    return found;
                }

                findExtreme(side, recorder) {
                    const isMin = side === 'L';
                    const opName = isMin ? 'minimum()' : 'maximum()';

                    if (!this.root) {
                        recorder.emit(null, {
                            pause: true,
                            text: `Set is empty: ${opName} throws NoSuchElementException.`
                        });
                        return null;
                    }

                    let current = this.root;
                    const path = [current.id];

                    while (isMin ? current.left : current.right) {
                        recorder.emit(this.root, {
                            pathIds: path,
                            highlights: [[current.id, 'VISIT']],
                            text: `${opName}: traversing ${isMin ? 'left' : 'right'} from ${current.value}...`
                        });
                        current = isMin ? current.left : current.right;
                        path.push(current.id);
                    }

                    recorder.emit(this.root, {
                        pathIds: path,
                        highlights: [[current.id, 'FOUND']],
                        activeNull: { nodeId: current.id, side, colorKey: 'VISIT' },
                        pause: true,
                        text: `${opName} = ${current.value}`
                    });

                    recorder.emit(this.root, {
                        text: `${opName} = ${current.value}. Ready.`
                    });
                    return current.value;
                }
            }

export { Node, SnapshotRecorder, AVLSet };
