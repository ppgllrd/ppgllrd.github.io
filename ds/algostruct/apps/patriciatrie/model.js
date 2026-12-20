(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const pt = (domains.patriciatrie = domains.patriciatrie || {});

  const MAX_WORD_LEN = 20;
  let _nextId = 1;
  const nextId = () => `p${_nextId++}`;

  function normalizeWord(raw) {
    const cleaned = String(raw ?? '').trim().toLowerCase();
    if (!cleaned || cleaned.length > MAX_WORD_LEN) return null;
    if (!/^[a-z]+$/.test(cleaned)) return null;
    return cleaned;
  }

  function lcpLen(a, b) {
    const max = Math.min(a.length, b.length);
    let i = 0;
    while (i < max && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    return i;
  }

  function sortedChildKeys(node) {
    if (!node || !node.children) return [];
    return Object.keys(node.children).sort();
  }

  function makeNode(id, label, prefix, isEnd = false, children = {}) {
    return Object.freeze({
      id,
      label,
      prefix,
      isEnd: Boolean(isEnd),
      children: Object.freeze({ ...children })
    });
  }

  function createEmptyState() {
    return makeNode('root', '', '', false, {});
  }

  function cloneTree(node) {
    if (!node) return createEmptyState();
    const children = {};
    for (const ch of sortedChildKeys(node)) {
      children[ch] = cloneTree(node.children[ch]);
    }
    return makeNode(node.id, node.label, node.prefix, node.isEnd, children);
  }

  function ensureFreshIds(node) {
    if (!node) return;
    const m = /^p(\d+)$/.exec(node.id);
    if (m) {
      const n = Number(m[1]);
      if (n >= _nextId) _nextId = n + 1;
    }
    for (const ch of sortedChildKeys(node)) ensureFreshIds(node.children[ch]);
  }

  function emptyMeta(overrides = {}) {
    return {
      highlights: new Map(),
      pathIds: [],
      processedIds: [],
      crossedEndIds: [],
      crossedNodeIds: [],
      floating: null,
      sequence: [],
      sequenceLabel: 'Words:',
      sequenceHighlightLast: true,
      ...overrides
    };
  }

  function collectSubtreeWords(node, out = []) {
    if (!node) return out;
    if (node.isEnd) out.push(node.prefix);
    for (const ch of sortedChildKeys(node)) {
      collectSubtreeWords(node.children[ch], out);
    }
    return out;
  }

  function countPlainTrieNodes(words) {
    const seen = new Set(['']);
    for (const w of words) {
      for (let i = 1; i <= w.length; i++) seen.add(w.slice(0, i));
    }
    return seen.size;
  }

  function countStats(rootNode) {
    if (!rootNode) {
      return {
        words: 0,
        nodes: 0,
        plainNodes: 0,
        savedNodes: 0,
        height: 0,
        wordList: [],
        summary: 'Words: 0 · Nodes: 0 · Empty'
      };
    }
    let nodes = 0;
    let maxDepth = 0;
    const wordList = [];
    const walk = (n, depth) => {
      nodes++;
      if (depth > maxDepth) maxDepth = depth;
      if (n.isEnd) wordList.push(n.prefix);
      for (const ch of sortedChildKeys(n)) walk(n.children[ch], depth + 1);
    };
    walk(rootNode, 0);
    wordList.sort();
    const plainNodes = countPlainTrieNodes(wordList);
    const savedNodes = Math.max(0, plainNodes - nodes);
    return {
      words: wordList.length,
      nodes,
      plainNodes,
      savedNodes,
      height: maxDepth,
      wordList,
      summary: `Words: ${wordList.length} · Nodes: ${nodes} (plain Trie: ${plainNodes}, saved ${savedNodes}) · Depth: ${maxDepth}`
    };
  }

  function validate(rootNode) {
    const errors = [];
    if (!rootNode) return { valid: false, errors: ['Root is null.'], words: [] };
    if (rootNode.id !== 'root') errors.push(`Root id must be 'root', got '${rootNode.id}'.`);
    if (rootNode.label !== '' || rootNode.prefix !== '') errors.push('Root label and prefix must be empty.');
    const seenIds = new Set();
    const words = [];

    const walk = (n, expectedPrefix, isRoot) => {
      if (seenIds.has(n.id)) errors.push(`Duplicate node id: ${n.id}`);
      seenIds.add(n.id);
      if (n.prefix !== expectedPrefix) errors.push(`Node ${n.id} prefix '${n.prefix}' != '${expectedPrefix}'.`);
      const keys = sortedChildKeys(n);
      if (!isRoot) {
        if (!n.label || n.label.length < 1) errors.push(`Non-root node ${n.id} has empty label.`);
        if (!n.isEnd && keys.length < 2) {
          errors.push(`Uncompressed node ${n.id} ('${n.prefix}') is not end-of-word and has ${keys.length} child(ren).`);
        }
      }
      if (n.isEnd) words.push(n.prefix);
      for (const ch of keys) {
        const c = n.children[ch];
        if (!c || !c.label || c.label[0] !== ch) {
          errors.push(`Node ${n.id} child key '${ch}' mismatches label '${c?.label}'.`);
          continue;
        }
        walk(c, expectedPrefix + c.label, false);
      }
    };
    walk(rootNode, '', true);
    words.sort();
    return { valid: errors.length === 0, errors, words };
  }

  function replaceChildImmutable(rootNode, targetId, updater) {
    const walk = n => {
      if (n.id === targetId) return updater(n);
      const keys = sortedChildKeys(n);
      let changed = false;
      const nextChildren = {};
      for (const ch of keys) {
        const orig = n.children[ch];
        const updated = walk(orig);
        if (updated !== orig) changed = true;
        if (updated) nextChildren[ch] = updated;
      }
      return changed ? makeNode(n.id, n.label, n.prefix, n.isEnd, nextChildren) : n;
    };
    return walk(rootNode);
  }

  class PatriciaTrie {
    constructor(initialRoot = null) {
      this.root = initialRoot ? cloneTree(initialRoot) : createEmptyState();
      ensureFreshIds(this.root);
    }

    _snap() {
      return cloneTree(this.root);
    }

    _emit(rec, text, metaOverrides = {}, duration = 560) {
      if (!rec) return;
      rec.emit(this._snap(), { meta: emptyMeta(metaOverrides), text, duration });
    }

    insert(rawWord, rec = null, logPrefix = '') {
      const word = normalizeWord(rawWord);
      if (!word) return false;

      let curr = this.root;
      let rem = word;
      const pathIds = [curr.id];

      this._emit(
        rec,
        `${logPrefix}Inserting "${word}" starting at root (∅).`,
        {
          highlights: new Map([[curr.id, 'VISIT']]),
          pathIds: [...pathIds],
          floating: { label: rem, targetId: curr.id }
        },
        460
      );

      while (rem.length > 0) {
        const ch = rem[0];
        const child = curr.children[ch];

        if (!child) {
          // Attach new leaf edge with entire remaining suffix
          const leaf = makeNode(nextId(), rem, curr.prefix + rem, true, {});
          this.root = replaceChildImmutable(this.root, curr.id, n =>
            makeNode(n.id, n.label, n.prefix, n.isEnd, { ...n.children, [ch]: leaf })
          );
          pathIds.push(leaf.id);
          this._emit(
            rec,
            `${logPrefix}No edge starting with '${ch}' — created leaf "${leaf.label}" for "${word}".`,
            {
              highlights: new Map([[leaf.id, 'NEW']]),
              pathIds: [...pathIds],
              floating: { label: rem, targetId: leaf.id, isCreating: true }
            },
            680
          );
          this._emit(rec, `${logPrefix}Inserted "${word}".`, {}, 400);
          return true;
        }

        const k = lcpLen(child.label, rem);
        if (k === child.label.length) {
          // Full edge matched — descend
          curr = child;
          rem = rem.slice(k);
          pathIds.push(curr.id);

          if (rem.length === 0) {
            if (curr.isEnd) {
              this._emit(
                rec,
                `${logPrefix}"${word}" is already stored in the Patricia Trie.`,
                {
                  highlights: new Map([[curr.id, 'FOUND']]),
                  pathIds: [...pathIds]
                },
                620
              );
              this._emit(rec, `${logPrefix}"${word}" already exists — tree unchanged.`, {}, 380);
              return false;
            }
            this.root = replaceChildImmutable(this.root, curr.id, n =>
              makeNode(n.id, n.label, n.prefix, true, n.children)
            );
            this._emit(
              rec,
              `${logPrefix}Matched full edge "${curr.label}" — marked "${word}" as end-of-word.`,
              {
                highlights: new Map([[curr.id, 'NEW']]),
                pathIds: [...pathIds]
              },
              640
            );
            this._emit(rec, `${logPrefix}Inserted "${word}".`, {}, 400);
            return true;
          }

          this._emit(
            rec,
            `${logPrefix}Matched edge "${curr.label}" — remaining suffix "${rem}".`,
            {
              highlights: new Map([[curr.id, 'VISIT']]),
              pathIds: [...pathIds],
              floating: { label: rem, targetId: curr.id }
            },
            500
          );
          continue;
        }

        // Partial match: split child edge at common prefix length k!
        const common = child.label.slice(0, k);
        const oldTail = child.label.slice(k);
        const newTail = rem.slice(k);

        this._emit(
          rec,
          `${logPrefix}Partial match on edge "${child.label}" (common prefix "${common}") — splitting edge!`,
          {
            highlights: new Map([[child.id, 'PIVOT']]),
            pathIds: [...pathIds, child.id],
            floating: { label: `${common} | ${newTail || '∅'}`, targetId: child.id }
          },
          680
        );

        const shortenedOld = makeNode(child.id, oldTail, curr.prefix + common + oldTail, child.isEnd, child.children);
        const splitChildren = { [oldTail[0]]: shortenedOld };
        let newLeaf = null;
        if (newTail.length > 0) {
          newLeaf = makeNode(nextId(), newTail, curr.prefix + common + newTail, true, {});
          splitChildren[newTail[0]] = newLeaf;
        }
        const splitNode = makeNode(nextId(), common, curr.prefix + common, newTail.length === 0, splitChildren);

        this.root = replaceChildImmutable(this.root, curr.id, n =>
          makeNode(n.id, n.label, n.prefix, n.isEnd, { ...n.children, [ch]: splitNode })
        );

        const nextPath = [...pathIds, splitNode.id];
        if (newLeaf) nextPath.push(newLeaf.id);
        const hi = new Map([[splitNode.id, newLeaf ? 'CHECK' : 'NEW']]);
        if (newLeaf) hi.set(newLeaf.id, 'NEW');
        hi.set(shortenedOld.id, 'CHILD');

        this._emit(
          rec,
          newLeaf
            ? `${logPrefix}Split "${child.label}" → "${common}" with branches "${oldTail}" and "${newTail}".`
            : `${logPrefix}Split "${child.label}" → "${common}" (end-of-word "${word}") and child "${oldTail}".`,
          {
            highlights: hi,
            pathIds: nextPath,
            floating: newLeaf ? { label: newTail, targetId: newLeaf.id, isCreating: true } : null
          },
          740
        );
        this._emit(rec, `${logPrefix}Inserted "${word}".`, {}, 400);
        return true;
      }

      return false;
    }

    search(rawWord, rec = null) {
      const word = normalizeWord(rawWord);
      if (!word) return false;

      let curr = this.root;
      let rem = word;
      const pathIds = [curr.id];

      this._emit(
        rec,
        `Searching for "${word}" from root (∅).`,
        {
          highlights: new Map([[curr.id, 'VISIT']]),
          pathIds: [...pathIds],
          floating: { label: rem, targetId: curr.id }
        },
        460
      );

      while (rem.length > 0) {
        const child = curr.children[rem[0]];
        if (!child) {
          this._emit(
            rec,
            `"${word}" not found — no branch starts with '${rem[0]}'.`,
            {
              highlights: new Map([[curr.id, 'DELETE']]),
              pathIds: [...pathIds],
              floating: { label: rem, targetId: curr.id, isMissing: true }
            },
            640
          );
          this._emit(rec, `Search complete: "${word}" not found.`, {}, 400);
          return false;
        }
        const k = lcpLen(child.label, rem);
        if (k < child.label.length) {
          this._emit(
            rec,
            `"${word}" not found — diverged inside edge "${child.label}" after "${child.label.slice(0, k)}".`,
            {
              highlights: new Map([[child.id, 'DELETE']]),
              pathIds: [...pathIds, child.id],
              floating: { label: rem, targetId: child.id, isMissing: true }
            },
            640
          );
          this._emit(rec, `Search complete: "${word}" not found.`, {}, 400);
          return false;
        }
        curr = child;
        rem = rem.slice(k);
        pathIds.push(curr.id);

        if (rem.length === 0) {
          if (curr.isEnd) {
            this._emit(
              rec,
              `Found "${word}" (end-of-word node "${curr.label}").`,
              {
                highlights: new Map([[curr.id, 'FOUND']]),
                pathIds: [...pathIds]
              },
              660
            );
            this._emit(rec, `Search complete: found "${word}".`, {}, 400);
            return true;
          }
          this._emit(
            rec,
            `"${word}" exists only as a compressed prefix (isEnd = false).`,
            {
              highlights: new Map([[curr.id, 'PIVOT']]),
              pathIds: [...pathIds],
              floating: { label: 'prefix only', targetId: curr.id, isMissing: true }
            },
            640
          );
          this._emit(rec, `Search complete: "${word}" not stored as a word.`, {}, 400);
          return false;
        }

        this._emit(
          rec,
          `Matched edge "${curr.label}" — remaining "${rem}".`,
          {
            highlights: new Map([[curr.id, 'VISIT']]),
            pathIds: [...pathIds],
            floating: { label: rem, targetId: curr.id }
          },
          480
        );
      }
      return false;
    }

    startsWith(rawPrefix, rec = null) {
      const prefix = normalizeWord(rawPrefix);
      if (!prefix) return [];

      let curr = this.root;
      let rem = prefix;
      const pathIds = [curr.id];

      this._emit(
        rec,
        `Searching prefix "${prefix}*" from root (∅).`,
        {
          highlights: new Map([[curr.id, 'VISIT']]),
          pathIds: [...pathIds],
          floating: { label: `${rem}*`, targetId: curr.id }
        },
        440
      );

      while (rem.length > 0) {
        const child = curr.children[rem[0]];
        if (!child) {
          this._emit(
            rec,
            `No words start with "${prefix}".`,
            {
              highlights: new Map([[curr.id, 'DELETE']]),
              pathIds: [...pathIds],
              floating: { label: 'no match', targetId: curr.id, isMissing: true }
            },
            600
          );
          this._emit(rec, `StartsWith "${prefix}*" complete (0 matches).`, {}, 400);
          return [];
        }
        const k = lcpLen(child.label, rem);
        if (k < rem.length && k < child.label.length) {
          this._emit(
            rec,
            `No words start with "${prefix}" — diverged inside "${child.label}".`,
            {
              highlights: new Map([[child.id, 'DELETE']]),
              pathIds: [...pathIds, child.id],
              floating: { label: 'no match', targetId: child.id, isMissing: true }
            },
            600
          );
          this._emit(rec, `StartsWith "${prefix}*" complete (0 matches).`, {}, 400);
          return [];
        }
        curr = child;
        pathIds.push(curr.id);
        if (k === rem.length) {
          // Matched prefix completely (either exact node or mid-edge inside curr.label!)
          rem = '';
          break;
        }
        rem = rem.slice(k);
        this._emit(
          rec,
          `Matched edge "${curr.label}" — remaining prefix "${rem}*".`,
          {
            highlights: new Map([[curr.id, 'VISIT']]),
            pathIds: [...pathIds],
            floating: { label: `${rem}*`, targetId: curr.id }
          },
          440
        );
      }

      const collected = [];
      const visitedWordIds = [];
      const dfs = node => {
        if (node.isEnd) {
          collected.push(node.prefix);
          visitedWordIds.push(node.id);
          this._emit(
            rec,
            `Match "${node.prefix}" (${collected.length} found).`,
            {
              highlights: new Map([[node.id, 'FOUND']]),
              processedIds: visitedWordIds.slice(0, -1),
              pathIds: [...pathIds],
              sequence: [...collected],
              sequenceLabel: `Prefix "${prefix}*":`,
              sequenceHighlightLast: true
            },
            480
          );
        }
        for (const ch of sortedChildKeys(node)) dfs(node.children[ch]);
      };
      dfs(curr);

      if (collected.length > 0) {
        this._emit(
          rec,
          `Prefix "${prefix}*" matched ${collected.length} word${collected.length === 1 ? '' : 's'}.`,
          {
            sequence: [...collected],
            sequenceLabel: `Prefix "${prefix}*":`,
            sequenceHighlightLast: false
          },
          620
        );
      }
      this._emit(rec, `StartsWith "${prefix}*" complete (${collected.length} match${collected.length === 1 ? '' : 'es'}).`, {}, 400);
      return collected;
    }

    longestPrefix(rawQuery, rec = null) {
      const query = normalizeWord(rawQuery);
      if (!query) return null;

      let curr = this.root;
      let rem = query;
      let best = null;
      let bestId = null;
      const pathIds = [curr.id];

      while (rem.length > 0) {
        const child = curr.children[rem[0]];
        if (!child) break;
        const k = lcpLen(child.label, rem);
        if (k < child.label.length) {
          this._emit(
            rec,
            `Stopped inside edge "${child.label}" (mismatch after "${child.label.slice(0, k)}").`,
            {
              highlights: new Map([[child.id, 'PIVOT'], ...(bestId ? [[bestId, 'FOUND']] : [])]),
              pathIds: [...pathIds, child.id]
            },
            540
          );
          break;
        }
        curr = child;
        rem = rem.slice(k);
        pathIds.push(curr.id);
        if (curr.isEnd) {
          best = curr.prefix;
          bestId = curr.id;
        }
        this._emit(
          rec,
          curr.isEnd
            ? `Edge "${curr.label}" completes stored word "${curr.prefix}" (new best).`
            : `Passed compressed prefix "${curr.prefix}" (isEnd = false).`,
          {
            highlights: new Map([[curr.id, curr.isEnd ? 'FOUND' : 'VISIT']]),
            pathIds: [...pathIds],
            floating: rem ? { label: rem, targetId: curr.id } : null
          },
          500
        );
      }

      if (best) {
        this._emit(
          rec,
          `Longest stored prefix of "${query}" is "${best}".`,
          { highlights: new Map([[bestId, 'FOUND']]), pathIds: [...pathIds] },
          640
        );
        this._emit(rec, `LongestPrefix("${query}") → "${best}".`, {}, 400);
      } else {
        this._emit(
          rec,
          `No stored word is a prefix of "${query}".`,
          { highlights: new Map([[curr.id, 'DELETE']]), pathIds: [...pathIds] },
          580
        );
        this._emit(rec, `LongestPrefix("${query}") → none.`, {}, 400);
      }
      return best;
    }

    delete(rawWord, rec = null, logPrefix = '') {
      const word = normalizeWord(rawWord);
      if (!word) return false;

      // Walk path storing parent chain
      const chain = [this.root];
      let rem = word;
      while (rem.length > 0) {
        const curr = chain[chain.length - 1];
        const child = curr.children[rem[0]];
        if (!child) {
          this._emit(
            rec,
            `${logPrefix}"${word}" not found — nothing deleted.`,
            {
              highlights: new Map([[curr.id, 'DELETE']]),
              pathIds: chain.map(n => n.id),
              floating: { label: 'not found', targetId: curr.id, isMissing: true }
            },
            580
          );
          this._emit(rec, `${logPrefix}"${word}" not found — tree unchanged.`, {}, 380);
          return false;
        }
        const k = lcpLen(child.label, rem);
        if (k < child.label.length) {
          this._emit(
            rec,
            `${logPrefix}"${word}" not found — diverged inside "${child.label}".`,
            {
              highlights: new Map([[child.id, 'DELETE']]),
              pathIds: [...chain.map(n => n.id), child.id],
              floating: { label: 'not found', targetId: child.id, isMissing: true }
            },
            580
          );
          this._emit(rec, `${logPrefix}"${word}" not found — tree unchanged.`, {}, 380);
          return false;
        }
        chain.push(child);
        rem = rem.slice(k);
      }

      const target = chain[chain.length - 1];
      if (!target.isEnd) {
        this._emit(
          rec,
          `${logPrefix}"${word}" is only a compressed prefix (isEnd = false) — nothing deleted.`,
          {
            highlights: new Map([[target.id, 'PIVOT']]),
            pathIds: chain.map(n => n.id)
          },
          580
        );
        this._emit(rec, `${logPrefix}"${word}" is not a stored word — tree unchanged.`, {}, 380);
        return false;
      }

      // Unmark end-of-word
      this._emit(
        rec,
        `${logPrefix}Unmarking "${word}" (isEnd → false).`,
        {
          highlights: new Map([[target.id, 'DELETE']]),
          crossedEndIds: [target.id],
          pathIds: chain.map(n => n.id)
        },
        560
      );
      this.root = replaceChildImmutable(this.root, target.id, n =>
        makeNode(n.id, n.label, n.prefix, false, n.children)
      );

      // Re-fetch updated chain and prune/compress bottom-up
      const getNodeByPath = ids => {
        const out = [this.root];
        for (let i = 1; i < ids.length; i++) {
          const prev = out[out.length - 1];
          const found = sortedChildKeys(prev).map(ch => prev.children[ch]).find(c => c.id === ids[i]);
          if (!found) break;
          out.push(found);
        }
        return out;
      };

      const chainIds = chain.map(n => n.id);
      for (let idx = chainIds.length - 1; idx >= 1; idx--) {
        const live = getNodeByPath(chainIds);
        const node = live[idx];
        const parent = live[idx - 1];
        if (!node || !parent) continue;
        const keys = sortedChildKeys(node);

        if (!node.isEnd && keys.length === 0) {
          this._emit(
            rec,
            `${logPrefix}Pruning empty leaf edge "${node.label}".`,
            {
              highlights: new Map([[node.id, 'DELETE']]),
              crossedNodeIds: [node.id],
              pathIds: live.slice(0, idx + 1).map(n => n.id)
            },
            500
          );
          this.root = replaceChildImmutable(this.root, parent.id, p => {
            const nc = { ...p.children };
            delete nc[node.label[0]];
            return makeNode(p.id, p.label, p.prefix, p.isEnd, nc);
          });
        } else if (!node.isEnd && keys.length === 1) {
          // Compress unary node by merging its label into its single child!
          const onlyChild = node.children[keys[0]];
          const mergedLabel = node.label + onlyChild.label;
          const merged = makeNode(
            onlyChild.id,
            mergedLabel,
            parent.prefix + mergedLabel,
            onlyChild.isEnd,
            onlyChild.children
          );
          this.root = replaceChildImmutable(this.root, parent.id, p =>
            makeNode(p.id, p.label, p.prefix, p.isEnd, { ...p.children, [node.label[0]]: merged })
          );
          this._emit(
            rec,
            `${logPrefix}Compressed unary edge "${node.label}" + "${onlyChild.label}" → "${mergedLabel}".`,
            {
              highlights: new Map([[merged.id, 'CHECK']]),
              pathIds: [...live.slice(0, idx).map(n => n.id), merged.id]
            },
            680
          );
          break;
        } else {
          break;
        }
      }

      this._emit(rec, `${logPrefix}Deleted "${word}".`, {}, 400);
      return true;
    }

    allWords(rec = null) {
      const words = [];
      const visitedIds = [];
      const dfs = node => {
        if (node.isEnd) {
          words.push(node.prefix);
          visitedIds.push(node.id);
          this._emit(
            rec,
            `Word "${node.prefix}" (${words.length} visited).`,
            {
              highlights: new Map([[node.id, 'FOUND']]),
              processedIds: visitedIds.slice(0, -1),
              sequence: [...words],
              sequenceLabel: 'Words:',
              sequenceHighlightLast: true
            },
            460
          );
        }
        for (const ch of sortedChildKeys(node)) dfs(node.children[ch]);
      };
      dfs(this.root);

      if (words.length > 0) {
        this._emit(
          rec,
          `Sorted dictionary: ${words.join(', ')}.`,
          {
            sequence: [...words],
            sequenceLabel: 'Words:',
            sequenceHighlightLast: false
          },
          620
        );
      }
      this._emit(rec, `Words DFS complete (${words.length} word${words.length === 1 ? '' : 's'}).`, {}, 400);
      return words;
    }
  }

  const PRESETS = Object.freeze([
    {
      id: 'romane',
      name: 'Romane (Classic)',
      words: ['romane', 'romanus', 'romulus', 'rubens', 'ruber', 'rubicon', 'rubicundus']
    },
    {
      id: 'prefix',
      name: 'Car / Cat / Dog',
      words: ['car', 'card', 'care', 'careful', 'cat', 'catalog', 'dog', 'dove']
    },
    {
      id: 'web',
      name: 'App / Api / Bat',
      words: ['app', 'apple', 'apply', 'api', 'apt', 'bat', 'batch', 'bath']
    },
    {
      id: 'empty',
      name: 'Empty',
      words: []
    }
  ]);

  const RANDOM_WORD_BANK = Object.freeze([
    'romane', 'romanus', 'romulus', 'rubens', 'ruber', 'rubicon',
    'car', 'card', 'care', 'careful', 'cart', 'cat', 'catalog',
    'dog', 'dove', 'dot', 'data', 'date', 'dart',
    'test', 'team', 'toast', 'toaster', 'slow', 'slower', 'slowly', 'water', 'waste'
  ]);

  pt.MAX_WORD_LEN = MAX_WORD_LEN;
  pt.normalizeWord = normalizeWord;
  pt.lcpLen = lcpLen;
  pt.sortedChildKeys = sortedChildKeys;
  pt.createEmptyState = createEmptyState;
  pt.emptyMeta = emptyMeta;
  pt.collectSubtreeWords = collectSubtreeWords;
  pt.countStats = countStats;
  pt.validate = validate;
  pt.PatriciaTrie = PatriciaTrie;
  pt.PRESETS = PRESETS;
  pt.RANDOM_WORD_BANK = RANDOM_WORD_BANK;
})(globalThis);
