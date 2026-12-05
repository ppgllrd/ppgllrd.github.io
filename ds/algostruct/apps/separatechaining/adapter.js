(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechaining = domains.separatechaining || {});

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  const SeparateChainingSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.SeparateChainingLayout.getBounds(null);
    },

    buildScene({ snapA, snapB, rawMorphProgress, theme, hoveredRecordId }) {
      const S = core.VISUAL_STANDARD;
      const L = domain.SeparateChainingLayout.VISUAL;
      const arrayWidth = domain.SeparateChainingLayout.arrayWidth;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const canvas = vp.createSceneCanvas({ trackOrder: true });

      if (!snapA) {
        return canvas.build({
          bounds: domain.SeparateChainingLayout.getBounds(null)
        });
      }

      const snap = (snapB || snapA).resolved.scene;
      const data = snap.tableData;
      const meta = snap.meta || {};
      const t = snapB ? rawMorphProgress : 1;
      const isAnimating = Boolean(snapB);

      const interpolateNull = typeof core.shouldInterpolateNullPointerArrows === 'function'
        ? core.shouldInterpolateNullPointerArrows()
        : true;

      const hashHelper = new domain.SeparateChainingHashTable(data.capacity, data.maxLoadFactor);

      function compileArrayAndLists(x, y, arrayData, arrayMeta, prefix, interactiveNodes) {
        const size = L.arrayCellSize;
        const dotOffset = S.cellCenter;
        const listStartY = y + size + L.bucketToNodeGap;
        const bucketMetaByIndex = new Map();
        const bucketCells = [];

        for (let i = 0; i < arrayData.capacity; i++) {
          const cx = x + i * L.arrayPitch;
          const cy = y;
          const dotX = cx + dotOffset;
          const dotY = cy + dotOffset;
          const list = arrayData.table[i] || [];
          const isMiss = arrayMeta.missIndex === i && !arrayMeta.isCleanup;

          let arrowTipX;
          let arrowTipY;
          let arrowId = `${prefix}:bucket:${i}:head`;
          let arrowAlpha = 1;

          if (list.length > 0) {
            let arrowEndY = listStartY;
            const isDeletingHead =
              list.length === 1 &&
              isAnimating &&
              arrayMeta.animation === 'slideUp' &&
              arrayMeta.animationCol === i &&
              arrayMeta.animationDepth === 0;
            let showHeadArrow = true;

            if (isDeletingHead) {
              if (interpolateNull && t < 0.96) {
                arrowEndY = listStartY + (dotY - listStartY) * t;
              } else {
                showHeadArrow = false;
              }
            } else if (arrayMeta.rehashOldSlideCol === i) {
              const p = Math.min(t / 0.45, 1);
              arrowEndY = listStartY + (1 - easeInOut(p)) * L.nodeVerticalStep;
            } else if (arrayMeta.rehashNewSlideCol === i) {
              const p = Math.min(t / 0.72, 1);
              const headY = listStartY + easeInOut(p) * L.nodeVerticalStep;
              if (t < 0.72) {
                arrowEndY = headY;
              } else {
                const blend = (t - 0.72) / 0.28;
                arrowEndY = headY * (1 - blend) + listStartY * blend;
              }
            }

            if (showHeadArrow) {
              arrowTipX = dotX;
              arrowTipY = arrowEndY;
            }
          } else if (arrayMeta.rehashNewSlideCol === i && t > 0.72) {
            arrowTipX = dotX;
            arrowTipY = listStartY;
            arrowId = `${prefix}:bucket:${i}:headFade`;
            arrowAlpha = Math.min(1, (t - 0.72) / 0.28);
          }

          bucketMetaByIndex.set(i, {
            isMiss,
            arrowId,
            arrowAlpha
          });

          bucketCells.push({
            id: i,
            i,
            v: '?',
            x: cx,
            y: cy,
            arrowTipX,
            arrowTipY
          });
        }

        vc.createObjectArray(theme, canvas, {
          idPrefix: `${prefix}:bucket`,
          cellW: size,
          cellCenter: dotOffset,
          radius: S.radius,
          dotR: S.dotR,
          indexLabelGap: 12,
          indexFont: S.fonts.indexLabel,
          arrowHead: S.stroke.arrowHeadLength,
          normalLineWidth: S.stroke.normalWidth,
          cells: bucketCells,
          resolveCell(cell) {
            const info = bucketMetaByIndex.get(cell.i) || {};
            return {
              hasReferencedValue: false,
              hasUnreachableValue: false,
              fill: info.isMiss ? theme.MISS_CELL_BG : theme.NODE_PTR_BG,
              dotColor: info.isMiss ? theme.TEXT_ON_SOLID : theme.PTR_BLUE,
              arrowColor: theme.PTR_BLUE,
              arrowWidth: S.stroke.normalWidth,
              arrowId: info.arrowId,
              arrowAlpha: info.arrowAlpha,
              drawInlineArrow: false,
              canInteract: false
            };
          }
        });

        for (let i = 0; i < arrayData.capacity; i++) {
          const cx = x + i * L.arrayPitch;
          const dotX = cx + dotOffset;
          const list = arrayData.table[i] || [];

          if (list.length > 0) {
            const getVisualProps = k => {
              let ny = listStartY + k * L.nodeVerticalStep;
              let alpha = 1;
              if (arrayMeta.rehashOldSlideCol === i) {
                const p = Math.min(t / 0.45, 1);
                ny = listStartY + (k + 1 - easeInOut(p)) * L.nodeVerticalStep;
              } else if (arrayMeta.rehashNewSlideCol === i) {
                const p = Math.min(t / 0.72, 1);
                ny = listStartY + (k + easeInOut(p)) * L.nodeVerticalStep;
              } else if (isAnimating && arrayMeta.animationCol === i) {
                if (arrayMeta.animation === 'slideDown') {
                  const splitTime = 0.65;
                  if (k === 0) {
                    ny = listStartY;
                    alpha = t < splitTime ? 0 : (t - splitTime) / (1 - splitTime);
                  } else {
                    const slideProgress = Math.min(t / splitTime, 1);
                    ny = listStartY + (k - 1 + slideProgress) * L.nodeVerticalStep;
                  }
                } else if (arrayMeta.animation === 'slideUp') {
                  if (k === arrayMeta.animationDepth) {
                    alpha = 1 - t;
                  } else if (k > arrayMeta.animationDepth) {
                    ny = listStartY + (k - t) * L.nodeVerticalStep;
                  }
                }
              }
              return { y: ny, alpha };
            };

            for (let k = 0; k < list.length; k++) {
              const node = list[k];
              const props = getVisualProps(k);
              if (props.alpha <= 0.01) continue;

              let bg = theme.NODE_VAL_BG;
              let ptrBg = theme.NODE_PTR_BG;
              let fgPtr = theme.PTR_BLUE;
              let dataBorder;
              let dataBorderWidth;
              let ptrBorder;
              let ptrWidth;
              let dataTextColor = theme.VAL_TEXT;

              if (!arrayMeta.isCleanup && arrayMeta.highlightNode && arrayMeta.highlightNode.col === i && arrayMeta.highlightNode.depth === k) {
                const type = arrayMeta.highlightNode.type;
                if (type === 'HIT') {
                  bg = theme.FOUND;
                  dataTextColor = theme.FOUND_TEXT;
                } else if (type === 'UPDATE') {
                  bg = theme.UPDATE_BG;
                  dataBorder = theme.DANGLING;
                  dataBorderWidth = S.stroke.normalWidth;
                  dataTextColor = theme.TEXT_ON_BRIGHT;
                } else if (type === 'EXAMINE') {
                  bg = theme.CHECK;
                  dataTextColor = theme.CHECK_TEXT;
                } else if (type === 'MISS_PTR') {
                  ptrBg = theme.MISS_CELL_BG;
                  fgPtr = theme.TEXT_ON_SOLID;
                }
              }

              const recId = interactiveNodes ? String(node.id) : `${prefix}:node:${node.id}`;
              const details = interactiveNodes ? hashHelper.hashDetails(node.key, arrayData.capacity) : null;

              vc.createLinkedNode(theme, canvas, {
                variant: 'hashEntry',
                id: recId,
                x: dotX,
                y: props.y,
                width: L.nodeWidth,
                boxH: L.nodeBoxH,
                nodeGap: L.nodeGap,
                ptrH: L.nodePtrH,
                key: node.key,
                bg,
                ptrBg,
                ptrBorder,
                ptrWidth,
                fgPtr,
                dataTextColor,
                dataBorder,
                dataBorderWidth,
                alpha: props.alpha,
                interactive: interactiveNodes,
                hoveredRecordId: interactiveNodes ? hoveredRecordId : null,
                payload: interactiveNodes ? { ...node, bucket: i, depth: k, desc: details.desc } : undefined,
                tooltip: interactiveNodes
                  ? { text: `'${node.key}' · ${details.desc}`, color: theme.PTR_BLUE, anchorY: props.y }
                  : undefined
              });

              if (k < list.length - 1) {
                const nextProps = getVisualProps(k + 1);
                const ptrCenterY = props.y + L.nodeBoxH + L.nodeGap + L.nodePtrH / 2;
                let linkAlpha = Math.min(props.alpha, nextProps.alpha);
                let targetY = nextProps.y;
                const isDeletingLastNode =
                  isAnimating &&
                  arrayMeta.animation === 'slideUp' &&
                  arrayMeta.animationCol === i &&
                  arrayMeta.animationDepth === list.length - 1 &&
                  k === list.length - 2;

                if (isDeletingLastNode) {
                  if (interpolateNull && t < 0.96) {
                    targetY = nextProps.y + (ptrCenterY - nextProps.y) * t;
                    linkAlpha = props.alpha;
                  } else {
                    linkAlpha = 0;
                  }
                } else if (isAnimating && arrayMeta.animation === 'slideUp' && k === arrayMeta.animationDepth - 1 && k + 2 < list.length) {
                  targetY = getVisualProps(k + 2).y;
                  linkAlpha = 1;
                }

                if (linkAlpha > 0.05) {
                  canvas.addConnector(
                    vp.pointerArrow({
                      id: `${prefix}:link:${node.id}`,
                      x1: dotX,
                      y1: ptrCenterY,
                      x2: dotX,
                      y2: targetY,
                      color: theme.PTR_BLUE,
                      lineWidth: S.stroke.normalWidth,
                      head: L.nodeArrowHead,
                      alpha: linkAlpha
                    })
                  );
                }
              }
            }
          }

          if (arrayMeta.targetIndex === i && !arrayMeta.isCleanup) {
            canvas.addConnector(
              vp.pointerArrow({
                id: `${prefix}:target:${i}`,
                x1: dotX,
                y1: y - 72,
                x2: dotX,
                y2: y - 28,
                color: theme.VISIT,
                lineWidth: S.stroke.normalWidth,
                head: S.stroke.arrowHeadLength
              })
            );
          }
        }
      }

      if (meta.rehashMode) {
        const oldW = arrayWidth(meta.oldCapacity);
        const newW = arrayWidth(data.capacity);
        const startX = -(oldW + L.rehashGap + newW) / 2;
        const baseY = L.baseY + 90;
        const oldTableX = startX;
        const newTableX = startX + oldW + L.rehashGap;

        canvas.addOverlay(
          vp.textLabel({
            id: 'label:oldTable',
            text: 'Old Table',
            x: oldTableX + oldW / 2,
            y: baseY - 36,
            font: S.fonts.sceneLabel,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'alphabetic'
          })
        );

        const filteredOldTable = (meta.oldTable || []).map(list =>
          list.filter(item => !meta.processedIds.includes(item.id) && (meta.flyingNode ? meta.flyingNode.id !== item.id : true))
        );
        const oldMeta = (meta.phase === 'FLYING' && meta.flyingNode)
          ? { isCleanup: true, rehashOldSlideCol: meta.flyingNode.fromIdx }
          : { isCleanup: true };
        compileArrayAndLists(oldTableX, baseY, { capacity: meta.oldCapacity, table: filteredOldTable }, oldMeta, 'old', false);

        const arrowX1 = oldTableX + oldW + 24;
        const arrowX2 = newTableX - 24;
        canvas.addConnector(
          vp.pointerArrow({
            id: 'rehash:arrow',
            x1: arrowX1,
            y1: baseY + S.cellCenter,
            x2: arrowX2,
            y2: baseY + S.cellCenter,
            color: theme.TEXT_MUTED,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength
          })
        );

        canvas.addOverlay(
          vp.textLabel({
            id: 'label:rehashing',
            text: 'Rehashing',
            x: (arrowX1 + arrowX2) / 2,
            y: baseY + S.cellCenter - 14,
            font: S.fonts.callout,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'alphabetic'
          })
        );

        canvas.addOverlay(
          vp.textLabel({
            id: 'label:newTable',
            text: 'New Table',
            x: newTableX + newW / 2,
            y: baseY - 36,
            font: S.fonts.sceneLabel,
            color: theme.POSITIVE_LABEL,
            align: 'center',
            baseline: 'alphabetic'
          })
        );

        let newDataForDraw = data;
        let newMeta = { isCleanup: true };
        if (meta.phase === 'FLYING' && meta.flyingNode) {
          newDataForDraw = {
            ...data,
            table: data.table.map(list => list.filter(n => n.id !== meta.flyingNode.id))
          };
          newMeta = { isCleanup: true, rehashNewSlideCol: meta.flyingNode.toIdx };
        }
        compileArrayAndLists(newTableX, baseY, newDataForDraw, newMeta, 'new', false);

        if (meta.phase === 'FLYING' && meta.flyingNode) {
          const fNode = meta.flyingNode;
          const listStartY = baseY + L.arrayCellSize + L.bucketToNodeGap;
          const srcX = oldTableX + fNode.fromIdx * L.arrayPitch + S.cellCenter;
          const srcY = listStartY;
          const destList = data.table[fNode.toIdx] || [];
          const destX = newTableX + fNode.toIdx * L.arrayPitch + S.cellCenter;
          const destY = listStartY;

          const ease = easeInOut(t);
          const currX = srcX + (destX - srcX) * ease;
          const currY = srcY + (destY - srcY) * ease;

          if (t > 0.1 && t < 0.98) {
            canvas.addConnector(
              vp.connector({
                id: 'rehash:flying:trail',
                route: 'line',
                x1: srcX,
                y1: srcY + L.nodeBoxH / 2,
                x2: currX,
                y2: currY + L.nodeBoxH / 2,
                color: theme.FLY_BG,
                lineWidth: 2,
                dashed: true,
                alpha: 0.35 * (1 - t)
              })
            );
          }

          vc.createLinkedNode(theme, canvas, {
            variant: 'hashEntry',
            id: `rehash:flying:${fNode.id}`,
            x: currX,
            y: currY,
            width: L.nodeWidth,
            boxH: L.nodeBoxH,
            nodeGap: L.nodeGap,
            ptrH: L.nodePtrH,
            key: fNode.key,
            bg: theme.FLY_BG,
            ptrBg: theme.FLY_BG,
            fgPtr: theme.PTR_BLUE,
            dataTextColor: theme.TEXT_ON_BRIGHT,
            interactive: false
          });

          if (destList.length > 1 && t > 0.65) {
            const slideProg = Math.min(t / 0.72, 1);
            const headY = listStartY + easeInOut(slideProg) * L.nodeVerticalStep;
            canvas.addConnector(
              vp.pointerArrow({
                id: 'rehash:flying:next',
                x1: currX,
                y1: currY + L.nodeBoxH + L.nodeGap + L.nodePtrH / 2,
                x2: destX,
                y2: headY,
                color: theme.PTR_BLUE,
                lineWidth: S.stroke.normalWidth,
                head: L.nodeArrowHead,
                alpha: Math.min(1, (t - 0.65) / 0.35)
              })
            );
          }
        }
      } else {
        const arrayW = arrayWidth(data.capacity);
        const startX = -(L.leftPanelW + arrayW) / 2 + L.leftPanelW;
        const sx = startX - L.leftPanelW;
        const sy = L.baseY;

        vc.createStructPanel(theme, canvas, {
          prefix: 'struct',
          multiRecord: true,
          x: sx,
          y: sy,
          header: {
            id: 'ptr:table',
            arrowId: 'ptr:table:arrow',
            label: 'hashTable',
            isGreen: false
          },
          fields: [
            {
              key: 'table',
              label: 'table',
              kind: 'ptr',
              externalDot: true,
              arrowId: 'struct:table:arrow',
              target: { x: startX, y: sy + S.cellCenter }
            },
            {
              key: 'size',
              label: 'size',
              kind: 'val',
              value: data.size
            },
            {
              key: 'maxLoadFactor',
              label: 'maxLoadFactor',
              kind: 'val',
              value: String(data.maxLoadFactor),
              baseFontSize: 28,
              fontMode: 'ratio'
            }
          ]
        });

        compileArrayAndLists(startX, L.baseY, data, meta, 'main', true);

        if (meta.hashCalc) {
          const fade = meta.isCleanup ? (1 - t) : 1;
          if (fade > 0.02) {
            const arrayCenterX = startX + arrayW / 2;
            vc.createHashBox(theme, canvas, {
              idPrefix: 'hash',
              centerX: arrayCenterX,
              y: L.baseY - 124,
              key: meta.hashCalc.key,
              hash: meta.hashCalc.hash,
              alpha: fade
            });
          }
        }
      }

      return canvas.build({
        useDrawOrder: true,
        bounds: domain.SeparateChainingLayout.getBounds((snapB || snapA).resolved)
      });
    }
  });

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = SeparateChainingSceneCompiler;
  domain.SeparateChainingSceneCompiler = SeparateChainingSceneCompiler;
})(globalThis);
