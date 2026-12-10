(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const families = (AlgoStruct.families = AlgoStruct.families || {});

  function isPrime(num) {
    if (num <= 1) return false;
    if (num <= 3) return true;
    if (num % 2 === 0 || num % 3 === 0) return false;
    for (let i = 5; i * i <= num; i += 6) {
      if (num % i === 0 || num % (i + 2) === 0) return false;
    }
    return true;
  }

  function nextPrime(num) {
    if (num <= 1) return 2;
    let p = num;
    while (!isPrime(++p));
    return p;
  }

  function hashDetails(key, cap, opts = {}) {
    const strKey = String(key);
    const verboseMask = Boolean(opts.verboseMask);

    if (/^-?\d+$/.test(strKey)) {
      const n = parseInt(strKey, 10) | 0;
      const masked = n & 0x7fffffff;
      const idx = masked % cap;
      const desc = verboseMask
        ? (n < 0
            ? `${n} & 0x7fffffff = ${masked} mod ${cap} = ${idx}`
            : `(${n} & 0x7fffffff) mod ${cap} = ${idx}`)
        : `${n} mod ${cap} = ${idx}`;
      return { idx, rawHash: n, masked, cap, kind: 'int', desc };
    }

    if (strKey.length === 1) {
      const code = strKey.charCodeAt(0);
      const masked = code & 0x7fffffff;
      const idx = masked % cap;
      const desc = verboseMask
        ? `ASCII('${strKey}')=${code} -> (${code} & 0x7fffffff) mod ${cap} = ${idx}`
        : `ASCII('${strKey}')=${code} mod ${cap} = ${idx}`;
      return { idx, rawHash: code, masked, cap, kind: 'char', desc };
    }

    let h = 0;
    for (let i = 0; i < strKey.length; i++) {
      h = (Math.imul(31, h) + strKey.charCodeAt(i)) | 0;
    }
    const masked = h & 0x7fffffff;
    const idx = masked % cap;
    const desc = verboseMask
      ? (h < 0
          ? `hashCode("${strKey}")=${h} -> (${h} & 0x7fffffff)=${masked} mod ${cap} = ${idx}`
          : `hashCode("${strKey}")=${h} -> (${h} & 0x7fffffff) mod ${cap} = ${idx}`)
      : `hashCode("${strKey}")=${h} mod ${cap} = ${idx}`;
    return { idx, rawHash: h, masked, cap, kind: 'string', desc };
  }

  function computeFadeAlpha(prevObj, nextObj, isAnimating, t) {
    if (!isAnimating) return 1;
    if (nextObj && !prevObj) return Math.min(1, t * 2);
    if (!nextObj && prevObj) return Math.max(0, 1 - t * 2);
    return 1;
  }

  const hashFamily = {
    isPrime,
    nextPrime,
    hashDetails,
    computeFadeAlpha
  };

  families.hash = hashFamily;
  core.hashCommon = hashFamily;
})(globalThis);
