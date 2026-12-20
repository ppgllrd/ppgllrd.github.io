(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const trie = (domains.trie = domains.trie || {});

  const MAX_WORD_LEN = 12;
  const MAX_WORDS = 28;

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Classic Prefixes',
      words: ['car', 'card', 'cart', 'cat', 'do', 'dog', 'dove']
    },
    {
      id: 'code',
      name: 'Code Keywords',
      words: ['in', 'int', 'if', 'for', 'form', 'to', 'top', 'try']
    },
    {
      id: 'dense',
      name: 'Shared Chains',
      words: ['a', 'an', 'ant', 'and', 'art', 'be', 'bed', 'bet', 'bat']
    }
  ]);

  const RANDOM_WORD_BANK = Object.freeze([
    'a', 'an', 'ant', 'and', 'arc', 'art', 'at',
    'ba', 'bat', 'bad', 'be', 'bed', 'bet', 'bin', 'bit',
    'ca', 'car', 'card', 'cart', 'cat', 'cap', 'cup', 'cut',
    'do', 'dog', 'dot', 'dove', 'den', 'dig',
    'in', 'ink', 'inn', 'int', 'if', 'is', 'it',
    'no', 'not', 'net', 'nap', 'new', 'nod',
    'pa', 'pan', 'pat', 'pen', 'pet', 'pin', 'pit', 'pot',
    're', 'red', 'run', 'rug', 'rod',
    'to', 'top', 'toy', 'ten', 'tin', 'try', 'tree'
  ]);

  function normalizeWord(raw) {
    const clean = String(raw ?? '').trim().toLowerCase();
    if (!clean) return null;
    if (!/^[a-z]+$/.test(clean)) return null;
    if (clean.length > MAX_WORD_LEN) return null;
    return clean;
  }

  function sortedChildKeys(node) {
    if (!node || !node.children) return [];
    return Object.keys(node.children).sort((a, b) => a.localeCompare(b));
  }

  function cloneNode(node) {
    if (!node) return null;
    const children = {};
    for (const ch of sortedChildKeys(node)) {
      children[ch] = cloneNode(node.children[ch]);
    }
    return {
      id: node.id,
      char: node.char,
      prefix: node.prefix,
      isEnd: Boolean(node.isEnd),
      children
    };
  }

  function countStats(rootNode) {
    let nodes = 0;
    let words = 0;
    let maxDepth = 0;
    const wordList = [];

    const walk = (n, depth) => {
      if (!n) return;
      nodes += 1;
      if (depth > maxDepth) maxDepth = depth;
      if (n.isEnd) {
        words += 1;
        wordList.push(n.prefix);
      }
      for (const ch of sortedChildKeys(n)) {
        walk(n.children[ch], depth + 1);
      }
    };

    if (rootNode) walk(rootNode, 0);
    return {
      nodes,
      words,
      height: rootNode ? maxDepth : -1,
      wordList,
      summary: `${words} word${words === 1 ? '' : 's'} · ${nodes} node${nodes === 1 ? '' : 's'} · h=${rootNode ? maxDepth : 0}`
    };
  }

  function collectSubtreeWords(node) {
    const out = [];
    const walk = n => {
      if (!n) return;
      if (n.isEnd) out.push(n.prefix);
      for (const ch of sortedChildKeys(n)) walk(n.children[ch]);
    };
    walk(node);
    return out;
  }

  function emptyTrieMeta(overrides = {}) {
    return {
      highlights: new Map(),
      processedIds: [],
      pathIds: [],
      floating: null,
      sequence: [],
      sequenceLabel: 'Words:',
      sequenceHighlightLast: true,
      crossedEndIds: [],
      crossedNodeIds: [],
      activeEdgeChar: null,
      ...overrides
    };
  }

  function cloneMeta(meta) {
    const m = meta || emptyTrieMeta();
    return {
      highlights: new Map(m.highlights || []),
      processedIds: Array.isArray(m.processedIds) ? m.processedIds.slice() : [],
      pathIds: Array.isArray(m.pathIds) ? m.pathIds.slice() : [],
      floating: m.floating ? { ...m.floating } : null,
      sequence: Array.isArray(m.sequence) ? m.sequence.slice() : [],
      sequenceLabel: m.sequenceLabel || 'Words:',
      sequenceHighlightLast: m.sequenceHighlightLast !== false,
      crossedEndIds: Array.isArray(m.crossedEndIds) ? m.crossedEndIds.slice() : [],
      crossedNodeIds: Array.isArray(m.crossedNodeIds) ? m.crossedNodeIds.slice() : [],
      activeEdgeChar: m.activeEdgeChar || null
    };
  }

  function makeRoot() {
    return {
      id: 'root',
      char: '',
      prefix: '',
      isEnd: false,
      children: {}
    };
  }

  function nodeIdForPrefix(prefix) {
    return prefix ? `t:${prefix}` : 'root';
  }

  function createEmptyState() {
    return makeRoot();
  }

  class Trie {
    constructor(initialRoot = null) {
      this.root = initialRoot ? cloneNode(initialRoot) : makeRoot();
    }

    _snap() {
      return cloneNode(this.root);
    }

    _emit(rec, text, meta, opts = {}) {
      if (!rec || typeof rec.emit !== 'function') return;
      rec.emit(this._snap(), {
        meta: cloneMeta(meta),
        text,
        pause: opts.pause,
        speed: opts.speed
      });
    }

    insert(rawWord, rec, prefixLog = '') {
      const word = normalizeWord(rawWord);
      if (!word) return false;

      if (!this.root) this.root = makeRoot();
      const stats = countStats(this.root);
      if (!this.contains(word) && stats.words >= MAX_WORDS) {
        this._emit(rec, `${prefixLog}Capacity limit (${MAX_WORDS} words) reached.`, emptyTrieMeta());
        return false;
      }

      const pathIds = [this.root.id];
      let cur = this.root;
      let changed = false;

      this._emit(
        rec,
        `${prefixLog}Insert "${word}": starting at root (∅).`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'VISIT']]),
          pathIds: pathIds.slice(),
          floating: {
            targetId: cur.id,
            word,
            charIndex: -1,
            label: word,
            activeChar: word[0]
          }
        })
      );

      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const nextPrefix = cur.prefix + ch;
        const existing = cur.children[ch];

        if (existing) {
          pathIds.push(existing.id);
          this._emit(
            rec,
            `${prefixLog}Insert "${word}": found edge '${ch}' → move to "${nextPrefix}".`,
            emptyTrieMeta({
              highlights: new Map([[existing.id, 'VISIT']]),
              pathIds: pathIds.slice(),
              floating: {
                targetId: existing.id,
                word,
                charIndex: i,
                label: nextPrefix,
                activeChar: ch
              },
              activeEdgeChar: ch
            })
          );
          cur = existing;
        } else {
          // Show probe deciding to allocate missing child under cur
          this._emit(
            rec,
            `${prefixLog}Insert "${word}": child '${ch}' missing under "${cur.prefix || '∅'}" → creating node '${ch}'.`,
            emptyTrieMeta({
              highlights: new Map([[cur.id, 'ACTIVE']]),
              pathIds: pathIds.slice(),
              floating: {
                targetId: cur.id,
                word,
                charIndex: i,
                label: ch,
                activeChar: ch,
                isCreating: true
              },
              activeEdgeChar: ch
            })
          );

          const newNode = {
            id: nodeIdForPrefix(nextPrefix),
            char: ch,
            prefix: nextPrefix,
            isEnd: false,
            children: {}
          };
          cur.children[ch] = newNode;
          changed = true;
          pathIds.push(newNode.id);

          this._emit(
            rec,
            `${prefixLog}Created node '${ch}' for prefix "${nextPrefix}".`,
            emptyTrieMeta({
              highlights: new Map([[newNode.id, 'NEW']]),
              pathIds: pathIds.slice(),
              activeEdgeChar: ch
            })
          );
          cur = newNode;
        }
      }

      if (cur.isEnd) {
        this._emit(
          rec,
          `${prefixLog}Word "${word}" already exists in the Trie.`,
          emptyTrieMeta({
            highlights: new Map([[cur.id, 'FOUND']]),
            pathIds: pathIds.slice()
          })
        );
      } else {
        cur.isEnd = true;
        changed = true;
        this._emit(
          rec,
          `${prefixLog}Marked node "${cur.prefix}" as end-of-word (isEnd = true) for "${word}".`,
          emptyTrieMeta({
            highlights: new Map([[cur.id, 'NEW']]),
            pathIds: pathIds.slice()
          })
        );
      }

      this._emit(rec, `${prefixLog}${changed ? `Inserted "${word}".` : `"${word}" unchanged.`} Ready.`, emptyTrieMeta());
      return changed;
    }

    contains(rawWord) {
      const word = normalizeWord(rawWord);
      if (!word || !this.root) return false;
      let cur = this.root;
      for (const ch of word) {
        cur = cur.children[ch];
        if (!cur) return false;
      }
      return Boolean(cur.isEnd);
    }

    search(rawWord, rec) {
      const word = normalizeWord(rawWord);
      if (!word) return false;

      if (!this.root) {
        this._emit(rec, `Search "${word}": Trie is empty.`, emptyTrieMeta());
        return false;
      }

      const pathIds = [this.root.id];
      let cur = this.root;

      this._emit(
        rec,
        `Search "${word}": starting at root (∅).`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'VISIT']]),
          pathIds: pathIds.slice(),
          floating: {
            targetId: cur.id,
            word,
            charIndex: -1,
            label: word,
            activeChar: word[0]
          }
        })
      );

      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const next = cur.children[ch];
        if (!next) {
          this._emit(
            rec,
            `Search "${word}": child '${ch}' not found under "${cur.prefix || '∅'}" → NOT FOUND.`,
            emptyTrieMeta({
              highlights: new Map([[cur.id, 'DELETE']]),
              pathIds: pathIds.slice(),
              floating: {
                targetId: cur.id,
                word,
                charIndex: i,
                label: `${ch} ✗`,
                activeChar: ch,
                isMissing: true
              }
            })
          );
          this._emit(rec, `Search "${word}": not found.`, emptyTrieMeta());
          return false;
        }
        cur = next;
        pathIds.push(cur.id);
        this._emit(
          rec,
          `Search "${word}": matched '${ch}' → prefix "${cur.prefix}".`,
          emptyTrieMeta({
            highlights: new Map([[cur.id, 'VISIT']]),
            pathIds: pathIds.slice(),
            floating: {
              targetId: cur.id,
              word,
              charIndex: i,
              label: cur.prefix,
              activeChar: ch
            }
          })
        );
      }

      if (cur.isEnd) {
        this._emit(
          rec,
          `Search "${word}": reached "${cur.prefix}" with isEnd = true → FOUND!`,
          emptyTrieMeta({
            highlights: new Map([[cur.id, 'FOUND']]),
            pathIds: pathIds.slice()
          })
        );
        return true;
      }

      this._emit(
        rec,
        `Search "${word}": reached "${cur.prefix}", but isEnd = false (prefix only, not a complete word).`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'PIVOT']]),
          pathIds: pathIds.slice()
        })
      );
      return false;
    }

    startsWith(rawPrefix, rec) {
      const prefix = normalizeWord(rawPrefix);
      if (!prefix) return [];

      const pathIds = [this.root.id];
      let cur = this.root;

      this._emit(
        rec,
        `Prefix "${prefix}": starting at root (∅).`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'VISIT']]),
          pathIds: pathIds.slice(),
          floating: {
            targetId: cur.id,
            word: prefix,
            charIndex: -1,
            label: prefix,
            activeChar: prefix[0]
          }
        })
      );

      for (let i = 0; i < prefix.length; i++) {
        const ch = prefix[i];
        const next = cur.children[ch];
        if (!next) {
          this._emit(
            rec,
            `Prefix "${prefix}": no edge '${ch}' under "${cur.prefix || '∅'}" → 0 matches.`,
            emptyTrieMeta({
              highlights: new Map([[cur.id, 'DELETE']]),
              pathIds: pathIds.slice(),
              floating: {
                targetId: cur.id,
                word: prefix,
                charIndex: i,
                label: `${ch} ✗`,
                activeChar: ch,
                isMissing: true
              }
            })
          );
          return [];
        }
        cur = next;
        pathIds.push(cur.id);
        this._emit(
          rec,
          `Prefix "${prefix}": matched '${ch}' → "${cur.prefix}".`,
          emptyTrieMeta({
            highlights: new Map([[cur.id, 'VISIT']]),
            pathIds: pathIds.slice(),
            floating: {
              targetId: cur.id,
              word: prefix,
              charIndex: i,
              label: cur.prefix,
              activeChar: ch
            }
          })
        );
      }

      // Collect all words under cur incrementally in alphabetical order
      const matches = [];
      const processedIds = [];
      const dfs = n => {
        const hl = new Map([[n.id, 'VISIT']]);
        if (n.isEnd) {
          matches.push(n.prefix);
          processedIds.push(n.id);
          hl.set(n.id, 'FOUND');
          this._emit(
            rec,
            `Prefix "${prefix}": found word "${n.prefix}".`,
            emptyTrieMeta({
              highlights: hl,
              processedIds,
              pathIds: pathIds.slice(),
              sequence: matches.slice(),
              sequenceLabel: `Matches ("${prefix}*"):`
            })
          );
        } else {
          this._emit(
            rec,
            `Prefix "${prefix}": exploring "${n.prefix}".`,
            emptyTrieMeta({
              highlights: hl,
              processedIds,
              pathIds: pathIds.slice(),
              sequence: matches.slice(),
              sequenceLabel: `Matches ("${prefix}*"):`
            })
          );
        }
        for (const ch of sortedChildKeys(n)) {
          dfs(n.children[ch]);
        }
      };

      dfs(cur);

      this._emit(
        rec,
        `Prefix "${prefix}": ${matches.length} word${matches.length === 1 ? '' : 's'} matched [${matches.join(', ')}].`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'FOUND']]),
          processedIds,
          pathIds: pathIds.slice(),
          sequence: matches.slice(),
          sequenceLabel: `Matches ("${prefix}*"):`,
          sequenceHighlightLast: false
        })
      );
      return matches;
    }

    longestPrefix(rawWord, rec) {
      const word = normalizeWord(rawWord);
      if (!word) return null;

      const pathIds = [this.root.id];
      let cur = this.root;
      let bestNode = null;
      let bestPath = [];

      this._emit(
        rec,
        `Longest prefix of "${word}": starting at root (∅).`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'VISIT']]),
          pathIds: pathIds.slice(),
          floating: {
            targetId: cur.id,
            word,
            charIndex: -1,
            label: word,
            activeChar: word[0]
          }
        })
      );

      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const next = cur.children[ch];
        if (!next) {
          this._emit(
            rec,
            `Stopped at "${cur.prefix || '∅'}": no edge '${ch}'.`,
            emptyTrieMeta({
              highlights: new Map(
                bestNode ? [[bestNode.id, 'FOUND'], [cur.id, 'DELETE']] : [[cur.id, 'DELETE']]
              ),
              pathIds: pathIds.slice()
            })
          );
          break;
        }
        cur = next;
        pathIds.push(cur.id);
        const hl = new Map([[cur.id, cur.isEnd ? 'FOUND' : 'VISIT']]);
        if (cur.isEnd) {
          bestNode = cur;
          bestPath = pathIds.slice();
        } else if (bestNode) {
          hl.set(bestNode.id, 'PIVOT');
        }
        this._emit(
          rec,
          cur.isEnd
            ? `Matched "${cur.prefix}" (isEnd = true) → new best prefix!`
            : `Matched "${cur.prefix}" (isEnd = false).`,
          emptyTrieMeta({
            highlights: hl,
            pathIds: pathIds.slice(),
            floating: {
              targetId: cur.id,
              word,
              charIndex: i,
              label: cur.prefix,
              activeChar: ch
            }
          })
        );
      }

      if (bestNode) {
        this._emit(
          rec,
          `Longest stored prefix of "${word}" is "${bestNode.prefix}".`,
          emptyTrieMeta({
            highlights: new Map([[bestNode.id, 'FOUND']]),
            pathIds: bestPath.slice(),
            sequence: [bestNode.prefix],
            sequenceLabel: 'Longest Prefix:',
            sequenceHighlightLast: false
          })
        );
        return bestNode.prefix;
      }

      this._emit(rec, `No stored word is a prefix of "${word}".`, emptyTrieMeta());
      return null;
    }

    allWords(rec) {
      const words = [];
      const processedIds = [];

      const dfs = n => {
        if (!n) return;
        const hl = new Map([[n.id, n.isEnd ? 'FOUND' : 'VISIT']]);
        if (n.isEnd) {
          words.push(n.prefix);
          processedIds.push(n.id);
          this._emit(
            rec,
            `All Words DFS: collected "${n.prefix}".`,
            emptyTrieMeta({
              highlights: hl,
              processedIds,
              sequence: words.slice(),
              sequenceLabel: 'All Words:'
            })
          );
        } else if (n.id !== 'root') {
          this._emit(
            rec,
            `All Words DFS: visiting prefix "${n.prefix}".`,
            emptyTrieMeta({
              highlights: hl,
              processedIds,
              sequence: words.slice(),
              sequenceLabel: 'All Words:'
            })
          );
        }
        for (const ch of sortedChildKeys(n)) {
          dfs(n.children[ch]);
        }
      };

      dfs(this.root);

      this._emit(
        rec,
        words.length > 0
          ? `All Words (sorted): ${words.join(', ')}.`
          : 'Trie is empty (0 words).',
        emptyTrieMeta({
          processedIds,
          sequence: words.slice(),
          sequenceLabel: 'All Words:',
          sequenceHighlightLast: false
        })
      );
      return words;
    }

    delete(rawWord, rec, prefixLog = '') {
      const word = normalizeWord(rawWord);
      if (!word) return false;

      // Search phase: tree MUST remain completely unchanged while descending
      const stack = [{ node: this.root, ch: null }];
      const pathIds = [this.root.id];
      let cur = this.root;

      this._emit(
        rec,
        `${prefixLog}Delete "${word}": searching from root (∅).`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'VISIT']]),
          pathIds: pathIds.slice(),
          floating: {
            targetId: cur.id,
            word,
            charIndex: -1,
            label: word,
            activeChar: word[0]
          }
        })
      );

      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const next = cur.children[ch];
        if (!next) {
          this._emit(
            rec,
            `${prefixLog}Delete "${word}": missing edge '${ch}' under "${cur.prefix || '∅'}" → not found.`,
            emptyTrieMeta({
              highlights: new Map([[cur.id, 'DELETE']]),
              pathIds: pathIds.slice()
            })
          );
          this._emit(rec, `${prefixLog}"${word}" not in Trie; unchanged.`, emptyTrieMeta());
          return false;
        }
        cur = next;
        stack.push({ node: cur, ch });
        pathIds.push(cur.id);
        this._emit(
          rec,
          `${prefixLog}Delete "${word}": descending via '${ch}' to "${cur.prefix}".`,
          emptyTrieMeta({
            highlights: new Map([[cur.id, 'VISIT']]),
            pathIds: pathIds.slice(),
            floating: {
              targetId: cur.id,
              word,
              charIndex: i,
              label: cur.prefix,
              activeChar: ch
            }
          })
        );
      }

      if (!cur.isEnd) {
        this._emit(
          rec,
          `${prefixLog}Delete "${word}": "${cur.prefix}" is only a prefix (isEnd = false) → cannot delete.`,
          emptyTrieMeta({
            highlights: new Map([[cur.id, 'PIVOT']]),
            pathIds: pathIds.slice()
          })
        );
        this._emit(rec, `${prefixLog}"${word}" is not stored as a word; unchanged.`, emptyTrieMeta());
        return false;
      }

      // Unmark end-of-word flag first (showing X over end marker)
      this._emit(
        rec,
        `${prefixLog}Found "${word}". Unmarking isEnd = false at "${cur.prefix}".`,
        emptyTrieMeta({
          highlights: new Map([[cur.id, 'DELETE']]),
          pathIds: pathIds.slice(),
          crossedEndIds: [cur.id]
        })
      );
      cur.isEnd = false;

      // Backtrack bottom-up, pruning unused leaf nodes
      let prunedCount = 0;
      for (let i = stack.length - 1; i >= 1; i--) {
        const { node, ch } = stack[i];
        const parent = stack[i - 1].node;
        const childCount = sortedChildKeys(node).length;

        if (!node.isEnd && childCount === 0) {
          this._emit(
            rec,
            `${prefixLog}Pruning unused node '${node.char}' ("${node.prefix}").`,
            emptyTrieMeta({
              highlights: new Map([[node.id, 'DELETE']]),
              pathIds: pathIds.slice(0, i + 1),
              crossedNodeIds: [node.id]
            })
          );
          delete parent.children[ch];
          prunedCount += 1;
        } else {
          this._emit(
            rec,
            node.isEnd
              ? `${prefixLog}Stopping prune at "${node.prefix}" (still marks a stored word).`
              : `${prefixLog}Stopping prune at "${node.prefix}" (still shared by ${childCount} child branch${childCount === 1 ? '' : 'es'}).`,
            emptyTrieMeta({
              highlights: new Map([[node.id, 'PIVOT']]),
              pathIds: pathIds.slice(0, i + 1)
            })
          );
          break;
        }
      }

      this._emit(
        rec,
        `${prefixLog}Deleted "${word}"${prunedCount ? ` (pruned ${prunedCount} node${prunedCount === 1 ? '' : 's'})` : ''}. Ready.`,
        emptyTrieMeta()
      );
      return true;
    }
  }

  trie.MAX_WORD_LEN = MAX_WORD_LEN;
  trie.MAX_WORDS = MAX_WORDS;
  trie.PRESETS = PRESETS;
  trie.RANDOM_WORD_BANK = RANDOM_WORD_BANK;
  trie.normalizeWord = normalizeWord;
  trie.sortedChildKeys = sortedChildKeys;
  trie.cloneNode = cloneNode;
  trie.countStats = countStats;
  trie.collectSubtreeWords = collectSubtreeWords;
  trie.emptyTrieMeta = emptyTrieMeta;
  trie.createEmptyState = createEmptyState;
  trie.Trie = Trie;
})(globalThis);
