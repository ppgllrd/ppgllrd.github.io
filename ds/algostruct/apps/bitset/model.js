(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bitset = domains.bitset || {});

  const WORD_BITS = 8;
  const WORD_SHIFT = 3; // 2^3 = 8
  const WORD_MASK = WORD_BITS - 1; // 7 (0b111)
  const FULL_WORD_MASK = (1 << WORD_BITS) - 1; // 0xFF (255)
  const DEFAULT_WORDS = 4; // 0..31
  const MAX_WORDS = 8; // 0..63
  const MAX_VALUE = MAX_WORDS * WORD_BITS - 1; // 63

  const COMPANION_B_DEFAULT = Object.freeze([2, 3, 5, 7, 13, 17, 19, 23, 29]);

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Sample (0–31)',
      wordCount: 4,
      elements: [2, 5, 9, 12, 13, 19, 24, 27]
    },
    {
      id: 'sparse',
      name: 'Sparse (0–47)',
      wordCount: 6,
      elements: [1, 15, 32, 41, 46]
    },
    {
      id: 'dense',
      name: 'Dense (0–23)',
      wordCount: 3,
      elements: [0, 1, 2, 4, 5, 6, 8, 9, 11, 12, 14, 15, 16, 18, 20, 22, 23]
    },
    {
      id: 'empty',
      name: 'Empty (0–15)',
      wordCount: 2,
      elements: []
    }
  ]);

  function normalizeValue(raw) {
    const str = String(raw ?? '').trim();
    if (!/^\d+$/.test(str)) return null;
    const num = Number(str);
    if (!Number.isInteger(num) || num < 0 || num > MAX_VALUE) return null;
    return num;
  }

  function parseElementList(raw) {
    const str = String(raw ?? '').trim();
    if (!str || str === '∅' || str === '{}') return [];
    const cleaned = str.replace(/[{}]/g, '');
    const tokens = cleaned
      .split(/[\s,;]+/)
      .map(t => t.trim())
      .filter(Boolean);
    const out = new Set();
    for (const tok of tokens) {
      const val = normalizeValue(tok);
      if (val === null) return null;
      out.add(val);
    }
    return Array.from(out).sort((a, b) => a - b);
  }

  function wordIndexOf(x) {
    return x >>> WORD_SHIFT;
  }

  function bitIndexOf(x) {
    return x & WORD_MASK;
  }

  function popcountWord(word) {
    let v = word & FULL_WORD_MASK;
    let c = 0;
    while (v) {
      v &= v - 1;
      c += 1;
    }
    return c;
  }

  function formatHexByte(word) {
    return `0x${(word & FULL_WORD_MASK).toString(16).toUpperCase().padStart(2, '0')}`;
  }

  function formatBinByte(word) {
    return (word & FULL_WORD_MASK).toString(2).padStart(WORD_BITS, '0');
  }

  function wordsFromElements(elements, minWords = DEFAULT_WORDS) {
    let maxElem = -1;
    for (const x of elements || []) {
      if (Number.isInteger(x) && x >= 0 && x <= MAX_VALUE && x > maxElem) {
        maxElem = x;
      }
    }
    const needed = maxElem >= 0 ? wordIndexOf(maxElem) + 1 : 0;
    const count = Math.max(minWords, needed, 1);
    const words = new Array(Math.min(MAX_WORDS, count)).fill(0);
    for (const x of elements || []) {
      if (!Number.isInteger(x) || x < 0 || x > MAX_VALUE) continue;
      const wi = wordIndexOf(x);
      const bi = bitIndexOf(x);
      if (wi < words.length) words[wi] = (words[wi] | (1 << bi)) & FULL_WORD_MASK;
    }
    return words;
  }

  function toElements(words) {
    const out = [];
    for (let wi = 0; wi < (words || []).length; wi++) {
      const w = words[wi] & FULL_WORD_MASK;
      if (w === 0) continue;
      for (let bi = 0; bi < WORD_BITS; bi++) {
        if ((w & (1 << bi)) !== 0) out.push(wi * WORD_BITS + bi);
      }
    }
    return out;
  }

  function countBits(words) {
    let total = 0;
    for (const w of words || []) total += popcountWord(w);
    return total;
  }

  function formatSet(elements) {
    if (!elements || elements.length === 0) return '∅';
    return `{ ${elements.join(', ')} }`;
  }

  function cloneState(st) {
    const bElements = Array.isArray(st?.bElements)
      ? Array.from(new Set(st.bElements.filter(x => Number.isInteger(x) && x >= 0 && x <= MAX_VALUE))).sort(
          (a, b) => a - b
        )
      : Array.from(COMPANION_B_DEFAULT);
    return {
      presetId: st?.presetId || 'custom',
      words: (st?.words || []).map(w => w & FULL_WORD_MASK),
      bElements
    };
  }

  function createEmptyState(presetId = 'sample') {
    const preset = PRESETS.find(p => p.id === presetId) || PRESETS[0];
    return {
      presetId: preset.id,
      words: wordsFromElements(preset.elements, preset.wordCount),
      bElements: Array.from(COMPANION_B_DEFAULT)
    };
  }

  function emptyMeta(overrides = {}) {
    return {
      activeWord: -1,
      activeBit: -1,
      wordRoles: {},
      bitRoles: {},
      newWords: [],
      maskRow: null, // { wordIndex, label, opLabel, rawMask, value, invert, resultValue, activeBit, tone }
      calcLines: [], // [{ label, text, tone }]
      formulaText: '',
      sequence: [],
      sequenceLabel: 'Set =',
      sequenceHighlightLast: false,
      sequenceTone: 'neutral',
      setOpView: null, // { opName, opSymbol, invertB, wordIndex, aWord, bWord, bInvWord, rWord, bWords, bElements, resultWords, phase }
      resultText: '',
      resultTone: 'neutral',
      ...overrides
    };
  }

  function makeBitKey(wi, bi) {
    return `${wi}:${bi}`;
  }

  function buildIndexLines(x, wi, bi) {
    return [
      {
        label: 'Word index',
        text: `x = ${x}  →  word = floor(${x} / ${WORD_BITS}) = ${wi}   (bitwise: ${x} >>> ${WORD_SHIFT} = ${wi})`,
        tone: 'active'
      },
      {
        label: 'Bit index',
        text: `bit  = ${x} mod ${WORD_BITS} = ${bi}   (bitwise: ${x} & ${WORD_MASK} = ${bi})`,
        tone: 'active'
      }
    ];
  }

  function createModel(initialState) {
    let state = cloneState(initialState || createEmptyState('sample'));
    let recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });

    function resetTrace() {
      recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });
    }

    function pushStep(text, meta = {}, opts = {}) {
      recorder.step(cloneState(state), text, {
        meta: emptyMeta(meta),
        pause: opts.pause,
        speed: opts.speed
      });
    }

    function pushTransition(text = '', meta = {}, opts = {}) {
      recorder.transition(cloneState(state), text, {
        meta: emptyMeta(meta),
        keepStatus: opts.keepStatus !== undefined ? opts.keepStatus : true,
        speed: opts.speed
      });
    }

    function showCurrent(text = 'Ready.') {
      resetTrace();
      pushStep(text, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function setSecondSet(elements) {
      resetTrace();
      const normalized = Array.isArray(elements)
        ? Array.from(new Set(elements.filter(x => Number.isInteger(x) && x >= 0 && x <= MAX_VALUE))).sort(
            (a, b) => a - b
          )
        : null;
      if (!normalized) {
        pushStep(`Enter valid comma-separated integers in [0..${MAX_VALUE}] for set B.`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.bElements = normalized;
      const bWordLen = Math.max(
        state.words.length,
        normalized.length ? wordIndexOf(normalized[normalized.length - 1]) + 1 : 1
      );
      const bWords = wordsFromElements(normalized, bWordLen).slice(0, MAX_WORDS);
      pushStep(`Updated set B = ${formatSet(normalized)} (${normalized.length} element(s)).`, {
        calcLines: [
          {
            label: 'Set B',
            text: `${formatSet(normalized)}   (${bWords.length} word(s))`,
            tone: 'ptr'
          }
        ],
        formulaText: `B = ${formatSet(normalized)}`
      });
      return recorder.toSnapshots();
    }

    function ensureCapacityFor(wi, opName, x, baseCalcLines = []) {
      if (wi < state.words.length) return false;
      const oldLen = state.words.length;
      const newLen = Math.min(MAX_WORDS, wi + 1);
      const added = [];
      for (let i = oldLen; i < newLen; i++) {
        state.words.push(0);
        added.push(i);
      }
      pushTransition(
        `${opName}(${x}): expanding words[] from ${oldLen} to ${newLen} words to hold index ${x}.`,
        {
          newWords: added,
          wordRoles: Object.fromEntries(added.map(i => [i, 'NEW'])),
          calcLines: [
            ...baseCalcLines,
            {
              label: 'Resize',
              text: `word ${wi} ≥ length ${oldLen}  →  expand words[] to ${newLen} word(s)`,
              tone: 'new'
            }
          ],
          formulaText: `ensureCapacity(${newLen})  →  allocated words[${oldLen}..${newLen - 1}] = 0`
        }
      );
      pushStep(
        `Allocated ${added.length} zero-initialized word(s): capacity is now ${newLen * WORD_BITS} bits (0..${newLen * WORD_BITS - 1}).`,
        {
          newWords: added,
          wordRoles: Object.fromEntries(added.map(i => [i, 'NEW'])),
          calcLines: [
            ...baseCalcLines,
            {
              label: 'Resize',
              text: `words.length = ${newLen}  (domain 0..${newLen * WORD_BITS - 1})`,
              tone: 'new'
            }
          ],
          formulaText: `words.length = ${newLen}  (domain 0..${newLen * WORD_BITS - 1})`
        }
      );
      return true;
    }

    function setBit(rawX) {
      resetTrace();
      const x = normalizeValue(rawX);
      if (x === null) {
        pushStep(`Enter an integer in [0..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const wi = wordIndexOf(x);
      const bi = bitIndexOf(x);
      const mask = (1 << bi) & FULL_WORD_MASK;
      const bKey = makeBitKey(wi, bi);
      const idxLines = buildIndexLines(x, wi, bi);
      const maskLine = {
        label: 'Mask (OR)',
        text: `mask = 1 << ${bi} = ${formatBinByte(mask)} (${formatHexByte(mask)})`,
        tone: 'ptr'
      };

      // Step 1: decompose x into wordIndex & bitIndex
      pushStep(
        `set(${x}): word = ${x} / ${WORD_BITS} = ${wi} (${x} >>> ${WORD_SHIFT}),  bit = ${x} % ${WORD_BITS} = ${bi} (${x} & ${WORD_MASK}).`,
        {
          activeWord: wi < state.words.length ? wi : -1,
          activeBit: bi,
          wordRoles: wi < state.words.length ? { [wi]: 'ACTIVE' } : {},
          bitRoles: wi < state.words.length ? { [bKey]: 'ACTIVE' } : {},
          calcLines: [...idxLines, maskLine],
          formulaText: `word = ${x} >>> ${WORD_SHIFT} = ${wi}   ·   bit = ${x} & ${WORD_MASK} = ${bi}`
        }
      );

      // Step 2: grow words[] if needed
      ensureCapacityFor(wi, 'set', x, idxLines);

      const oldWord = state.words[wi];
      const alreadySet = (oldWord & mask) !== 0;
      const newWord = (oldWord | mask) & FULL_WORD_MASK;

      // Step 3: show aligned mask row + exact OR calculation
      pushStep(
        alreadySet
          ? `Bit ${bi} in words[${wi}] is already 1 (${x} is already in the set).`
          : `Applying bitwise OR: words[${wi}] | (1 << ${bi}) = ${formatBinByte(oldWord)} | ${formatBinByte(mask)} = ${formatBinByte(newWord)}.`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: alreadySet ? 'FOUND' : 'ACTIVE' },
          bitRoles: { [bKey]: alreadySet ? 'FOUND' : 'ACTIVE' },
          maskRow: {
            wordIndex: wi,
            label: `mask = 1 << ${bi}`,
            opLabel: '|',
            rawMask: mask,
            value: mask,
            invert: false,
            resultValue: newWord,
            activeBit: bi,
            tone: alreadySet ? 'found' : 'new'
          },
          calcLines: [
            ...idxLines,
            maskLine,
            {
              label: 'Apply |',
              text: `${formatBinByte(oldWord)} | ${formatBinByte(mask)} = ${formatBinByte(newWord)} (${formatHexByte(newWord)})  →  ${alreadySet ? 'already 1' : 'set bit ' + bi + ' to 1'}`,
              tone: alreadySet ? 'found' : 'new'
            }
          ],
          formulaText: `words[${wi}] | mask  →  ${formatHexByte(oldWord)} | ${formatHexByte(mask)} = ${formatHexByte(newWord)}`
        }
      );

      if (alreadySet) {
        pushStep(`set(${x}): no change (${x} already present).`, {
          resultText: `Already present: ${x}`,
          resultTone: 'found'
        });
        return recorder.toSnapshots();
      }

      // Step 4: mutate word and highlight newly set bit
      state.words[wi] = newWord;
      pushStep(
        `Inserted ${x}: words[${wi}] updated to ${formatBinByte(newWord)} (${formatHexByte(newWord)}).`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: 'NEW' },
          bitRoles: { [bKey]: 'NEW' },
          calcLines: [
            ...idxLines,
            {
              label: 'Updated',
              text: `words[${wi}] = ${formatBinByte(newWord)} (${formatHexByte(newWord)})  ·  size = ${countBits(state.words)}`,
              tone: 'new'
            }
          ],
          sequence: [String(x)],
          sequenceLabel: 'Added:',
          sequenceHighlightLast: true,
          sequenceTone: 'new',
          formulaText: `words[${wi}] = ${formatBinByte(newWord)} (${formatHexByte(newWord)})  ·  size = ${countBits(state.words)}`
        }
      );

      pushStep(`Set ${x} (size = ${countBits(state.words)}).`, {});
      return recorder.toSnapshots();
    }

    function clearBit(rawX) {
      resetTrace();
      const x = normalizeValue(rawX);
      if (x === null) {
        pushStep(`Enter an integer in [0..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const wi = wordIndexOf(x);
      const bi = bitIndexOf(x);
      const mask = (1 << bi) & FULL_WORD_MASK;
      const invMask = (~mask) & FULL_WORD_MASK;
      const bKey = makeBitKey(wi, bi);
      const idxLines = buildIndexLines(x, wi, bi);

      if (wi >= state.words.length) {
        pushStep(
          `clear(${x}): word = ${wi} ≥ words.length (${state.words.length}), so ${x} is not in the set.`,
          {
            calcLines: [
              ...idxLines,
              {
                label: 'Result',
                text: `word ${wi} ≥ words.length (${state.words.length})  →  ${x} is not present`,
                tone: 'neutral'
              }
            ],
            formulaText: `word = ${x} >>> ${WORD_SHIFT} = ${wi} ≥ ${state.words.length}  →  not present`,
            resultText: `${x} not in set`,
            resultTone: 'neutral'
          }
        );
        return recorder.toSnapshots();
      }

      const oldWord = state.words[wi];
      const wasSet = (oldWord & mask) !== 0;
      const newWord = (oldWord & invMask) & FULL_WORD_MASK;
      const maskLine = {
        label: 'Mask (~)',
        text: `1 << ${bi} = ${formatBinByte(mask)}   →   ~mask = ${formatBinByte(invMask)} (${formatHexByte(invMask)})`,
        tone: 'delete'
      };

      pushStep(
        `clear(${x}): word = ${x} / ${WORD_BITS} = ${wi},  bit = ${x} % ${WORD_BITS} = ${bi}.`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: 'ACTIVE' },
          bitRoles: { [bKey]: 'ACTIVE' },
          calcLines: [...idxLines, maskLine],
          formulaText: `word = ${wi}   ·   bit = ${bi}   ·   ~(1 << ${bi}) = ${formatBinByte(invMask)}`
        }
      );

      pushStep(
        wasSet
          ? `Applying bitwise AND with inverted mask: words[${wi}] & ~(1 << ${bi}) = ${formatBinByte(newWord)}.`
          : `Bit ${bi} in words[${wi}] is already 0 (${x} is not in the set).`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: wasSet ? 'DELETE' : 'ACTIVE' },
          bitRoles: { [bKey]: wasSet ? 'DELETE' : 'ACTIVE' },
          maskRow: {
            wordIndex: wi,
            label: `~mask = ~(1 << ${bi})`,
            opLabel: '&',
            rawMask: mask,
            value: invMask,
            invert: true,
            resultValue: newWord,
            activeBit: bi,
            tone: 'delete'
          },
          calcLines: [
            ...idxLines,
            maskLine,
            {
              label: 'Apply & ~',
              text: `${formatBinByte(oldWord)} & ${formatBinByte(invMask)} = ${formatBinByte(newWord)} (${formatHexByte(newWord)})  →  ${wasSet ? 'bit ' + bi + ' cleared to 0' : 'already 0'}`,
              tone: 'delete'
            }
          ],
          formulaText: `words[${wi}] & ~mask  →  ${formatHexByte(oldWord)} & ${formatHexByte(invMask)} = ${formatHexByte(newWord)}`
        }
      );

      if (!wasSet) {
        pushStep(`clear(${x}): no change (${x} was not present).`, {});
        return recorder.toSnapshots();
      }

      state.words[wi] = newWord;
      pushStep(
        `Removed ${x}: words[${wi}] updated to ${formatBinByte(newWord)} (${formatHexByte(newWord)}).`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: 'MODIFIED' },
          bitRoles: { [bKey]: 'DELETE' },
          calcLines: [
            ...idxLines,
            {
              label: 'Updated',
              text: `words[${wi}] = ${formatBinByte(newWord)} (${formatHexByte(newWord)})  ·  size = ${countBits(state.words)}`,
              tone: 'delete'
            }
          ],
          sequence: [String(x)],
          sequenceLabel: 'Removed:',
          sequenceHighlightLast: false,
          sequenceTone: 'delete',
          formulaText: `words[${wi}] = ${formatBinByte(newWord)} (${formatHexByte(newWord)})  ·  size = ${countBits(state.words)}`
        }
      );

      pushStep(`Cleared ${x} (size = ${countBits(state.words)}).`, {});
      return recorder.toSnapshots();
    }

    function flipBit(rawX) {
      resetTrace();
      const x = normalizeValue(rawX);
      if (x === null) {
        pushStep(`Enter an integer in [0..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const wi = wordIndexOf(x);
      const bi = bitIndexOf(x);
      const mask = (1 << bi) & FULL_WORD_MASK;
      const bKey = makeBitKey(wi, bi);
      const idxLines = buildIndexLines(x, wi, bi);
      const maskLine = {
        label: 'Mask (XOR)',
        text: `mask = 1 << ${bi} = ${formatBinByte(mask)} (${formatHexByte(mask)})`,
        tone: 'ptr'
      };

      pushStep(
        `flip(${x}): word = ${wi},  bit = ${bi}.`,
        {
          activeWord: wi < state.words.length ? wi : -1,
          activeBit: bi,
          wordRoles: wi < state.words.length ? { [wi]: 'ACTIVE' } : {},
          bitRoles: wi < state.words.length ? { [bKey]: 'ACTIVE' } : {},
          calcLines: [...idxLines, maskLine],
          formulaText: `word = ${x} >>> ${WORD_SHIFT} = ${wi}   ·   bit = ${x} & ${WORD_MASK} = ${bi}`
        }
      );

      ensureCapacityFor(wi, 'flip', x, idxLines);

      const oldWord = state.words[wi];
      const newWord = (oldWord ^ mask) & FULL_WORD_MASK;
      const becameOne = (newWord & mask) !== 0;

      pushStep(
        `Applying bitwise XOR: words[${wi}] ^ (1 << ${bi}) = ${formatBinByte(newWord)}.`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: 'ACTIVE' },
          bitRoles: { [bKey]: 'ACTIVE' },
          maskRow: {
            wordIndex: wi,
            label: `mask = 1 << ${bi}`,
            opLabel: '^',
            rawMask: mask,
            value: mask,
            invert: false,
            resultValue: newWord,
            activeBit: bi,
            tone: becameOne ? 'new' : 'delete'
          },
          calcLines: [
            ...idxLines,
            maskLine,
            {
              label: 'Apply ^',
              text: `${formatBinByte(oldWord)} ^ ${formatBinByte(mask)} = ${formatBinByte(newWord)} (${formatHexByte(newWord)})  →  ${becameOne ? '0 → 1 (added)' : '1 → 0 (removed)'}`,
              tone: becameOne ? 'new' : 'delete'
            }
          ],
          formulaText: `words[${wi}] ^ mask  →  ${formatHexByte(oldWord)} ^ ${formatHexByte(mask)} = ${formatHexByte(newWord)}`
        }
      );

      state.words[wi] = newWord;
      pushStep(
        `Flipped bit ${x}: ${becameOne ? '0 → 1 (added)' : '1 → 0 (removed)'}.`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: becameOne ? 'NEW' : 'MODIFIED' },
          bitRoles: { [bKey]: becameOne ? 'NEW' : 'DELETE' },
          sequence: [String(x)],
          sequenceLabel: becameOne ? 'Added:' : 'Removed:',
          sequenceHighlightLast: becameOne,
          sequenceTone: becameOne ? 'new' : 'delete'
        }
      );

      pushStep(`Flipped ${x} (size = ${countBits(state.words)}).`, {});
      return recorder.toSnapshots();
    }

    function containsBit(rawX) {
      resetTrace();
      const x = normalizeValue(rawX);
      if (x === null) {
        pushStep(`Enter an integer in [0..${MAX_VALUE}].`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const wi = wordIndexOf(x);
      const bi = bitIndexOf(x);
      const mask = (1 << bi) & FULL_WORD_MASK;
      const bKey = makeBitKey(wi, bi);
      const idxLines = buildIndexLines(x, wi, bi);

      if (wi >= state.words.length) {
        pushStep(
          `contains(${x}): word = ${wi} ≥ words.length (${state.words.length}) → false.`,
          {
            calcLines: [
              ...idxLines,
              {
                label: 'Result',
                text: `word ${wi} ≥ words.length (${state.words.length})  →  false`,
                tone: 'delete'
              }
            ],
            formulaText: `word = ${wi} ≥ ${state.words.length}  →  false`,
            sequence: [`${x}: false`],
            sequenceLabel: 'Lookup:',
            sequenceHighlightLast: false,
            sequenceTone: 'delete'
          }
        );
        return recorder.toSnapshots();
      }

      const wordVal = state.words[wi];
      const masked = wordVal & mask;
      const found = masked !== 0;
      const maskLine = {
        label: 'Mask (&)',
        text: `mask = 1 << ${bi} = ${formatBinByte(mask)} (${formatHexByte(mask)})`,
        tone: 'ptr'
      };

      pushStep(
        `contains(${x}): word = ${wi},  bit = ${bi}.`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: 'ACTIVE' },
          bitRoles: { [bKey]: 'ACTIVE' },
          calcLines: [...idxLines, maskLine],
          formulaText: `word = ${x} >>> ${WORD_SHIFT} = ${wi}   ·   bit = ${x} & ${WORD_MASK} = ${bi}`
        }
      );

      pushStep(
        `(words[${wi}] & (1 << ${bi})) = ${formatBinByte(masked)} ${found ? '≠ 0 → true' : '== 0 → false'}.`,
        {
          activeWord: wi,
          activeBit: bi,
          wordRoles: { [wi]: found ? 'FOUND' : 'DELETE' },
          bitRoles: { [bKey]: found ? 'FOUND' : 'DELETE' },
          maskRow: {
            wordIndex: wi,
            label: `mask = 1 << ${bi}`,
            opLabel: '&',
            rawMask: mask,
            value: mask,
            invert: false,
            resultValue: masked,
            activeBit: bi,
            tone: found ? 'found' : 'delete'
          },
          calcLines: [
            ...idxLines,
            maskLine,
            {
              label: 'Test &',
              text: `${formatBinByte(wordVal)} & ${formatBinByte(mask)} = ${formatBinByte(masked)} ${found ? '≠ 0  →  true' : '== 0  →  false'}`,
              tone: found ? 'found' : 'delete'
            }
          ],
          formulaText: `(${formatHexByte(wordVal)} & ${formatHexByte(mask)}) = ${formatHexByte(masked)}  →  ${found}`,
          sequence: [found ? String(x) : `${x} ∉ S`],
          sequenceLabel: found ? 'Found:' : 'Result:',
          sequenceHighlightLast: found,
          sequenceTone: found ? 'found' : 'delete'
        }
      );

      pushStep(`contains(${x}) = ${found}.`, {});
      return recorder.toSnapshots();
    }

    function iterate() {
      resetTrace();
      const elems = toElements(state.words);
      if (elems.length === 0) {
        pushStep('Iterator: BitSet is empty (∅).', {
          formulaText: 'All words are 0  →  iterator yields ∅'
        });
        return recorder.toSnapshots();
      }

      const acc = [];
      const visitedBitRoles = {};

      for (let wi = 0; wi < state.words.length; wi++) {
        const w = state.words[wi] & FULL_WORD_MASK;
        if (w === 0) {
          pushStep(`Skipping empty word words[${wi}] == 0x00.`, {
            activeWord: wi,
            wordRoles: { [wi]: 'ACTIVE' },
            bitRoles: { ...visitedBitRoles },
            sequence: acc.slice(),
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: false,
            formulaText: `words[${wi}] == 0  →  skip word`
          });
          continue;
        }
        for (let bi = 0; bi < WORD_BITS; bi++) {
          if ((w & (1 << bi)) !== 0) {
            const val = wi * WORD_BITS + bi;
            const bKey = makeBitKey(wi, bi);
            acc.push(String(val));
            visitedBitRoles[bKey] = 'ACTIVE';
            const isLast = acc.length === elems.length;
            if (isLast) visitedBitRoles[bKey] = 'FOUND';
            pushStep(
              `Iterator yielded ${val} (words[${wi}], bit ${bi}).`,
              {
                activeWord: wi,
                activeBit: bi,
                wordRoles: { [wi]: isLast ? 'FOUND' : 'ACTIVE' },
                bitRoles: { ...visitedBitRoles },
                sequence: acc.slice(),
                sequenceLabel: 'Iterator:',
                sequenceHighlightLast: isLast,
                sequenceTone: isLast ? 'found' : 'active',
                formulaText: `next() = ${wi} × ${WORD_BITS} + ${bi} = ${val}`
              }
            );
            if (!isLast) visitedBitRoles[bKey] = 'FOUND';
          }
        }
      }

      pushStep(`Iterator complete: { ${elems.join(', ')} }.`, {});
      return recorder.toSnapshots();
    }

    function querySize() {
      resetTrace();
      let total = 0;
      const doneRoles = {};
      const parts = [];
      for (let wi = 0; wi < state.words.length; wi++) {
        const pc = popcountWord(state.words[wi]);
        total += pc;
        parts.push(`pc(${wi})=${pc}`);
        doneRoles[wi] = 'FOUND';
        pushStep(`popcount(words[${wi}]) = ${pc} (running total = ${total}).`, {
          activeWord: wi,
          wordRoles: { ...doneRoles, [wi]: 'ACTIVE' },
          sequence: parts.slice(),
          sequenceLabel: 'Popcount:',
          sequenceHighlightLast: wi === state.words.length - 1,
          sequenceTone: wi === state.words.length - 1 ? 'found' : 'active',
          formulaText: `size += popcount(${formatHexByte(state.words[wi])}) = ${pc}  →  ${total}`
        });
      }
      pushStep(`size() = ${total} element(s).`, {});
      return recorder.toSnapshots();
    }

    function queryMinMax(isMax) {
      resetTrace();
      const elems = toElements(state.words);
      if (elems.length === 0) {
        pushStep(`${isMax ? 'max' : 'min'}(): BitSet is empty (∅).`, {});
        return recorder.toSnapshots();
      }
      const start = isMax ? state.words.length - 1 : 0;
      const end = isMax ? -1 : state.words.length;
      const step = isMax ? -1 : 1;

      for (let wi = start; wi !== end; wi += step) {
        const w = state.words[wi] & FULL_WORD_MASK;
        if (w === 0) {
          pushStep(`Scanning words[${wi}] == 0x00 (empty, continue).`, {
            activeWord: wi,
            wordRoles: { [wi]: 'ACTIVE' },
            formulaText: `words[${wi}] == 0  →  skip`
          });
          continue;
        }
        let targetBit = -1;
        if (isMax) {
          for (let bi = WORD_BITS - 1; bi >= 0; bi--) {
            if ((w & (1 << bi)) !== 0) {
              targetBit = bi;
              break;
            }
          }
        } else {
          for (let bi = 0; bi < WORD_BITS; bi++) {
            if ((w & (1 << bi)) !== 0) {
              targetBit = bi;
              break;
            }
          }
        }
        const val = wi * WORD_BITS + targetBit;
        const bKey = makeBitKey(wi, targetBit);
        pushStep(
          `${isMax ? 'max' : 'min'}() = ${val} (words[${wi}], ${isMax ? 'highest' : 'lowest'} set bit = ${targetBit}).`,
          {
            activeWord: wi,
            activeBit: targetBit,
            wordRoles: { [wi]: 'FOUND' },
            bitRoles: { [bKey]: 'FOUND' },
            sequence: [String(val)],
            sequenceLabel: isMax ? 'max() =' : 'min() =',
            sequenceHighlightLast: true,
            sequenceTone: 'found',
            formulaText: `${isMax ? 'highestOneBit' : 'lowestOneBit'}(words[${wi}])  →  ${wi} × ${WORD_BITS} + ${targetBit} = ${val}`
          }
        );
        pushStep(`${isMax ? 'max' : 'min'}() = ${val}.`, {});
        return recorder.toSnapshots();
      }
      return recorder.toSnapshots();
    }

    function applySetOp(opId, rawBElements) {
      resetTrace();
      const bElements = Array.isArray(rawBElements)
        ? Array.from(new Set(rawBElements.filter(x => Number.isInteger(x) && x >= 0 && x <= MAX_VALUE))).sort(
            (a, b) => a - b
          )
        : state.bElements.slice();
      state.bElements = bElements;

      const opMeta = {
        union: { name: 'Union', sym: '|', invertB: false, fn: (a, b) => (a | b) & FULL_WORD_MASK },
        intersect: { name: 'Intersection', sym: '&', invertB: false, fn: (a, b) => (a & b) & FULL_WORD_MASK },
        diff: { name: 'Difference', sym: '& ~', invertB: true, fn: (a, b) => (a & ~b) & FULL_WORD_MASK },
        xor: { name: 'Symmetric Diff', sym: '^', invertB: false, fn: (a, b) => (a ^ b) & FULL_WORD_MASK }
      }[opId] || { name: 'Union', sym: '|', invertB: false, fn: (a, b) => (a | b) & FULL_WORD_MASK };

      const maxB = bElements.length > 0 ? bElements[bElements.length - 1] : 0;
      const bNeededWords = bElements.length > 0 ? wordIndexOf(maxB) + 1 : 1;
      const targetLen = Math.min(MAX_WORDS, Math.max(state.words.length, bNeededWords));
      const bWords = wordsFromElements(bElements, targetLen).slice(0, MAX_WORDS);

      if (state.words.length < bWords.length && (opId === 'union' || opId === 'xor')) {
        while (state.words.length < bWords.length) state.words.push(0);
      }

      const len = state.words.length;
      const origAWords = state.words.slice();
      const doneRoles = {};
      const accumElems = [];

      // Intro frame showing full A and full B side by side before word-by-word loop
      pushStep(
        `${opMeta.name}: A = ${formatSet(toElements(origAWords))},  B = ${formatSet(bElements)}.`,
        {
          setOpView: {
            opName: opMeta.name,
            opSymbol: opMeta.sym,
            invertB: opMeta.invertB,
            wordIndex: -1,
            aWord: 0,
            bWord: 0,
            bInvWord: FULL_WORD_MASK,
            rWord: 0,
            bWords: bWords.slice(),
            bElements: bElements.slice(),
            phase: 'intro'
          },
          calcLines: [
            {
              label: 'Set A',
              text: `${formatSet(toElements(origAWords))}   (${origAWords.length} word(s))`,
              tone: 'active'
            },
            {
              label: 'Set B',
              text: `${formatSet(bElements)}   (${bWords.length} word(s))`,
              tone: 'ptr'
            }
          ],
          sequence: [],
          sequenceLabel: `A ${opMeta.sym} B =`,
          sequenceHighlightLast: false,
          formulaText: `Applying ${opMeta.name} (${opMeta.sym}) word-by-word`
        }
      );

      for (let wi = 0; wi < len; wi++) {
        const aW = state.words[wi] & FULL_WORD_MASK;
        const bW = (bWords[wi] ?? 0) & FULL_WORD_MASK;
        const bInvW = (~bW) & FULL_WORD_MASK;
        const rW = opMeta.fn(aW, bW);

        for (let bi = 0; bi < WORD_BITS; bi++) {
          if ((rW & (1 << bi)) !== 0) accumElems.push(String(wi * WORD_BITS + bi));
        }

        const opLines = opMeta.invertB
          ? [
              {
                label: `Word ${wi}`,
                text: `A[${wi}] = ${formatBinByte(aW)} (${formatHexByte(aW)}),   B[${wi}] = ${formatBinByte(bW)} (${formatHexByte(bW)})`,
                tone: 'active'
              },
              {
                label: `Invert B`,
                text: `~B[${wi}] = ~${formatBinByte(bW)} = ${formatBinByte(bInvW)} (${formatHexByte(bInvW)})`,
                tone: 'delete'
              },
              {
                label: `Apply &`,
                text: `A[${wi}] & ~B[${wi}] = ${formatBinByte(aW)} & ${formatBinByte(bInvW)} = ${formatBinByte(rW)} (${formatHexByte(rW)})`,
                tone: 'new'
              }
            ]
          : [
              {
                label: `Word ${wi}`,
                text: `A[${wi}] = ${formatBinByte(aW)} (${formatHexByte(aW)}),   B[${wi}] = ${formatBinByte(bW)} (${formatHexByte(bW)})`,
                tone: 'active'
              },
              {
                label: `Apply ${opMeta.sym}`,
                text: `A[${wi}] ${opMeta.sym} B[${wi}] = ${formatBinByte(aW)} ${opMeta.sym} ${formatBinByte(bW)} = ${formatBinByte(rW)} (${formatHexByte(rW)})`,
                tone: 'new'
              }
            ];

        pushStep(
          `${opMeta.name} word ${wi}: ${formatBinByte(aW)} ${opMeta.sym} ${formatBinByte(bW)} = ${formatBinByte(rW)}.`,
          {
            activeWord: wi,
            wordRoles: { ...doneRoles, [wi]: 'ACTIVE' },
            setOpView: {
              opName: opMeta.name,
              opSymbol: opMeta.sym,
              invertB: opMeta.invertB,
              wordIndex: wi,
              aWord: aW,
              bWord: bW,
              bInvWord: bInvW,
              rWord: rW,
              bWords: bWords.slice(),
              bElements: bElements.slice(),
              phase: 'word'
            },
            calcLines: opLines,
            sequence: accumElems.slice(),
            sequenceLabel: `A ${opMeta.sym} B =`,
            sequenceHighlightLast: wi === len - 1,
            sequenceTone: wi === len - 1 ? 'found' : 'active',
            formulaText: `words[${wi}] = ${formatHexByte(aW)} ${opMeta.sym} ${formatHexByte(bW)} = ${formatHexByte(rW)}`
          }
        );

        state.words[wi] = rW;
        doneRoles[wi] = 'FOUND';
      }

      const finalElems = toElements(state.words);
      pushStep(
        `${opMeta.name} complete: ${formatSet(finalElems)} (size = ${finalElems.length}).`,
        {
          wordRoles: doneRoles,
          setOpView: {
            opName: opMeta.name,
            opSymbol: opMeta.sym,
            invertB: opMeta.invertB,
            wordIndex: -1,
            aWord: 0,
            bWord: 0,
            bInvWord: FULL_WORD_MASK,
            rWord: 0,
            bWords: bWords.slice(),
            bElements: bElements.slice(),
            phase: 'done'
          },
          calcLines: [
            {
              label: 'Done',
              text: `A ${opMeta.sym} B = ${formatSet(finalElems)}  (size = ${finalElems.length})`,
              tone: 'found'
            }
          ],
          sequence: finalElems.map(String),
          sequenceLabel: `A ${opMeta.sym} B =`,
          sequenceHighlightLast: false,
          sequenceTone: 'found',
          formulaText: `A ${opMeta.sym} B  →  size = ${finalElems.length}`
        }
      );
      pushStep(`${opMeta.name} applied (size = ${finalElems.length}).`, {});
      return recorder.toSnapshots();
    }

    function selectPreset(presetId) {
      resetTrace();
      const prevB = state.bElements.slice();
      state = createEmptyState(presetId);
      state.bElements = prevB;
      const label = PRESETS.find(p => p.id === state.presetId)?.name || state.presetId;
      pushStep(`Loaded preset "${label}".`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function randomize() {
      resetTrace();
      const wordCount = 4 + Math.floor(Math.random() * 2); // 4 or 5 words
      const maxElem = wordCount * WORD_BITS - 1;
      const targetCount = 6 + Math.floor(Math.random() * 7);
      const chosen = new Set();
      while (chosen.size < targetCount) {
        chosen.add(Math.floor(Math.random() * (maxElem + 1)));
      }
      state = {
        presetId: 'random',
        words: wordsFromElements(Array.from(chosen), wordCount),
        bElements: state.bElements.slice()
      };
      pushStep(`Generated random BitSet (size = ${chosen.size}, ${wordCount} words).`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function clearAll() {
      resetTrace();
      state = {
        presetId: 'custom',
        words: new Array(Math.max(2, state.words.length)).fill(0),
        bElements: state.bElements.slice()
      };
      pushStep('Cleared all bits in words[]. Set is now ∅.', {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    return {
      getState: () => cloneState(state),
      showCurrent,
      setSecondSet,
      setBit,
      clearBit,
      flipBit,
      containsBit,
      iterate,
      querySize,
      queryMin: () => queryMinMax(false),
      queryMax: () => queryMinMax(true),
      applySetOp,
      selectPreset,
      randomize,
      clearAll
    };
  }

  domain.WORD_BITS = WORD_BITS;
  domain.WORD_SHIFT = WORD_SHIFT;
  domain.WORD_MASK = WORD_MASK;
  domain.FULL_WORD_MASK = FULL_WORD_MASK;
  domain.DEFAULT_WORDS = DEFAULT_WORDS;
  domain.MAX_WORDS = MAX_WORDS;
  domain.MAX_VALUE = MAX_VALUE;
  domain.PRESETS = PRESETS;
  domain.COMPANION_B_DEFAULT = COMPANION_B_DEFAULT;
  domain.normalizeValue = normalizeValue;
  domain.parseElementList = parseElementList;
  domain.wordIndexOf = wordIndexOf;
  domain.bitIndexOf = bitIndexOf;
  domain.popcountWord = popcountWord;
  domain.formatHexByte = formatHexByte;
  domain.formatBinByte = formatBinByte;
  domain.wordsFromElements = wordsFromElements;
  domain.toElements = toElements;
  domain.countBits = countBits;
  domain.formatSet = formatSet;
  domain.createEmptyState = createEmptyState;
  domain.emptyMeta = emptyMeta;
  domain.createModel = createModel;
})(globalThis);
