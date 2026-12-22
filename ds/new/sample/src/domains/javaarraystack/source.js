const GC_ANIMATION = { unreachableValueKey: 'garbageV' };
const BASE = Object.freeze({ arrayLeftX: 300, arrayTopY: 170, structX: 210, structY: 170,
  cellPitch: 40, reallocOldArrayY: 115, reallocNewArrayY: 330, transientValueY: 45 });
class ArrayStackModel {
  constructor(values = [], capacity = 6) {
    this.values = [...values];
    this.capacity = capacity;
    this.storage = this.makeStorage(values, capacity);
    this.snapshots = [];
  }
  enqueue(snapshots) { this.snapshots.push(...snapshots); }
        makeStorage(vals, cap) {
          return Array.from({
            length: cap
          }, (_, i) => i < vals.length ? vals[i] : null)
        }
        cells(vals = this.values, cap = this.capacity, storage = this.storage, garbageValues = {}) {
          return Array.from({
            length: cap
          }, (_, i) => ({
            id: 'c' + i,
            v: i < storage.length ? storage[i] : null,
            [GC_ANIMATION.unreachableValueKey]: Object.prototype.hasOwnProperty.call(garbageValues, i) ? garbageValues[i] : undefined,
            i
          }))
        }
        snapshot(text, vals = this.values, cap = this.capacity, extra = {}) {
          const st = extra.storage ?? this.makeStorage(vals, cap);
          const garbageValues = extra.garbageValues ?? {};
          const originalText = String(text ?? '');
          const visualOnly = extra.visualOnly !== undefined ?
            !!extra.visualOnly :
            /^\s*Visualization only:/i.test(originalText);
          return {
            cells: this.cells(vals, cap, st, garbageValues),
            size: extra.size ?? vals.length,
            capacity: cap,
            ...extra,
            storage: st,
            values: [...vals],
            garbageValues,
            visualOnly,
            text: visualOnly ? '' : originalText
          }
        }
        reallocCells(vals, oldCap, newCap, copiedCount = 0) {
          const b = BASE,
            oldStorage = this.makeStorage(vals, oldCap),
            newStorage = this.makeStorage(vals.slice(0, copiedCount), newCap);
          const oldCells = Array.from({
            length: oldCap
          }, (_, i) => ({
            id: 'old' + i,
            fromId: 'c' + i,
            i,
            v: oldStorage[i],
            x: b.arrayLeftX + i * b.cellPitch,
            y: b.reallocOldArrayY,
            active: i < vals.length
          }));
          const newCells = Array.from({
            length: newCap
          }, (_, i) => ({
            id: 'new' + i,
            i,
            v: newStorage[i],
            x: b.arrayLeftX + i * b.cellPitch,
            y: b.reallocNewArrayY,
            active: i < copiedCount
          }));
          return [...oldCells, ...newCells]
        }
        reallocLabels(oldCap, newCap) {
          const b = BASE;
          const centeredLabelX = cap => b.arrayLeftX + (cap - 1) * b.cellPitch / 2 + 20;
          return [{
              text: 'old elements',
              x: centeredLabelX(oldCap),
              y: b.reallocOldArrayY - 30,
              color: '#777'
            },
            {
              text: 'new elements',
              x: centeredLabelX(newCap),
              y: b.reallocNewArrayY - 30,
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
          const finalStorage = this.makeStorage(vals, newCap);
          const finalCells = this.cells(vals, newCap, finalStorage).map(c => ({
            ...c,
            fromId: 'new' + c.i
          }));
          return this.snapshot(text, vals, newCap, {
            size: vals.length,
            capacity: newCap,
            storage: finalStorage,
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
            storage: this.makeStorage(vals, cap),
            flashSize: true,
            pause: true
          }));
          let newCap = Math.max(1, cap * 2);
          while (vals.length + need > newCap) newCap *= 2;
          snaps.push(this.reallocSnapshot('A new larger array is allocated; the current array moves smoothly to become the old array', vals, cap, newCap, 0, {
            pause: true
          }));
          for (let i = 0; i < vals.length; i++) {
            const b = BASE;
            const copyX = b.arrayLeftX + i * b.cellPitch;
            snaps.push(this.reallocSnapshot('Copying the object reference at index ' + i + ' to the new internal array.', vals, cap, newCap, i, {
              ghosts: [{
                id: 'copy' + i,
                i,
                v: vals[i],
                x: copyX,
                y: b.reallocOldArrayY,
                border: false
              }]
            }));
            snaps.push(this.reallocSnapshot('Visualization only: the copied reference is animated into the new internal array.', vals, cap, newCap, i, {
              ghosts: [{
                id: 'copy' + i,
                i,
                v: vals[i],
                x: copyX,
                y: b.reallocNewArrayY,
                border: false
              }]
            }));
            snaps.push(this.reallocSnapshot('The destination reference slot in the new internal array is filled.', vals, cap, newCap, i + 1, {
              flashCellIds: ['new' + i],
              pause: true
            }));
          }
          snaps.push(this.reallocSnapshot('All active stack references have been copied; the stack will now refer to the new internal array.', vals, cap, newCap, vals.length, {
            pause: true
          }));
          snaps.push(this.reallocFinalSnapshot('The elements reference is updated to refer to the new internal array', vals, newCap, {
            capacity: cap,
            flashElements: true,
            pause: true
          }));
          snaps.push(this.reallocFinalSnapshot('The effective capacity is now the length of the new internal array: ' + newCap, vals, newCap, {
            pause: true
          }));
          return {
            cap: newCap,
            snaps
          }
        }
        push(e) {
          if (isNaN(e)) return;

          const old = [...this.values],
            oldCap = this.capacity;
          let snaps = [this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', old, oldCap, {
            size: old.length,
            storage: [...this.storage]
          })];
          let ec = this.ensureSnaps(old, oldCap, 1, 'Before pushing,');
          snaps.push(...ec.snaps);
          let cap = ec.cap,
            st = this.makeStorage(old, cap);
          st[old.length] = e;
          snaps.push(this.snapshot('The new object reference is stored at the next free array slot.', old, cap, {
            size: old.length,
            storage: st,
            flashCells: [old.length],
            pause: true
          }));
          let vals = [...old, e];
          snaps.push(this.snapshot('The size field is incremented; the new value is now the top element', vals, cap, {
            size: vals.length,
            storage: st,
            flashSize: true,
            flashCells: [old.length],
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayStack state is displayed.', vals, cap, {
            size: vals.length,
            storage: st
          }));
          this.values = vals;
          this.capacity = cap;
          this.storage = st;
          this.enqueue(snaps);

        }
        top() {
          if (this.values.length === 0) {
            this.enqueue([this.snapshot('The stack is empty: top() would throw EmptyStackException', this.values, this.capacity, {
              size: 0,
              storage: this.storage,
              flashSize: true,
              pause: true
            }), this.snapshot('Visualization only: the completed ArrayStack state is displayed.', this.values, this.capacity, {
              size: 0,
              storage: this.storage
            })]);
            return
          }
          let i = this.values.length - 1;
          this.enqueue([this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage
          }), this.snapshot('The top reference is read without removing it.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage,
            cellLabels: [{
              text: 'elements[size-1]',
              i
            }],
            greenReferenceCells: [i],
            flashValueCells: [i],
            pause: true
          }), this.snapshot('Visualization only: the top value is displayed: ' + this.values[i] + '.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage,
            cellLabels: [{
              text: 'elements[size-1]',
              i
            }],
            greenReferenceCells: [i],
            flashValueCells: [i],
            pause: true
          }), this.snapshot('Visualization only: the reference arrow returns to its normal color.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage,
            pause: true
          }), this.snapshot('Visualization only: the completed ArrayStack state is displayed.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage
          })]);

        }
        pop() {
          if (this.values.length === 0) {
            this.enqueue([this.snapshot('The stack is empty: pop() would throw EmptyStackException', this.values, this.capacity, {
              size: 0,
              storage: this.storage,
              flashSize: true,
              pause: true
            }), this.snapshot('Visualization only: the completed ArrayStack state is displayed.', this.values, this.capacity, {
              size: 0,
              storage: this.storage
            })]);
            return
          }

          let old = [...this.values],
            cap = this.capacity,
            i = old.length - 1,
            removedValue = old[i],
            stBeforeNull = [...this.storage],
            stAfterNull = [...this.storage];
          stAfterNull[i] = null;
          let vals = old.slice(0, -1),
            unreachable = {
              [i]: removedValue
            },
            snaps = [
              this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', old, cap, {
                size: old.length,
                storage: stBeforeNull
              }),
              this.snapshot('The top array slot is set to null.', old, cap, {
                size: old.length,
                storage: stAfterNull,
                garbageValues: unreachable,
                flashCells: [i],
                pause: true
              }),
              this.snapshot('The size field is decremented; the former top object is no longer in the logical stack.', vals, cap, {
                size: vals.length,
                storage: stAfterNull,
                garbageValues: unreachable,
                flashSize: true,
                flashCells: [i],
                pause: true
              }),
              this.snapshot('The former top object is no longer reachable and may later be reclaimed by the garbage collector.', vals, cap, {
                size: vals.length,
                storage: stAfterNull,
                garbageValues: unreachable,
                crossCells: [i],
                pause: true
              }),
              this.snapshot('Visualization only: the unreachable value object is removed from the drawing.', vals, cap, {
                size: vals.length,
                storage: stAfterNull,
                pause: true
              }),
              this.snapshot('Visualization only: the completed ArrayStack state is displayed.', vals, cap, {
                size: vals.length,
                storage: stAfterNull
              })
            ];
          this.values = vals;
          this.storage = stAfterNull;
          this.enqueue(snaps);

        }
        isEmpty() {
          const e = this.values.length === 0;
          this.enqueue([this.snapshot('The size field is checked to determine whether the stack is empty.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage,
            flashSize: true,
            pause: true
          }), this.snapshot('Visualization only: the isEmpty result is displayed: ' + e + '.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage,
            flashSize: true,
            pause: true
          }), this.snapshot('Visualization only: the completed ArrayStack state is displayed.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage
          })])
        }
        showSize() {
          this.enqueue([this.snapshot('The size field is read directly.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage,
            flashSize: true,
            pause: true
          }), this.snapshot('Visualization only: the size result is displayed: ' + this.values.length + '.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage,
            flashSize: true,
            pause: true
          }), this.snapshot('Visualization only: the completed ArrayStack state is displayed.', this.values, this.capacity, {
            size: this.values.length,
            storage: this.storage
          })])
        }
        clear() {

          let old = [...this.values],
            st = [...this.storage],
            oldSize = old.length,
            snaps = [this.snapshot('Visualization only: the current ArrayStack state is displayed before the operation begins.', old, this.capacity, {
              size: oldSize,
              storage: st
            })];
          for (let j = 0; j < st.length; j++) {
            if (st[j] === null || st[j] === undefined) continue;
            const removedValue = st[j];
            st[j] = null;
            const garbage = {
              [j]: removedValue
            };
            snaps.push(this.snapshot('The reference at index ' + j + ' is set to null.', old, this.capacity, {
              size: oldSize,
              storage: [...st],
              garbageValues: garbage,
              flashCells: [j],
              pause: true
            }));
            snaps.push(this.snapshot('The former value at index ' + j + ' is no longer reachable and may later be reclaimed by the garbage collector.', old, this.capacity, {
              size: oldSize,
              storage: [...st],
              garbageValues: garbage,
              crossCells: [j],
              pause: true
            }));
            snaps.push(this.snapshot('Visualization only: the unreachable value object at index ' + j + ' is removed from the drawing.', old, this.capacity, {
              size: oldSize,
              storage: [...st],
              pause: true
            }))
          }
          this.values = [];
          this.storage = st;
          snaps.push(this.snapshot('All used references are null; the size field is set to 0.', [], this.capacity, {
            size: 0,
            storage: st,
            flashSize: true,
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayStack state is displayed.', [], this.capacity, {
            size: 0,
            storage: st
          }));
          this.enqueue(snaps);

        }

}
export { ArrayStackModel, BASE };
