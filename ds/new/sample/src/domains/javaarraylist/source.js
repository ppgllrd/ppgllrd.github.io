const BASE = Object.freeze({ arrayLeftX: 325, arrayTopY: 160, structLeftX: 210, structTopY: 160,
  transientValueY: 20, cellPitch: 62, reallocOldArrayY: 125, reallocNewArrayY: 405 });
const METRICS = Object.freeze({ cellCenter: 29 });
const K = { k: '#1F2328' };
class JavaArrayListModel {
  constructor(state) {
    this.values = [...state.values]; this.capacity = state.capacity;
    this.storage = [...state.storage]; this.snapshots = [];
  }
  enqueueSnapshots(snapshots) { this.snapshots.push(...snapshots); }
        makeDisplayStorage(vals, cap = this.capacity) {
          return Array.from({
            length: cap
          }, (_, i) => i < vals.length ? vals[i] : '?');
        }
        cells(vals = this.values, cap = this.capacity, storageOverride = null) {
          return Array.from({
            length: cap
          }, (_, i) => {
            if (storageOverride) return {
              id: 'c' + i,
              v: storageOverride[i] !== undefined ? storageOverride[i] : '?',
              i
            };
            const hasVal = i < vals.length && vals[i] !== undefined;
            const hasStored = this.storage && i < this.storage.length && this.storage[i] !== undefined;
            return {
              id: 'c' + i,
              v: hasVal ? vals[i] : (hasStored ? this.storage[i] : '?'),
              i
            };
          });
        }
        snapshot(text, vals = this.values, cap = this.capacity, extra = {}) {
          const storageOverride = extra.storage ?? null;
          const originalText = String(text ?? '');
          const visualOnly = extra.visualOnly !== undefined ?
            !!extra.visualOnly :
            /^\s*Visualization only:/i.test(originalText);
          return {
            cells: this.cells(vals, cap, storageOverride),
            values: [...vals].slice(0, extra.size ?? vals.length),
            logicalStorage: this.cells(vals, cap, storageOverride).map(cell => cell.v),
            size: extra.size ?? this.values.length,
            capacity: cap,
            ...extra,
            visualOnly,
            text: visualOnly ? '' : originalText
          };
        }
        emitReferenceAssignment(snaps, {
          beforeVals,
          afterVals,
          cap,
          source = null,
          target,
          beforeExtra = {},
          afterExtra = {},
          texts
        }) {
          const push = (vals, extra, text, targetColor = false, flashTarget = false, sourceColor = true, visualOnly = false) => {
            snaps.push(this.snapshot(text, vals, cap, {
              ...extra,
              greenObjectArrows: sourceColor && source !== null ? [source] : [],
              redObjectArrows: targetColor ? [target] : [],
              flashRefDots: flashTarget ? [target] : [],
              visualOnly,
              pause: !visualOnly
            }));
          };

          push(beforeVals, beforeExtra, texts[0]);
          push(beforeVals, beforeExtra, texts[1], false, true);
          push(afterVals, afterExtra, texts[2], true, false);
          push(afterVals, afterExtra, texts[2], false, false, false, true);
        }
        commitStorage(vals, cap = this.capacity) {
          const next = Array.from({
            length: cap
          }, (_, i) => this.storage?.[i]);
          vals.forEach((v, i) => {
            next[i] = v
          });
          this.storage = next
        }
        reallocCells(vals, oldCap, newCap, copiedCount = 0) {
          const b = BASE,
            cellPitch = b.cellPitch,
            arrayLeftX = b.arrayLeftX,
            oldArrayTopY = b.reallocOldArrayY,
            newArrayTopY = b.reallocNewArrayY,
            stored = this.storage || [];
          const oldCells = Array.from({
            length: oldCap
          }, (_, i) => ({
            id: 'old' + i,
            fromId: 'c' + i,
            i,
            v: i < vals.length ? vals[i] : (stored[i] !== undefined ? stored[i] : '?'),
            x: arrayLeftX + i * cellPitch,
            y: oldArrayTopY
          }));
          const newCells = Array.from({
            length: newCap
          }, (_, i) => ({
            id: 'new' + i,
            i,
            v: i < copiedCount ? vals[i] : '?',
            x: arrayLeftX + i * cellPitch,
            y: newArrayTopY
          }));
          return [...oldCells, ...newCells]
        }
        reallocLabels(oldCap, newCap) {
          const b = BASE,
            m = METRICS,
            centeredLabelX = cap => b.arrayLeftX + (cap - 1) * b.cellPitch / 2 + m.cellCenter;
          return [{
              text: 'old elements',
              x: centeredLabelX(oldCap),
              y: b.reallocOldArrayY - 38,
              color: '#777'
            },
            {
              text: 'new elements',
              x: centeredLabelX(newCap),
              y: b.reallocNewArrayY - 38,
              color: '#2E7D32'
            }
          ]
        }
        reallocSnapshot(text, vals, oldCap, newCap, copiedCount, extra = {}) {
          return this.snapshot(text, vals, oldCap, {
            size: vals.length,
            capacity: oldCap,
            cells: this.reallocCells(vals, oldCap, newCap, copiedCount),
            labels: this.reallocLabels(oldCap, newCap),
            arrayPointerId: 'old0',
            ...extra
          })
        }
        reallocFinalSnapshot(text, vals, newCap, extra = {}) {
          const finalCells = this.cells(vals, newCap).map(c => ({
            ...c,
            fromId: 'new' + c.i
          }));
          return this.snapshot(text, vals, newCap, {
            size: vals.length,
            capacity: newCap,
            cells: finalCells,
            ...extra
          })
        }
        ensureSnaps(vals, cap, need, lead) {
          let snaps = [];
          if (vals.length + need <= cap) return {
            cap,
            snaps
          };
          snaps.push(this.snapshot(lead + ' the array is full, so capacity must be ensured', vals, cap, {
            size: vals.length,
            pause: true
          }));
          let newCap = Math.max(1, cap * 2);
          while (vals.length + need > newCap) newCap *= 2;
          snaps.push(this.reallocSnapshot('A new array with double capacity is allocated', vals, cap, newCap, 0, {
            fitCamera: true,
            pause: true
          }));
          for (let i = 0; i < vals.length; i++) {
            const b = BASE,
              copyX = b.arrayLeftX + i * b.cellPitch;
            snaps.push(this.reallocSnapshot('Copying reference ' + i + ' from the old array to the new array', vals, cap, newCap, i, {
              ghosts: [{
                id: 'copy' + i,
                i,
                v: vals[i],
                x: copyX,
                y: b.reallocOldArrayY,
                border: false
              }]
            }));
            snaps.push(this.reallocSnapshot('Reference ' + i + ' has been copied into the new array', vals, cap, newCap, i, {
              ghosts: [{
                id: 'copy' + i,
                i,
                v: vals[i],
                x: copyX,
                y: b.reallocNewArrayY,
                border: false
              }],
              pause: true
            }));
            snaps.push(this.reallocSnapshot('The new array now contains the first ' + (i + 1) + ' copied reference' + (i === 0 ? '' : 's'), vals, cap, newCap, i + 1, {
              flashRefDots: [i],
              pause: true
            }));
          }
          snaps.push(this.reallocSnapshot('All references are copied; the list reference is used to reach elements', vals, cap, newCap, vals.length, {
            greenList: true,
            flashElements: true,
            pause: true
          }));
          snaps.push(this.reallocSnapshot('The elements field is selected to refer to the new internal array', vals, cap, newCap, vals.length, {
            flashElements: true,
            pause: true
          }));
          snaps.push(this.reallocFinalSnapshot('The elements reference now points to the new internal array', vals, newCap, {
            capacity: cap,
            fitCamera: true,
            flashElements: true,
            redElements: true,
            pause: true
          }));
          snaps.push(this.reallocFinalSnapshot('Visualization only: elements pointer assignment highlights cleared', vals, newCap, {
            capacity: cap,
            fitCamera: true,
            visualOnly: true
          }));
          snaps.push(this.reallocFinalSnapshot('The effective capacity is now the length of the new internal array: ' + newCap, vals, newCap, {
            pause: true
          }));
          return {
            cap: newCap,
            snaps
          }
        }
        insert(idx, e) {
          if (isNaN(idx) || isNaN(e) || idx < 0 || idx > this.values.length) return;

          const old = [...this.values],
            oldCap = this.capacity;
          let snaps = [this.snapshot('The algorithm starts from the current ArrayList state', old, oldCap, {
            size: old.length
          })];
          let ec = this.ensureSnaps(old, oldCap, 1, 'Before inserting,');
          snaps.push(...ec.snaps);
          let cap = ec.cap,
            work = [...old];
          let insertBeforeExtra = {
              size: old.length
            },
            insertAfterExtra = {
              size: old.length
            };
          if (idx < old.length) {
            const b = BASE,
              source = [];
            for (let j = idx; j < old.length; j++) source.push(j);
            const hide = [...source],
              oldObjs = source.map(j => ({
                id: 'shiftObj' + j,
                i: j,
                v: work[j],
                x: b.arrayLeftX + j * b.cellPitch,
                y: b.arrayTopY,
                border: false
              }));
            let changed = [];
            for (let j = old.length - 1; j >= idx; j--) {
              const beforeChanged = [...changed];
              changed.push({
                from: j + 1,
                objId: 'shiftObj' + j
              });
              const unchanged = [];
              for (let k = idx; k <= j; k++) unchanged.push({
                from: k,
                objId: 'shiftObj' + k
              });
              const beforeExtra = {
                size: old.length,
                objBoxes: oldObjs,
                refArrows: [
                  ...beforeChanged,
                  ...(j + 1 < old.length ? [{
                    from: j + 1,
                    objId: 'shiftObj' + (j + 1)
                  }] : []),
                  ...unchanged
                ],
                hideObjectIndices: hide,
              };
              this.emitReferenceAssignment(snaps, {
                beforeVals: work,
                afterVals: work,
                cap,
                source: j,
                target: j + 1,
                beforeExtra,
                afterExtra: {
                  ...beforeExtra,
                  refArrows: [...changed, ...unchanged]
                },
                texts: [
                  'The reference in cell ' + j + ' is read as the source.',
                  'The pointer in cell ' + (j + 1) + ' is selected as the destination.',
                  'Cell ' + (j + 1) + ' now points to the object currently referenced by cell ' + j + '.'
                ]
              });
            }
            snaps.push(this.snapshot('For an instant, the insertion cell and the next cell both reference the leftmost shifted object', work, cap, {
              size: old.length,
              objBoxes: oldObjs,
              refArrows: [...changed, {
                from: idx,
                objId: 'shiftObj' + idx
              }],
              hideObjectIndices: hide,
              pause: true
            }));
            const moved = source.map(j => ({
              id: 'shiftObj' + j,
              fromId: 'shiftObj' + j,
              i: j + 1,
              v: work[j],
              x: b.arrayLeftX + (j + 1) * b.cellPitch,
              y: b.arrayTopY,
              border: false
            }));
            snaps.push(this.snapshot('Visualization only: shifted value objects are redrawn one position to the right.', work, cap, {
              size: old.length,
              objBoxes: moved,
              refArrows: [...changed, {
                from: idx,
                objId: 'shiftObj' + idx
              }],
              hideObjectIndices: hide,
              pause: true
            }));
            let shifted = [...work];
            for (let j = old.length - 1; j >= idx; j--) shifted[j + 1] = shifted[j];
            work = shifted;
            const newObj = {
              id: 'newInsertObj',
              i: idx,
              v: e,
              x: b.arrayLeftX + idx * b.cellPitch,
              y: b.arrayTopY,
              border: false
            };
            insertBeforeExtra = {
              size: old.length,
              objBoxes: [...moved, newObj],
              refArrows: [...changed, {
                from: idx,
                objId: 'shiftObj' + idx
              }],
              hideObjectIndices: [...hide, idx]
            };
            insertAfterExtra = {
              ...insertBeforeExtra,
              refArrows: [...changed, {
                from: idx,
                objId: 'newInsertObj'
              }]
            };
          }
          const beforeAssignment = [...work];
          work[idx] = e;
          let final = work.slice(0, old.length + 1);
          this.emitReferenceAssignment(snaps, {
            beforeVals: beforeAssignment,
            afterVals: final,
            cap,
            target: idx,
            beforeExtra: insertBeforeExtra,
            afterExtra: insertAfterExtra,
            texts: [
              'The new object is ready to be stored at index ' + idx + '.',
              'The pointer in cell ' + idx + ' is selected as the destination.',
              'The new object reference is stored at index ' + idx + '.'
            ]
          });
          snaps.push(this.snapshot('The size field is incremented after the insertion', final, cap, {
            size: old.length,
            flashSize: true,
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayList state is displayed.', final, cap, {
            size: final.length,
            storage: this.makeDisplayStorage(final, cap)
          }));
          this.commitStorage(final, cap);
          this.values = final;
          this.capacity = cap;
          this.enqueueSnapshots(snaps);
          ;
        }
        get(idx) {
          if (isNaN(idx) || idx < 0 || idx >= this.values.length) return;
          const b = BASE,
            m = METRICS,
            labelX = b.arrayLeftX + idx * b.cellPitch + m.cellCenter,
            labelY = b.arrayTopY - 50;
          let snaps = [
            this.snapshot('The algorithm starts from the current ArrayList state', this.values, this.capacity, {
              size: this.values.length
            }),
            this.snapshot('The reference at index ' + idx + ' is selected directly.', this.values, this.capacity, {
              size: this.values.length,
              labels: [{
                text: 'elements[' + idx + ']',
                x: labelX,
                y: labelY,
                font: '18px monospace',
                color: K.k
              }],
              greenObjectArrows: [idx],
              pause: true
            }),
            this.snapshot('Visualization only: the object referenced at index ' + idx + ' is highlighted.', this.values, this.capacity, {
              size: this.values.length,
              flashObjects: [idx],
              pause: true
            }),
            this.snapshot('Visualization only: the lookup result is displayed: get(' + idx + ') = ' + this.values[idx] + '.', this.values, this.capacity, {
              size: this.values.length,
              flashObjects: [idx],
              pause: true
            }),
            this.snapshot('Visualization only: the completed ArrayList state is displayed.', this.values, this.capacity, {
              size: this.values.length
            })
          ];
          this.enqueueSnapshots(snaps);
          ;
        }
        append(e) {
          if (isNaN(e)) return;

          const old = [...this.values],
            oldCap = this.capacity;
          let snaps = [this.snapshot('The algorithm starts from the current ArrayList state', old, oldCap, {
            size: old.length
          })];
          let ec = this.ensureSnaps(old, oldCap, 1, 'Before appending,');
          snaps.push(...ec.snaps);
          let vals = [...old],
            cap = ec.cap,
            beforeSizeIncrement = [...vals];
          beforeSizeIncrement[old.length] = e;
          snaps.push(this.snapshot('The new object reference is written at array index size', beforeSizeIncrement, cap, {
            size: old.length,
            flashRefDots: [old.length],
            pause: true
          }));
          vals.push(e);
          snaps.push(this.snapshot('The size field is incremented after storing the new element', vals, cap, {
            size: old.length,
            flashSize: true,
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayList state is displayed.', vals, cap, {
            size: vals.length
          }));
          this.commitStorage(vals, cap);
          this.values = vals;
          this.capacity = cap;
          this.enqueueSnapshots(snaps);

        }
        del(idx) {
          if (isNaN(idx) || idx < 0 || idx >= this.values.length) return;

          const old = [...this.values],
            cap = this.capacity,
            b = BASE;
          let work = [...old];
          let snaps = [this.snapshot('The algorithm starts from the current ArrayList state', old, cap, {
            size: old.length
          })];
          if (idx === old.length - 1) {
            const delObj = {
              id: 'deleteLastObj',
              i: idx,
              v: old[idx],
              x: b.arrayLeftX + idx * b.cellPitch,
              y: b.arrayTopY,
              border: false
            };
            snaps.push(this.snapshot('The last reference cell flashes before being set to null', old, cap, {
              size: old.length,
              flashRefDots: [idx],
              pause: true
            }));
            work[idx] = '?';
            snaps.push(this.snapshot('The last reference is now null; its arrow is removed and the null-reference circle remains', old, cap, {
              size: old.length,
              storage: [...work],
              objBoxes: [delObj],
              hideObjectIndices: [idx],
              pause: true
            }));
            snaps.push(this.snapshot('The removed last object has no remaining references, so it will be reclaimed by the garbage collector.', old, cap, {
              size: old.length,
              storage: [...work],
              objBoxes: [delObj],
              hideObjectIndices: [idx],
              crossObjectIds: ['deleteLastObj'],
              pause: true
            }));
            snaps.push(this.snapshot('Visualization only: the unreachable value object is removed from the drawing', old, cap, {
              size: old.length,
              storage: [...work],
              pause: true
            }));
            const final = old.slice(0, old.length - 1),
              finalStorage = this.makeDisplayStorage(final, cap);
            snaps.push(this.snapshot('The size field is decremented', final, cap, {
              size: final.length,
              storage: finalStorage,
              flashSize: true,
              pause: true
            }));
            snaps.push(this.snapshot('Visualization only: the completed ArrayList state is displayed.', final, cap, {
              size: final.length,
              storage: finalStorage
            }));
            this.commitStorage(work, cap);
            this.values = final;
            this.enqueueSnapshots(snaps);
            ;
            return;
          }
          const source = [];
          for (let j = idx; j < old.length; j++) source.push(j);
          const hide = [...source],
            objs = source.map(j => ({
              id: 'shiftObj' + j,
              i: j,
              v: old[j],
              x: b.arrayLeftX + j * b.cellPitch,
              y: b.arrayTopY,
              border: false
            }));
          const directRefs = source.map(j => ({
            from: j,
            objId: 'shiftObj' + j
          }));
          snaps.push(this.snapshot('The affected references are exposed before shifting starts', work, cap, {
            size: old.length,
            objBoxes: objs,
            refArrows: directRefs,
            hideObjectIndices: hide,
            pause: true
          }));
          let changed = [];
          for (let j = idx + 1; j < old.length; j++) {
            const beforeChanged = [...changed];
            changed.push({
              from: j - 1,
              objId: 'shiftObj' + j
            });
            const unchanged = [];
            for (let k = j; k < old.length; k++) unchanged.push({
              from: k,
              objId: 'shiftObj' + k
            });
            const beforeExtra = {
              size: old.length,
              objBoxes: objs,
              refArrows: [...beforeChanged, {
                from: j - 1,
                objId: 'shiftObj' + (j - 1)
              }, ...unchanged],
              hideObjectIndices: hide,
            };
            this.emitReferenceAssignment(snaps, {
              beforeVals: work,
              afterVals: work,
              cap,
              source: j,
              target: j - 1,
              beforeExtra,
              afterExtra: {
                ...beforeExtra,
                refArrows: [...changed, ...unchanged]
              },
              texts: [
                'The reference in cell ' + j + ' is read as the source.',
                'The pointer in cell ' + (j - 1) + ' is selected as the destination.',
                'Cell ' + (j - 1) + ' now points to the object currently referenced by cell ' + j + '.'
              ]
            });
          }
          snaps.push(this.snapshot('Before values move left, two references point to the last value: the old last cell and the new last cell', work, cap, {
            size: old.length,
            objBoxes: objs,
            refArrows: [...changed, {
              from: old.length - 1,
              objId: 'shiftObj' + (old.length - 1)
            }],
            hideObjectIndices: hide,
            pause: true
          }));
          snaps.push(this.snapshot('The removed object has no remaining references, so it will be reclaimed by the garbage collector.', work, cap, {
            size: old.length,
            objBoxes: objs,
            refArrows: [...changed, {
              from: old.length - 1,
              objId: 'shiftObj' + (old.length - 1)
            }],
            hideObjectIndices: hide,
            crossObjectIds: ['shiftObj' + idx],
            pause: true
          }));
          for (let j = idx + 1; j < old.length; j++) work[j - 1] = work[j];
          const moved = source.filter(j => j !== idx).map(j => ({
            id: 'shiftObj' + j,
            fromId: 'shiftObj' + j,
            i: j - 1,
            v: old[j],
            x: b.arrayLeftX + (j - 1) * b.cellPitch,
            y: b.arrayTopY,
            border: false
          }));
          const oldLastStillPoints = {
            from: old.length - 1,
            objId: 'shiftObj' + (old.length - 1)
          };
          snaps.push(this.snapshot('Visualization only: remaining value objects are redrawn one position to the left.', work, cap, {
            size: old.length,
            objBoxes: moved,
            refArrows: [...changed, oldLastStillPoints],
            hideObjectIndices: hide,
            pause: true
          }));
          snaps.push(this.snapshot('The old last cell will be overwritten with null so that there are not two references to the last object, which would prevent possible garbage collection.', work, cap, {
            size: old.length,
            objBoxes: moved,
            refArrows: [...changed, oldLastStillPoints],
            hideObjectIndices: hide,
            flashRefDots: [old.length - 1],
            pause: true
          }));
          work[old.length - 1] = '?';
          snaps.push(this.snapshot('The old last cell is set to null', work, cap, {
            size: old.length,
            storage: [...work],
            objBoxes: moved,
            refArrows: [...changed],
            hideObjectIndices: hide,
            pause: true
          }));
          const final = old.filter((_, i) => i !== idx),
            finalStorage = this.makeDisplayStorage(final, cap);
          snaps.push(this.snapshot('The size field is decremented', final, cap, {
            size: final.length,
            storage: finalStorage,
            flashSize: true,
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayList state is displayed.', final, cap, {
            size: final.length,
            storage: finalStorage
          }));
          this.commitStorage(work, cap);
          this.values = final;
          this.enqueueSnapshots(snaps);
          ;
        }
        clear() {

          let old = [...this.values],
            work = this.makeDisplayStorage(this.values, this.capacity);
          const b = BASE;
          let snaps = [this.snapshot('The algorithm starts from the current ArrayList state', old, this.capacity, {
            size: old.length,
            storage: work
          })];
          for (let j = 0; j < old.length; j++) {
            if (work[j] === '?') continue;
            const gcObj = {
              id: 'gcClearObj' + j,
              i: j,
              v: old[j],
              x: b.arrayLeftX + j * b.cellPitch,
              y: b.arrayTopY,
              border: false
            };
            snaps.push(this.snapshot('The reference at index ' + j + ' is about to be set to null.', old, this.capacity, {
              size: old.length,
              storage: [...work],
              flashRefDots: [j],
              pause: true
            }));
            work[j] = '?';
            snaps.push(this.snapshot('The reference at index ' + j + ' is now null.', old, this.capacity, {
              size: old.length,
              storage: [...work],
              objBoxes: [gcObj],
              hideObjectIndices: [j],
              flashRefDots: [j],
              pause: true
            }));
            snaps.push(this.snapshot('The object formerly referenced at index ' + j + ' is no longer reachable and may later be reclaimed by the garbage collector.', old, this.capacity, {
              size: old.length,
              storage: [...work],
              objBoxes: [gcObj],
              hideObjectIndices: [j],
              crossObjectIds: ['gcClearObj' + j],
              pause: true
            }));
            snaps.push(this.snapshot('Visualization only: the unreachable value object is removed from the drawing', old, this.capacity, {
              size: old.length,
              storage: [...work],
              pause: true
            }));
          }
          snaps.push(this.snapshot('The size field is set to 0. The allocated array is kept.', [], this.capacity, {
            size: 0,
            storage: [...work],
            flashSize: true,
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayList state is displayed.', [], this.capacity, {
            size: 0,
            storage: [...work]
          }));
          this.storage = [...work];
          this.values = [];
          this.enqueueSnapshots(snaps);
          ;
        }
        set(idx, e) {
          if (isNaN(idx) || isNaN(e) || idx < 0 || idx >= this.values.length) return;

          let old = [...this.values],
            upd = [...old];
          upd[idx] = e;
          const b = BASE,
            m = METRICS,
            labelX = b.arrayLeftX + idx * b.cellPitch + m.cellCenter,
            labelY = b.arrayTopY - 50;
          const accessLabel = [{
            text: 'elements[' + idx + ']',
            x: labelX,
            y: labelY,
            font: '18px monospace',
            color: K.k
          }];
          let snaps = [
            this.snapshot('The algorithm starts from the current ArrayList state', old, this.capacity, {
              size: old.length
            }),
            this.snapshot('The reference at index ' + idx + ' is selected directly.', old, this.capacity, {
              size: old.length,
              labels: accessLabel,
              greenObjectArrows: [idx],
              pause: true
            }),
            this.snapshot('The reference at index ' + idx + ' is selected before replacement.', old, this.capacity, {
              size: old.length,
              flashRefDots: [idx],
              pause: true
            }),
            this.snapshot('The value in the green object box is changed while the whole referenced item flashes', upd, this.capacity, {
              size: upd.length,
              flashCells: [idx],
              pause: true
            }),
            this.snapshot('Visualization only: the completed ArrayList state is displayed.', upd, this.capacity, {
              size: upd.length
            })
          ];
          this.commitStorage(upd, this.capacity);
          this.values = upd;
          this.enqueueSnapshots(snaps);

        }
        iteratorSnapshot(text, idx, extra = {}) {
          const b = BASE;
          const x = b.arrayLeftX + idx * b.cellPitch;
          const y = b.arrayTopY - 185;
          return this.snapshot(text, this.values, this.capacity, {
            size: this.values.length,
            iterators: [{
              id: 'iterator',
              label: 'iterator',
              index: idx,
              x,
              y
            }],
            ...extra
          });
        }
        iterate() {
          const size = this.values.length;
          let snaps = [this.snapshot('The iterator is created. Its counter starts at 0.', this.values, this.capacity, {
            size
          })];
          if (size === 0) {
            snaps.push(this.iteratorSnapshot('The iterator counter is 0 and size is 0, so iteration is complete.', 0, {
              pause: true
            }));
            snaps.push(this.snapshot('Visualization only: the completed ArrayList state is displayed.', this.values, this.capacity, {
              size
            }));
            this.enqueueSnapshots(snaps);
            ;
            return;
          }
          for (let i = 0; i < size; i++) {
            snaps.push(this.iteratorSnapshot('The iterator visits index ' + i + ' and reads value ' + this.values[i] + '.', i, {
              flashObjects: [i],
              pause: true
            }));
            snaps.push(this.iteratorSnapshot('The iterator counter is incremented to ' + (i + 1), i + 1, {
              pause: true
            }));
          }
          snaps.push(this.iteratorSnapshot('The iterator counter is equal to size. Iteration is complete.', size, {
            flashSize: true,
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayList state is displayed.', this.values, this.capacity, {
            size
          }));
          this.enqueueSnapshots(snaps);
          ;
        }

}
export { JavaArrayListModel, BASE };
