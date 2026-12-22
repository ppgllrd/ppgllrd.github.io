(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bs = (domains.bitset = domains.bitset || {});

  function getBitCellStyle(theme, isOne, role, isHovered) {
    if (isHovered && !role) {
      return {
        fill: isOne ? theme.NODE_VAL_BG : theme.WARM_CELL_BG,
        stroke: theme.RING_FOCUS,
        lineWidth: 2.2,
        text: isOne ? theme.POSITIVE_LABEL : theme.TEXT_DARK
      };
    }
    switch (role) {
      case 'ACTIVE':
        return {
          fill: theme.WARM_CELL_BG,
          stroke: theme.PATH_EDGE,
          lineWidth: 2.4,
          text: theme.TEXT_DARK
        };
      case 'NEW':
      case 'FOUND':
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.GREEN,
          lineWidth: 2.4,
          text: theme.POSITIVE_LABEL
        };
      case 'MODIFIED':
        return {
          fill: theme.DICT_VAL_BG,
          stroke: theme.PATH_EDGE,
          lineWidth: 2.2,
          text: theme.TEXT_DARK
        };
      case 'DELETE':
        return {
          fill: theme.EMPTY_FILL,
          stroke: theme.RED,
          lineWidth: 2.4,
          text: theme.RED
        };
      default:
        return isOne
          ? {
              fill: theme.NODE_VAL_BG,
              stroke: theme.TRANSPARENT,
              lineWidth: 0,
              text: theme.POSITIVE_LABEL
            }
          : {
              fill: theme.INACTIVE_FILL,
              stroke: theme.TRANSPARENT,
              lineWidth: 0,
              text: theme.EMPTY_TEXT
            };
    }
  }

  function getWordAccent(theme, role) {
    switch (role) {
      case 'ACTIVE':
      case 'MODIFIED':
        return theme.PATH_EDGE;
      case 'NEW':
      case 'FOUND':
        return theme.GREEN;
      case 'DELETE':
        return theme.RED;
      default:
        return theme.TRANSPARENT;
    }
  }

  function getToneColor(theme, tone) {
    switch (tone) {
      case 'active':
        return theme.PATH_EDGE;
      case 'ptr':
        return theme.PTR_BLUE;
      case 'new':
      case 'found':
        return theme.POSITIVE_LABEL;
      case 'delete':
        return theme.RED;
      default:
        return theme.TEXT_MUTED;
    }
  }

  function drawAlignedByteRow(scene, vp, theme, idPrefix, rowLabel, byteVal, layoutInfo, y, opts = {}) {
    const bitCols = bs.WORD_BITS;
    const cellW = bs.GEOM.cellW;
    const cellGap = bs.GEOM.cellGap;
    const cellH = opts.cellH || bs.GEOM.maskRowH || 30;
    const cy = y + cellH / 2;
    const zeroFill = opts.zeroFill || theme.BADGE_BG;
    const oneFill = opts.oneFill || theme.NODE_PTR_BG;
    const oneText = opts.oneText || theme.PTR_BLUE;

    if (opts.opPrefix) {
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:op`,
          text: opts.opPrefix,
          x: layoutInfo.gridX - 14,
          y: cy,
          font: `700 15px ${vp.FONT_CODE}`,
          color: opts.accent || theme.PTR_BLUE,
          align: 'right',
          baseline: 'middle'
        })
      );
    }

    scene.addOverlay(
      vp.textLabel({
        id: `${idPrefix}:label`,
        text: rowLabel,
        x: layoutInfo.contentX + 10,
        y: cy,
        font: `700 13px ${vp.FONT_CODE}`,
        color: opts.accent || theme.TEXT_MUTED,
        align: 'left',
        baseline: 'middle',
        maxWidth: Math.max(80, bs.GEOM.rowLabelW - 14)
      })
    );

    for (let col = 0; col < bitCols; col++) {
      const bi = bitCols - 1 - col;
      const bit = (byteVal >> bi) & 1;
      const x = layoutInfo.gridX + col * (cellW + cellGap);
      const isFocus = bi === opts.activeBit;
      const fill = isFocus
        ? opts.tone === 'delete'
          ? theme.EMPTY_FILL
          : opts.tone === 'found' || opts.tone === 'new'
            ? theme.NODE_VAL_BG
            : theme.WARM_CELL_BG
        : bit === 1
          ? oneFill
          : zeroFill;
      const stroke = isFocus
        ? opts.tone === 'delete'
          ? theme.RED
          : opts.tone === 'found' || opts.tone === 'new'
            ? theme.GREEN
            : theme.PATH_EDGE
        : theme.TRANSPARENT;

      scene.addOverlay(
        vp.flashOverlay('fillRect', {
          id: `${idPrefix}:c:${bi}`,
          x,
          y,
          w: cellW,
          h: cellH,
          radius: 7,
          fill,
          stroke: isFocus ? stroke : null,
          lineWidth: isFocus ? 2 : 0
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:t:${bi}`,
          text: String(bit),
          x: x + cellW / 2,
          y: cy + 0.5,
          font: `700 14px ${vp.FONT_CODE}`,
          color: isFocus
            ? opts.tone === 'delete'
              ? theme.RED
              : theme.TEXT_DARK
            : bit === 1
              ? oneText
              : theme.TEXT_MUTED,
          align: 'center',
          baseline: 'middle'
        })
      );

      if (Number.isInteger(opts.wordIndexForGlobal)) {
        const gVal = opts.wordIndexForGlobal * bitCols + bi;
        scene.addOverlay(
          vp.textLabel({
            id: `${idPrefix}:g:${bi}`,
            text: String(gVal),
            x: x + cellW / 2,
            y: y + cellH + 9,
            font: `${bit === 1 ? '700' : '500'} 10.5px ${vp.FONT_CODE}`,
            color: bit === 1 ? oneText : theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      }
    }

    const maskedByte = byteVal & bs.FULL_WORD_MASK;
    const summaryText = opts.showPopcount
      ? `${bs.formatHexByte(maskedByte)} · ${maskedByte} · ${bs.popcountWord(maskedByte)}`
      : `${bs.formatHexByte(maskedByte)} · ${maskedByte}`;

    scene.addOverlay(
      vp.textLabel({
        id: `${idPrefix}:hex`,
        text: summaryText,
        x: layoutInfo.summaryX + 8,
        y: cy,
        font: `600 13px ${vp.FONT_CODE}`,
        color: opts.accent || theme.TEXT_MUTED,
        align: 'left',
        baseline: 'middle'
      })
    );
  }

  function renderSequenceRibbon(scene, vp, theme, ribbonBox, meta, elements) {
    const startX = ribbonBox.x + 12;
    const cy = ribbonBox.y + ribbonBox.h / 2;
    const hasSeq = Array.isArray(meta.sequence) && meta.sequence.length > 0;
    const labelStr = hasSeq ? meta.sequenceLabel || 'Result:' : 'Set A =';
    const items = hasSeq ? meta.sequence : elements.map(String);

    const accent =
      hasSeq && meta.sequenceTone === 'delete'
        ? theme.RED
        : hasSeq && (meta.sequenceTone === 'found' || meta.sequenceTone === 'new')
          ? theme.POSITIVE_LABEL
          : theme.PTR_BLUE;

    scene.addOverlay(
      vp.textLabel({
        id: 'bs-rib:label',
        text: labelStr,
        x: startX,
        y: cy,
        font: `700 15px ${vp.FONT_CODE}`,
        color: accent,
        align: 'left',
        baseline: 'middle'
      })
    );

    const labelW = Math.max(70, labelStr.length * 9.5 + 12);
    let curX = startX + labelW;
    const maxRight = ribbonBox.x + ribbonBox.w - 130;

    if (items.length === 0) {
      scene.addOverlay(
        vp.textLabel({
          id: 'bs-rib:empty',
          text: '∅',
          x: curX + 8,
          y: cy,
          font: `700 17px ${vp.FONT_CODE}`,
          color: theme.EMPTY_TEXT,
          align: 'center',
          baseline: 'middle'
        })
      );
    } else {
      const showBraces = !hasSeq || labelStr === 'Iterator:' || labelStr.includes('=');
      const maxAvail = Math.max(120, maxRight - curX - (showBraces ? 28 : 8));
      const estW = items.reduce((s, it) => s + Math.max(22, it.length * 8.8 + 10) + 8, 0);
      const fs = estW > maxAvail ? Math.max(10.5, 13.5 * (maxAvail / estW)) : 13.5;
      const charW = fs * 0.62;

      if (showBraces) {
        scene.addOverlay(
          vp.textLabel({
            id: 'bs-rib:lb',
            text: '{',
            x: curX + 4,
            y: cy,
            font: `700 ${fs + 1}px ${vp.FONT_CODE}`,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'middle'
          })
        );
        curX += 14;
      }

      items.forEach((it, idx) => {
        const iw = Math.max(24, it.length * charW + 12);
        const isLastHl = hasSeq && meta.sequenceHighlightLast && idx === items.length - 1;
        const isNormalChip = !hasSeq || isLastHl;
        if (isNormalChip) {
          scene.addOverlay(
            vp.flashOverlay('fillRect', {
              id: `bs-rib:bg:${idx}`,
              x: curX,
              y: cy - 13,
              w: iw,
              h: 26,
              radius: 7,
              fill: isLastHl ? theme.NODE_VAL_BG : theme.BADGE_BG,
              stroke: isLastHl ? theme.GREEN : null,
              lineWidth: isLastHl ? 2 : 0
            })
          );
        }
        scene.addOverlay(
          vp.textLabel({
            id: `bs-rib:it:${idx}`,
            text: it,
            x: curX + iw / 2,
            y: cy + 0.5,
            font: `700 ${fs}px ${vp.FONT_CODE}`,
            color: isLastHl ? theme.POSITIVE_LABEL : theme.TEXT_DARK,
            align: 'center',
            baseline: 'middle'
          })
        );
        curX += iw;
        if (idx < items.length - 1) {
          scene.addOverlay(
            vp.textLabel({
              id: `bs-rib:sep:${idx}`,
              text: ',',
              x: curX + 4,
              y: cy + 1,
              font: `700 ${fs}px ${vp.FONT_CODE}`,
              color: theme.TEXT_MUTED,
              align: 'center',
              baseline: 'middle'
            })
          );
          curX += 10;
        }
      });

      if (showBraces) {
        scene.addOverlay(
          vp.textLabel({
            id: 'bs-rib:rb',
            text: '}',
            x: curX + 6,
            y: cy,
            font: `700 ${fs + 1}px ${vp.FONT_CODE}`,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'middle'
          })
        );
      }
    }

    // Right-aligned size badge
    scene.addOverlay(
      vp.textLabel({
        id: 'bs-rib:size',
        text: `size = ${elements.length}`,
        x: ribbonBox.x + ribbonBox.w - 12,
        y: cy,
        font: `700 14px ${vp.FONT_CODE}`,
        color: theme.TEXT_MUTED,
        align: 'right',
        baseline: 'middle'
      })
    );
  }

  function renderSetBSection(scene, vp, theme, res, meta, st) {
    const bBox = res.bSectionBox;
    if (!bBox) return;

    const bWords = res.bWords || [];
    const bElems = Array.isArray(meta.setOpView?.bElements)
      ? meta.setOpView.bElements
      : Array.isArray(st.bElements)
        ? st.bElements
        : [];
    const activeBWord =
      meta.setOpView && meta.setOpView.phase === 'word' ? meta.setOpView.wordIndex : -1;

    scene.addOverlay(
      vp.flashOverlay('fillRect', {
        id: 'bs-b-grid',
        x: bBox.x,
        y: bBox.y,
        w: bBox.w,
        h: bBox.h,
        radius: 12,
        fill: theme.INACTIVE_FILL,
        stroke: null,
        lineWidth: 0
      })
    );

    const bTitleText = `Set B = ${bs.formatSet(bElems)}`;
    scene.addOverlay(
      vp.textLabel({
        id: 'bs-b-title',
        text: bTitleText,
        x: bBox.x + 12,
        y: bBox.headerY,
        font: `700 13.5px ${vp.FONT_CODE}`,
        color: theme.PTR_BLUE,
        align: 'left',
        baseline: 'middle',
        maxWidth: bBox.w - 220
      })
    );

    scene.addOverlay(
      vp.textLabel({
        id: 'bs-b-meta',
        text: `${bElems.length} element(s) · ${bWords.length} word(s)`,
        x: bBox.x + bBox.w - 12,
        y: bBox.headerY,
        font: `600 12.5px ${vp.FONT_CODE}`,
        color: theme.TEXT_MUTED,
        align: 'right',
        baseline: 'middle'
      })
    );

    for (let wi = 0; wi < bWords.length; wi++) {
      const y = bBox.firstRowY + wi * bs.GEOM.bRowPitch;
      const isRowActive = wi === activeBWord;
      const bVal = (bWords[wi] ?? 0) & bs.FULL_WORD_MASK;

      if (isRowActive) {
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: `bs-b-hl:${wi}`,
            x: bBox.x + 4,
            y: y - 4,
            w: bBox.w - 8,
            h: bs.GEOM.bCellH + 22,
            radius: 10,
            fill: theme.TRANSPARENT,
            stroke: theme.PTR_BLUE,
            lineWidth: 2
          })
        );
      }

      drawAlignedByteRow(scene, vp, theme, `bs-b-r:${wi}`, `B[${wi}]`, bVal, res, y, {
        cellH: bs.GEOM.bCellH,
        accent: isRowActive ? theme.PTR_BLUE : theme.TEXT_MUTED,
        zeroFill: theme.BADGE_BG,
        oneFill: theme.NODE_PTR_BG,
        oneText: theme.PTR_BLUE,
        showPopcount: true,
        wordIndexForGlobal: wi
      });
    }
  }

  function renderCalcBox(scene, vp, theme, calcBox, calcLines) {
    if (!calcBox || calcBox.h <= 0 || !Array.isArray(calcLines) || calcLines.length === 0) return;

    scene.addOverlay(
      vp.flashOverlay('fillRect', {
        id: 'bs-calc-bg',
        x: calcBox.x,
        y: calcBox.y,
        w: calcBox.w,
        h: calcBox.h,
        radius: 12,
        fill: theme.INACTIVE_FILL,
        stroke: null,
        lineWidth: 0
      })
    );

    const labelColX = calcBox.x + 14;
    const textColX = calcBox.x + 114;
    const maxTextW = Math.max(120, calcBox.w - 128);

    calcLines.forEach((line, idx) => {
      const cy = calcBox.y + 10 + idx * bs.GEOM.calcLineH + bs.GEOM.calcLineH / 2 + 1;
      const toneColor = getToneColor(theme, line.tone);

      scene.addOverlay(
        vp.textLabel({
          id: `bs-calc:l:${idx}`,
          text: String(line.label || ''),
          x: labelColX,
          y: cy,
          font: `700 12.5px ${vp.FONT_CODE}`,
          color: toneColor,
          align: 'left',
          baseline: 'middle'
        })
      );

      scene.addOverlay(
        vp.textLabel({
          id: `bs-calc:t:${idx}`,
          text: String(line.text || ''),
          x: textColX,
          y: cy,
          font: `600 12.5px ${vp.FONT_CODE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle',
          maxWidth: maxTextW
        })
      );
    });
  }

  const BitSetSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const vp = core.visualPrimitives;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const scene = core.createSceneCanvas();
      if (!snapA || !snapA.state) return scene.build();

      const isMorphing = Boolean(snapB && snapB.state);
      const effT = isMorphing ? t : 1;
      const refSnap = effT > 0.5 && isMorphing ? snapB : snapA;
      const st = refSnap.state;
      const res = refSnap.resolved;
      const meta = refSnap.meta || {};
      const words = st.words || [];
      const contentW = res.ribbonBox.w;
      const wordRoles = meta.wordRoles || {};
      const bitRoles = meta.bitRoles || {};

      // 1. Title & capacity summary
      const titleLabel = res.bSectionBox
        ? `BitSet A  (words[${words.length}] · ${bs.WORD_BITS} bits/word visual)`
        : `BitSet  (words[${words.length}] · ${bs.WORD_BITS} bits/word visual)`;

      scene.addOverlay(
        vp.textLabel({
          id: 'bs-title',
          text: titleLabel,
          x: res.contentX + 6,
          y: 42,
          font: `700 18px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );

      scene.addOverlay(
        vp.textLabel({
          id: 'bs-cap',
          text: `domain: 0..${words.length * bs.WORD_BITS - 1}  ·  ${words.length} word(s)`,
          x: res.contentX + contentW - 6,
          y: 42,
          font: `600 13.5px ${vp.FONT_CODE}`,
          color: theme.TEXT_MUTED,
          align: 'right',
          baseline: 'middle'
        })
      );

      // 2. Column headers: local bit index 7..0 (MSB -> LSB)
      scene.addOverlay(
        vp.textLabel({
          id: 'bs-hdr:word',
          text: 'Word',
          x: res.contentX + 6,
          y: bs.GEOM.headerY,
          font: `700 13.5px ${vp.FONT_VALUE}`,
          color: theme.PTR_BLUE,
          align: 'left',
          baseline: 'middle'
        })
      );

      for (let col = 0; col < bs.WORD_BITS; col++) {
        const bi = bs.WORD_BITS - 1 - col;
        const cx = res.gridX + col * (bs.GEOM.cellW + bs.GEOM.cellGap) + bs.GEOM.cellW / 2;
        const isActiveCol = meta.activeBit === bi;
        scene.addOverlay(
          vp.textLabel({
            id: `bs-hdr:b:${bi}`,
            text: `bit ${bi}`,
            x: cx,
            y: bs.GEOM.headerY,
            font: `700 12px ${vp.FONT_CODE}`,
            color: isActiveCol ? theme.PATH_EDGE : theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      }

      scene.addOverlay(
        vp.textLabel({
          id: 'bs-hdr:val',
          text: 'Hex · Dec · pc',
          x: res.summaryX + 8,
          y: bs.GEOM.headerY,
          font: `700 13.5px ${vp.FONT_VALUE}`,
          color: theme.PTR_BLUE,
          align: 'left',
          baseline: 'middle'
        })
      );

      // 3. Word rows & interactive bit cells (Set A)
      for (const row of res.rows) {
        const wi = row.wi;
        const wordVal = (words[wi] ?? 0) & bs.FULL_WORD_MASK;
        const wRole = wordRoles[wi];
        const wAccent = getWordAccent(theme, wRole);

        if (wRole) {
          scene.addOverlay(
            vp.flashOverlay('fillRect', {
              id: `bs-row-hl:${wi}`,
              x: res.contentX,
              y: row.y - 7,
              w: contentW,
              h: bs.GEOM.cellH + 28,
              radius: 12,
              fill: theme.TRANSPARENT,
              stroke: wAccent,
              lineWidth: 2
            })
          );
        }

        scene.addOverlay(
          vp.textLabel({
            id: `bs-wlbl:${wi}`,
            text: `words[${wi}]`,
            x: row.labelX + 8,
            y: row.cy - 6,
            font: `700 15px ${vp.FONT_CODE}`,
            color: wRole ? wAccent : theme.TEXT_DARK,
            align: 'left',
            baseline: 'middle'
          })
        );
        scene.addOverlay(
          vp.textLabel({
            id: `bs-wrng:${wi}`,
            text: `bits ${row.rangeLabel}`,
            x: row.labelX + 8,
            y: row.cy + 13,
            font: `500 12px ${vp.FONT_CODE}`,
            color: theme.TEXT_MUTED,
            align: 'left',
            baseline: 'middle'
          })
        );

        for (const c of row.cells) {
          const isOne = ((wordVal >> c.bi) & 1) === 1;
          const bKey = `${c.wi}:${c.bi}`;
          const recId = `bs-bit:${c.globalVal}`;
          const isHovered = hoveredRecordId === recId;
          const cStyle = getBitCellStyle(theme, isOne, bitRoles[bKey], isHovered);

          scene.addRecord(
            vp.recordBox({
              id: recId,
              entityId: String(c.globalVal),
              payload: { value: c.globalVal, wi: c.wi, bi: c.bi, isOne },
              interactive: true,
              x: c.x,
              y: c.y,
              w: c.w,
              h: c.h,
              hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: c.w, h: c.h }],
              tooltip: {
                text: `Element ${c.globalVal}  |  words[${c.wi}] bit ${c.bi} = ${isOne ? 1 : 0} — click to toggle`,
                color: theme.PTR_BLUE,
                anchorY: c.y - 6
              },
              cells: [
                vp.rectCell({
                  offsetX: 0,
                  offsetY: 0,
                  w: c.w,
                  h: c.h,
                  radius: 10,
                  fill: cStyle.fill,
                  stroke: cStyle.lineWidth > 0 ? cStyle.stroke : theme.TRANSPARENT,
                  lineWidth: cStyle.lineWidth,
                  text: isOne ? '1' : '0',
                  textColor: cStyle.text,
                  font: `700 18px ${vp.FONT_CODE}`
                })
              ]
            })
          );

          // Subtle global element index underneath each cell
          scene.addOverlay(
            vp.textLabel({
              id: `bs-gidx:${c.globalVal}`,
              text: String(c.globalVal),
              x: c.cx,
              y: c.y + c.h + 12,
              font: `${isOne ? '700' : '500'} 11.5px ${vp.FONT_CODE}`,
              color: isOne ? theme.VAL_TEXT : theme.TEXT_MUTED,
              align: 'center',
              baseline: 'middle'
            })
          );
        }

        // Right-side summary (hex · dec · popcount)
        const pc = bs.popcountWord(wordVal);
        scene.addOverlay(
          vp.textLabel({
            id: `bs-wsum:${wi}`,
            text: `${bs.formatHexByte(wordVal)} · ${wordVal} · ${pc}`,
            x: row.summaryX + 8,
            y: row.cy,
            font: `600 13.5px ${vp.FONT_CODE}`,
            color: pc > 0 ? theme.TEXT_DARK : theme.EMPTY_TEXT,
            align: 'left',
            baseline: 'middle'
          })
        );
      }

      // 4. Optional aligned companion Set B full word array
      if (res.bSectionBox) {
        renderSetBSection(scene, vp, theme, res, meta, st);
      }

      // 5. Optional aligned bitwise mask band (3 or 4 rows) OR active set-op word comparison band (3 or 4 rows)
      if (meta.maskRow && res.auxBox.h > 0) {
        const m = meta.maskRow;
        const wi = m.wordIndex;
        const curWord = (words[wi] ?? 0) & bs.FULL_WORD_MASK;
        const accent = getToneColor(theme, m.tone === 'new' ? 'new' : m.tone === 'found' ? 'found' : m.tone === 'delete' ? 'delete' : 'active');
        const y0 = res.auxBox.y + 18;
        const pitch = bs.GEOM.maskRowPitch;

        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'bs-aux-bg',
            x: res.auxBox.x,
            y: res.auxBox.y,
            w: res.auxBox.w,
            h: res.auxBox.h,
            radius: 12,
            fill: theme.INACTIVE_FILL,
            stroke: null,
            lineWidth: 0
          })
        );

        drawAlignedByteRow(scene, vp, theme, 'bs-mask:w', `words[${wi}]`, curWord, res, y0, {
          activeBit: m.activeBit,
          tone: 'active',
          accent: theme.TEXT_DARK
        });

        let resultRowIdx = 2;
        if (m.invert) {
          const rawVal = Number.isInteger(m.rawMask) ? m.rawMask : (1 << m.activeBit) & bs.FULL_WORD_MASK;
          drawAlignedByteRow(scene, vp, theme, 'bs-mask:raw', `1 << ${m.activeBit}`, rawVal, res, y0 + pitch, {
            activeBit: m.activeBit,
            tone: 'active',
            accent: theme.PTR_BLUE
          });
          drawAlignedByteRow(scene, vp, theme, 'bs-mask:m', m.label, m.value, res, y0 + pitch * 2, {
            opPrefix: m.opLabel,
            activeBit: m.activeBit,
            tone: m.tone,
            accent
          });
          resultRowIdx = 3;
        } else {
          drawAlignedByteRow(scene, vp, theme, 'bs-mask:m', m.label, m.value, res, y0 + pitch, {
            opPrefix: m.opLabel,
            activeBit: m.activeBit,
            tone: m.tone,
            accent
          });
        }

        const ruleY = y0 + resultRowIdx * pitch - 4.5;
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'bs-aux-rule',
            x: res.gridX - 24,
            y: ruleY,
            w: res.gridW + 30,
            h: 1.5,
            radius: 1,
            fill: theme.INACTIVE_STROKE,
            stroke: null,
            lineWidth: 0
          })
        );

        drawAlignedByteRow(scene, vp, theme, 'bs-mask:r', 'result', m.resultValue, res, y0 + resultRowIdx * pitch, {
          opPrefix: '=',
          activeBit: m.activeBit,
          tone: m.tone,
          accent
        });
      } else if (meta.setOpView && meta.setOpView.phase === 'word' && res.auxBox.h > 0) {
        const s = meta.setOpView;
        const y0 = res.auxBox.y + 18;
        const pitch = bs.GEOM.maskRowPitch;

        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'bs-aux-bg',
            x: res.auxBox.x,
            y: res.auxBox.y,
            w: res.auxBox.w,
            h: res.auxBox.h,
            radius: 12,
            fill: theme.INACTIVE_FILL,
            stroke: null,
            lineWidth: 0
          })
        );

        drawAlignedByteRow(scene, vp, theme, 'bs-op:a', `A[${s.wordIndex}]`, s.aWord, res, y0, {
          accent: theme.TEXT_DARK,
          oneFill: theme.NODE_VAL_BG,
          oneText: theme.POSITIVE_LABEL
        });

        let resultRowIdx = 2;
        if (s.invertB) {
          drawAlignedByteRow(scene, vp, theme, 'bs-op:b', `B[${s.wordIndex}]`, s.bWord, res, y0 + pitch, {
            accent: theme.PTR_BLUE,
            oneFill: theme.NODE_PTR_BG,
            oneText: theme.PTR_BLUE
          });
          drawAlignedByteRow(scene, vp, theme, 'bs-op:binv', `~B[${s.wordIndex}]`, s.bInvWord, res, y0 + pitch * 2, {
            opPrefix: '&',
            accent: theme.RED,
            oneFill: theme.EMPTY_FILL,
            oneText: theme.RED
          });
          resultRowIdx = 3;
        } else {
          drawAlignedByteRow(scene, vp, theme, 'bs-op:b', `B[${s.wordIndex}]`, s.bWord, res, y0 + pitch, {
            opPrefix: s.opSymbol,
            accent: theme.PTR_BLUE,
            oneFill: theme.NODE_PTR_BG,
            oneText: theme.PTR_BLUE
          });
        }

        const ruleY = y0 + resultRowIdx * pitch - 4.5;
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'bs-aux-rule',
            x: res.gridX - 24,
            y: ruleY,
            w: res.gridW + 30,
            h: 1.5,
            radius: 1,
            fill: theme.INACTIVE_STROKE,
            stroke: null,
            lineWidth: 0
          })
        );

        const resultLabel = s.invertB ? 'A & ~B' : `A ${s.opSymbol} B`;
        drawAlignedByteRow(scene, vp, theme, 'bs-op:r', resultLabel, s.rWord, res, y0 + resultRowIdx * pitch, {
          opPrefix: '=',
          accent: theme.POSITIVE_LABEL,
          oneFill: theme.NODE_VAL_BG,
          oneText: theme.POSITIVE_LABEL
        });
      }

      // 6. Optional structured calculation breakdown card (word index, bit index, mask, result)
      renderCalcBox(scene, vp, theme, res.calcBox, meta.calcLines);

      // 7. Bottom synchronized logical set / iterator ribbon
      const elements = bs.toElements(words);
      scene.addOverlay(
        vp.flashOverlay('fillRect', {
          id: 'bs-rib-bg',
          x: res.ribbonBox.x,
          y: res.ribbonBox.y,
          w: res.ribbonBox.w,
          h: res.ribbonBox.h,
          radius: 12,
          fill: theme.INACTIVE_FILL,
          stroke: null,
          lineWidth: 0
        })
      );
      renderSequenceRibbon(scene, vp, theme, res.ribbonBox, meta, elements);

      return scene.build({ bounds: res.bounds });
    }
  });

  bs.BitSetSceneCompiler = BitSetSceneCompiler;
})(globalThis);
