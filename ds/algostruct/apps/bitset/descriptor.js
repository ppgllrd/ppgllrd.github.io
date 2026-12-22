(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bs = (domains.bitset = domains.bitset || {});

  const descriptor = {
    id: 'bitset',
    title: 'BitSet',
    shortLabel: 'BitSet',
    fullTitle: 'BitSet · Bit-Array Set Representation',
    subtitle:
      'Set of non-negative integers packed into an array of binary words (8-bit words visually; real implementations typically use 64-bit longs), with animated bit masks, dynamic resizing, iterator, and set operations',
    drawerTitle: 'Inspector',
    defaultStatus: 'BitSet ready. Click any bit to toggle it, or run a bitwise operation.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'bit-one',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          label: 'Bit = 1 (element present in set)'
        },
        {
          id: 'bit-zero',
          swatchKind: 'colorBox',
          colorKey: 'INACTIVE_FILL',
          label: 'Bit = 0 (element absent)'
        },
        {
          id: 'active',
          swatchKind: 'colorBox',
          colorKey: 'WARM_CELL_BG',
          borderColorKey: 'PATH_EDGE',
          label: 'Active word, bit, or mask position'
        },
        {
          id: 'found',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Added, matched, or yielded bit'
        },
        {
          id: 'delete',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Cleared bit or negative lookup'
        }
      ];
    },

    helpTitle: 'BitSet (Bit Array)',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A BitSet represents a set of non-negative integers using a compact array of binary words (words[]), where each bit at position x is 1 if x belongs to the set and 0 otherwise.',
          'For readability, this visualization uses 8-bit words (1 byte per row: word = x >>> 3, bit = x & 7, capacity up to 64 elements). A real implementation typically uses 64-bit words — for example, Java’s java.util.BitSet stores a long[] array where word = x >>> 6 and bit = x & 63 (packing 64 elements per word and running 64-bit CPU instructions in parallel).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'set(x) / add:',
            text: 'Computes word = x >>> 3 and bit = x & 7, grows words[] if needed, and applies words[word] |= (1 << bit).',
            complexity: 'O(1) amortized'
          },
          {
            lead: 'clear(x) / remove:',
            text: 'Computes word and bit indices and applies words[word] &= ~(1 << bit) to reset bit x to 0.',
            complexity: 'O(1)'
          },
          {
            lead: 'flip(x):',
            text: 'Toggles bit x using bitwise XOR: words[word] ^= (1 << bit), expanding words[] if necessary.',
            complexity: 'O(1) amortized'
          },
          {
            lead: 'contains(x):',
            text: 'Tests membership with a single bitwise AND: (words[word] & (1 << bit)) != 0.',
            complexity: 'O(1)'
          },
          {
            lead: 'iterator():',
            text: 'Skips zero words and yields each set bit in ascending order one by one.',
            complexity: 'O(words.length + size)'
          },
          {
            lead: 'size() (popcount):',
            text: 'Sums the population count (number of 1 bits) across all words.',
            complexity: 'O(words.length)'
          },
          {
            lead: 'min() / max():',
            text: 'Scans from the first or last non-zero word to locate its lowest or highest set bit.',
            complexity: 'O(words.length)'
          },
          {
            lead: 'Union / Intersect / Diff / XOR:',
            text: 'Combines words[] word-by-word against editable set B (comma-separated integers in the B input; press Enter to update or toggle Show B to keep it visible) using |, &, & ~, or ^. Difference explicitly displays both B[i] and ~B[i]. In real 64-bit implementations, 64 elements are processed per single word operation.',
            complexity: 'O(words.length)'
          },
          {
            lead: 'Index & Mask Breakdown:',
            text: 'Each bit operation shows the word index (floor(x / 8) = x >>> 3), bit index (x mod 8 = x & 7), bit mask (1 << bit, plus ~mask for clear), and resulting word on the canvas.',
            complexity: 'O(1)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: '8-bit Visual Words vs. 64-bit Real Words:',
            text: 'This visualizer uses 8-bit rows strictly so every bit index and mask fits comfortably on screen. Production implementations almost always use 64-bit words (long[] in Java, uint64_t[] in C/C++), reducing array overhead and speeding up bulk set operations by 8× compared to bytes.'
          },
          {
            lead: 'Space Complexity:',
            text: 'Memory depends on the maximum stored integer U rather than the number of elements: Θ(U / W) words (about 1 bit per possible value). It shines for dense integer ranges and becomes sparse-inefficient when storing a single very large key.'
          }
        ]
      }
    ]
  };

  bs.descriptor = descriptor;
})(globalThis);
