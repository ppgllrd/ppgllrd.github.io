            class Node {
                constructor(key, value, left = null, right = null, id = Node.nextId++) {
                    this.key = key;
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

                getDictionaryViews(root) {
                    const keys = [], values = [], entries = [], level = [];
                    const inFn = n => {
                        if (!n) return;
                        inFn(n.left);
                        keys.push(n.key);
                        values.push(`"${n.value}"`);
                        entries.push(`(${n.key}, "${n.value}")`);
                        inFn(n.right);
                    };
                    inFn(root);

                    if (root) {
                        const q = [root];
                        for (let i = 0; i < q.length; i++) {
                            const cur = q[i];
                            level.push(`${cur.key}:"${cur.value}"`);
                            if (cur.left) q.push(cur.left);
                            if (cur.right) q.push(cur.right);
                        }
                    }
                    return { keys, values, entries, level };
                }
            };

            /**
             * Contrato de snapshot:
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
             * 3. MOTOR DE AVLDictionary<K, V>
             * ================================================================= */
            class AVLDictionary {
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
                        text: `Right Rotation: key ${y.key} moves down, key ${x.key} moves up.`
                    });

                    const newY = new Node(y.key, y.value, T2, y.right, y.id);
                    return new Node(x.key, x.value, x.left, newY, x.id);
                }

                leftRotate(x, wrap, recorder, fixedHighlights = []) {
                    const y = x.right;
                    const T2 = y.left;

                    recorder.emit(wrap(x), {
                        highlights: [...fixedHighlights, [x.id, 'PIVOT'], [y.id, 'CHILD']],
                        rotation: { pivotId: x.id, childId: y.id, dir: 'CCW' },
                        pause: true,
                        text: `Left Rotation: key ${x.key} moves down, key ${y.key} moves up.`
                    });

                    const newX = new Node(x.key, x.value, x.left, T2, x.id);
                    return new Node(y.key, y.value, newX, y.right, y.id);
                }

                insert(key, value, recorder) {
                    let insertedId = null;
                    let updatedId = null;

                    const _insert = (node, wrap, path) => {
                        if (node) {
                            const nextPath = [...path, node.id];
                            recorder.emit(wrap(node), {
                                pathIds: nextPath,
                                floating: { key, val: value, targetId: node.id, targetKey: node.key },
                                text: `Comparing key ${key} with ${node.key}...`
                            });

                            let cur;
                            if (key < node.key) {
                                if (!node.left) {
                                    recorder.emit(wrap(node), {
                                        pathIds: nextPath,
                                        floating: { key, val: value, targetId: node.id, side: 'L', isNullTarget: true },
                                        activeNull: { nodeId: node.id, side: 'L', colorKey: 'VISIT' },
                                        text: `Reached null link (Left of ${node.key})`
                                    });
                                }
                                const nextLeft = _insert(
                                    node.left,
                                    sub => sub === node.left ? wrap(node) : wrap(new Node(node.key, node.value, sub, node.right, node.id)),
                                    nextPath
                                );
                                if (nextLeft === node.left) return node;
                                cur = new Node(node.key, node.value, nextLeft, node.right, node.id);
                            } else if (key > node.key) {
                                if (!node.right) {
                                    recorder.emit(wrap(node), {
                                        pathIds: nextPath,
                                        floating: { key, val: value, targetId: node.id, side: 'R', isNullTarget: true },
                                        activeNull: { nodeId: node.id, side: 'R', colorKey: 'VISIT' },
                                        text: `Reached null link (Right of ${node.key})`
                                    });
                                }
                                const nextRight = _insert(
                                    node.right,
                                    sub => sub === node.right ? wrap(node) : wrap(new Node(node.key, node.value, node.left, sub, node.id)),
                                    nextPath
                                );
                                if (nextRight === node.right) return node;
                                cur = new Node(node.key, node.value, node.left, nextRight, node.id);
                            } else {
                                // Existing key: update mapped value in-place
                                updatedId = node.id;
                                const updatedNode = new Node(node.key, value, node.left, node.right, node.id);
                                recorder.emit(wrap(updatedNode), {
                                    pathIds: nextPath,
                                    highlights: [[node.id, 'NEW']],
                                    pause: true,
                                    text: `Key ${key} already exists: updated value to "${value}".`
                                });
                                return updatedNode;
                            }

                            // Heights remain unchanged on value update
                            if (updatedId !== null) return cur;

                            const balance = TreeUtils.getBalance(cur);
                            const fixedNew = [[insertedId, 'NEW']];

                            recorder.emit(wrap(cur), {
                                highlights: [...fixedNew, [cur.id, 'CHECK']],
                                text: `Backtracking: Checking balance of ${cur.key} (BF: ${balance > 0 ? '+' + balance : balance})`
                            });

                            if (balance > 1 && key < cur.left.key) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.left.id, cur.left.left.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.key}: Left-Left Case (Right Rotation)`
                                });
                                return this.rightRotate(cur, wrap, recorder, fixedNew);
                            }

                            if (balance < -1 && key > cur.right.key) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.right.id, cur.right.right.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.key}: Right-Right Case (Left Rotation)`
                                });
                                return this.leftRotate(cur, wrap, recorder, fixedNew);
                            }

                            if (balance > 1 && key > cur.left.key) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.key}: Left-Right Case (Double Rotation)`
                                });
                                const rotatedLeft = this.leftRotate(
                                    cur.left,
                                    sub => wrap(new Node(cur.key, cur.value, sub, cur.right, cur.id)),
                                    recorder,
                                    fixedNew
                                );
                                const updatedCur = new Node(cur.key, cur.value, rotatedLeft, cur.right, cur.id);
                                return this.rightRotate(updatedCur, wrap, recorder, fixedNew);
                            }

                            if (balance < -1 && key < cur.right.key) {
                                recorder.emit(wrap(cur), {
                                    highlights: [...fixedNew, [cur.id, 'CHECK']],
                                    unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id],
                                    pause: true,
                                    text: `Unbalanced at ${cur.key}: Right-Left Case (Double Rotation)`
                                });
                                const rotatedRight = this.rightRotate(
                                    cur.right,
                                    sub => wrap(new Node(cur.key, cur.value, cur.left, sub, cur.id)),
                                    recorder,
                                    fixedNew
                                );
                                const updatedCur = new Node(cur.key, cur.value, cur.left, rotatedRight, cur.id);
                                return this.leftRotate(updatedCur, wrap, recorder, fixedNew);
                            }

                            return cur;
                        }

                        const nn = new Node(key, value);
                        insertedId = nn.id;
                        return nn;
                    };

                    const newRoot = _insert(this.root, sub => sub, []);
                    this.root = newRoot;

                    if (updatedId !== null) {
                        recorder.emit(this.root, { text: `Updated (${key}, "${value}"). Ready.` });
                        return 'updated';
                    }

                    recorder.emit(this.root, {
                        highlights: [[insertedId, 'NEW']],
                        text: `Inserted (${key}, "${value}")`
                    });
                    recorder.emit(this.root, { text: `Inserted (${key}, "${value}"). Ready.` });
                    return 'inserted';
                }

                delete(key, recorder) {
                    let found = false;

                    const _delete = (node, k, showSearch, wrap, path, fixedHighlights = []) => {
                        if (!node) return node;

                        const nextPath = [...path, node.id];
                        if (showSearch) {
                            recorder.emit(wrap(node), {
                                pathIds: nextPath,
                                highlights: [...fixedHighlights, [node.id, 'VISIT']],
                                floating: { key: k, targetId: node.id, targetKey: node.key, pillOnly: true },
                                text: `Comparing key ${k} with ${node.key}...`
                            });
                        }

                        let cur = node;

                        if (k < node.key) {
                            if (showSearch && !node.left) {
                                recorder.emit(wrap(node), {
                                    pathIds: nextPath,
                                    highlights: fixedHighlights,
                                    activeNull: { nodeId: node.id, side: 'L', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `Key ${k} not found (Left of ${node.key} is null)`
                                });
                            }
                            const nextLeft = _delete(
                                node.left,
                                k,
                                showSearch,
                                sub => sub === node.left ? wrap(node) : wrap(new Node(node.key, node.value, sub, node.right, node.id)),
                                nextPath,
                                fixedHighlights
                            );
                            if (!found) return node;
                            cur = new Node(node.key, node.value, nextLeft, node.right, node.id);
                        } else if (k > node.key) {
                            if (showSearch && !node.right) {
                                recorder.emit(wrap(node), {
                                    pathIds: nextPath,
                                    highlights: fixedHighlights,
                                    activeNull: { nodeId: node.id, side: 'R', colorKey: 'DELETE' },
                                    pause: true,
                                    text: `Key ${k} not found (Right of ${node.key} is null)`
                                });
                            }
                            const nextRight = _delete(
                                node.right,
                                k,
                                showSearch,
                                sub => sub === node.right ? wrap(node) : wrap(new Node(node.key, node.value, node.left, sub, node.id)),
                                nextPath,
                                fixedHighlights
                            );
                            if (!found) return node;
                            cur = new Node(node.key, node.value, node.left, nextRight, node.id);
                        } else {
                            found = true;

                            if (!node.left || !node.right) {
                                recorder.emit(wrap(node), {
                                    pathIds: showSearch ? nextPath : [],
                                    highlights: [...fixedHighlights, [node.id, 'DELETE']],
                                    pause: true,
                                    text: `Deleting (${node.key}, "${node.value}")`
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
                                    text: `Finding inorder successor of ${node.key}...`
                                });

                                while (temp.left) {
                                    recorder.emit(baseRoot, {
                                        pathIds: succPath,
                                        highlights: [[node.id, 'DELETE'], [temp.id, 'VISIT']],
                                        text: `Visiting: (${temp.key}, "${temp.value}")`
                                    });
                                    temp = temp.left;
                                    succPath.push(temp.id);
                                }

                                recorder.emit(baseRoot, {
                                    pathIds: succPath,
                                    highlights: [[node.id, 'DELETE'], [temp.id, 'PIVOT']],
                                    activeNull: { nodeId: temp.id, side: 'L', colorKey: 'VISIT' },
                                    text: `Successor (${temp.key}, "${temp.value}") found (Left is null)`
                                });

                                recorder.emit(baseRoot, {
                                    pathIds: succPath,
                                    highlights: [[node.id, 'DELETE'], [temp.id, 'PIVOT']],
                                    arrows: [{ from: temp.id, to: node.id }],
                                    pause: true,
                                    text: `Successor (${temp.key}, "${temp.value}") replaces (${node.key}, "${node.value}")`
                                });

                                const replacedNode = new Node(temp.key, temp.value, node.left, node.right, node.id);
                                recorder.emit(wrap(replacedNode), {
                                    pathIds: succPath,
                                    highlights: [[node.id, 'NEW'], [temp.id, 'PIVOT']],
                                    transfer: { from: temp.id, to: node.id, label: `${temp.key}: ${temp.value}` },
                                    text: `Entry replaced with (${temp.key}, "${temp.value}")`
                                });

                                const nextRight = _delete(
                                    replacedNode.right,
                                    temp.key,
                                    false,
                                    sub => sub === replacedNode.right
                                        ? wrap(replacedNode)
                                        : wrap(new Node(replacedNode.key, replacedNode.value, replacedNode.left, sub, replacedNode.id)),
                                    nextPath,
                                    [[node.id, 'NEW']]
                                );
                                cur = new Node(replacedNode.key, replacedNode.value, replacedNode.left, nextRight, replacedNode.id);
                            }
                        }

                        if (!cur) return null;

                        const balance = TreeUtils.getBalance(cur);
                        recorder.emit(wrap(cur), {
                            highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                            text: `Backtracking: Checking balance of ${cur.key} (BF: ${balance > 0 ? '+' + balance : balance})`
                        });

                        if (balance > 1 && TreeUtils.getBalance(cur.left) >= 0) {
                            const grandchild = cur.left.left ? cur.left.left : cur.left.right;
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.left.id, grandchild ? grandchild.id : cur.left.id],
                                pause: true,
                                text: `Unbalanced at ${cur.key}: Left-Left Case (Right Rotation)`
                            });
                            return this.rightRotate(cur, wrap, recorder, fixedHighlights);
                        }

                        if (balance > 1 && TreeUtils.getBalance(cur.left) < 0) {
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id],
                                pause: true,
                                text: `Unbalanced at ${cur.key}: Left-Right Case (Double Rotation)`
                            });
                            const rotatedLeft = this.leftRotate(
                                cur.left,
                                sub => wrap(new Node(cur.key, cur.value, sub, cur.right, cur.id)),
                                recorder,
                                fixedHighlights
                            );
                            const updatedCur = new Node(cur.key, cur.value, rotatedLeft, cur.right, cur.id);
                            return this.rightRotate(updatedCur, wrap, recorder, fixedHighlights);
                        }

                        if (balance < -1 && TreeUtils.getBalance(cur.right) <= 0) {
                            const grandchild = cur.right.right ? cur.right.right : cur.right.left;
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.right.id, grandchild ? grandchild.id : cur.right.id],
                                pause: true,
                                text: `Unbalanced at ${cur.key}: Right-Right Case (Left Rotation)`
                            });
                            return this.leftRotate(cur, wrap, recorder, fixedHighlights);
                        }

                        if (balance < -1 && TreeUtils.getBalance(cur.right) > 0) {
                            recorder.emit(wrap(cur), {
                                highlights: [...fixedHighlights, [cur.id, 'CHECK']],
                                unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id],
                                pause: true,
                                text: `Unbalanced at ${cur.key}: Right-Left Case (Double Rotation)`
                            });
                            const rotatedRight = this.rightRotate(
                                cur.right,
                                sub => wrap(new Node(cur.key, cur.value, cur.left, sub, cur.id)),
                                recorder,
                                fixedHighlights
                            );
                            const updatedCur = new Node(cur.key, cur.value, cur.left, rotatedRight, cur.id);
                            return this.leftRotate(updatedCur, wrap, recorder, fixedHighlights);
                        }

                        return cur;
                    };

                    const newRoot = _delete(this.root, key, true, sub => sub, []);

                    if (!found) {
                        recorder.emit(this.root, { text: `Key ${key} not found.` });
                        return false;
                    }

                    this.root = newRoot;
                    recorder.emit(this.root, { text: `Deleted key ${key}` });
                    recorder.emit(this.root, { text: `Deleted key ${key}. Ready.` });
                    return true;
                }

                lookup(key, mode, recorder) {
                    let current = this.root;
                    let foundNode = null;
                    const path = [];

                    if (!current) {
                        const emptyMsg = mode === 'valueOf'
                            ? `Dictionary is empty → valueOf(${key}) = null`
                            : `Dictionary is empty → isDefinedAt(${key}) = false`;
                        recorder.emit(null, { pause: true, text: emptyMsg });
                        return null;
                    }

                    while (current) {
                        path.push(current.id);
                        const isMatch = current.key === key;
                        const matchMsg = mode === 'valueOf'
                            ? `valueOf(${key}) = "${current.value}"`
                            : `isDefinedAt(${key}) = true`;

                        recorder.emit(this.root, {
                            pathIds: path,
                            highlights: [[current.id, isMatch ? 'FOUND' : 'VISIT']],
                            floating: { key, targetId: current.id, targetKey: current.key, pillOnly: true },
                            text: isMatch ? matchMsg : `Comparing key ${key} with ${current.key}...`,
                            pause: isMatch
                        });

                        if (isMatch) {
                            foundNode = current;
                            break;
                        } else if (key < current.key) {
                            if (!current.left) {
                                const missMsg = mode === 'valueOf'
                                    ? `Key ${key} not found (Left of ${current.key} is null) → valueOf(${key}) = null`
                                    : `Key ${key} not found (Left of ${current.key} is null) → isDefinedAt(${key}) = false`;
                                recorder.emit(this.root, {
                                    pathIds: path,
                                    activeNull: { nodeId: current.id, side: 'L', colorKey: 'DELETE' },
                                    pause: true,
                                    text: missMsg
                                });
                            }
                            current = current.left;
                        } else {
                            if (!current.right) {
                                const missMsg = mode === 'valueOf'
                                    ? `Key ${key} not found (Right of ${current.key} is null) → valueOf(${key}) = null`
                                    : `Key ${key} not found (Right of ${current.key} is null) → isDefinedAt(${key}) = false`;
                                recorder.emit(this.root, {
                                    pathIds: path,
                                    activeNull: { nodeId: current.id, side: 'R', colorKey: 'DELETE' },
                                    pause: true,
                                    text: missMsg
                                });
                            }
                            current = current.right;
                        }
                    }

                    const finalText = foundNode
                        ? (mode === 'valueOf'
                            ? `valueOf(${key}) = "${foundNode.value}". Ready.`
                            : `isDefinedAt(${key}) = true. Ready.`)
                        : (mode === 'valueOf'
                            ? `valueOf(${key}) = null. Ready.`
                            : `isDefinedAt(${key}) = false. Ready.`);

                    recorder.emit(this.root, { text: finalText });
                    return foundNode;
                }

                valueOf(key, recorder) {
                    const node = this.lookup(key, 'valueOf', recorder);
                    return node ? node.value : null;
                }

                isDefinedAt(key, recorder) {
                    return Boolean(this.lookup(key, 'isDefinedAt', recorder));
                }

                findExtreme(side, recorder) {
                    const isMin = side === 'L';
                    const opName = isMin ? 'minimum()' : 'maximum()';

                    if (!this.root) {
                        recorder.emit(null, {
                            pause: true,
                            text: `Dictionary is empty: ${opName} throws NoSuchElementException.`
                        });
                        return null;
                    }

                    let current = this.root;
                    const path = [current.id];

                    while (isMin ? current.left : current.right) {
                        recorder.emit(this.root, {
                            pathIds: path,
                            highlights: [[current.id, 'VISIT']],
                            text: `${opName}: traversing ${isMin ? 'left' : 'right'} from ${current.key}...`
                        });
                        current = isMin ? current.left : current.right;
                        path.push(current.id);
                    }

                    recorder.emit(this.root, {
                        pathIds: path,
                        highlights: [[current.id, 'FOUND']],
                        activeNull: { nodeId: current.id, side, colorKey: 'VISIT' },
                        pause: true,
                        text: `${opName} = (${current.key}, "${current.value}")`
                    });

                    recorder.emit(this.root, {
                        text: `${opName} = (${current.key}, "${current.value}"). Ready.`
                    });
                    return current;
                }
            }

export { Node, SnapshotRecorder, AVLDictionary };
