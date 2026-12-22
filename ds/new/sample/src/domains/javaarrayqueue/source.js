const GC_ANIMATION = { unreachableValueKey: 'garbageV' };
const BASE = Object.freeze({ arrayLeftX: 300, arrayTopY: 160, structX: 210, structY: 160,
  cellPitch: 40, reallocOldArrayY: 105, reallocNewArrayY: 330, transientValueY: 35 });
class ArrayQueueModel {
  constructor(state) {
    this.capacity = state.capacity;
    this.storage = [...state.storage];
    this.first = state.first;
    this.last = state.last;
    this.size = state.size;
    this.snapshots = [];
  }
  enqueueSnapshots(snapshots) { this.snapshots.push(...snapshots); }
        makeStorage(cap = this.capacity) {
          return Array.from({
            length: cap
          }, (_, i) => this.storage[i] ?? null)
        }
        isActiveIndex(i, s) {
          if (s.size <= 0) return false;
          if (s.first <= s.last) return i >= s.first && i <= s.last;
          return i >= s.first || i <= s.last
        }
        cells(storage = this.storage, cap = this.capacity, garbageValues = {}) {
          return Array.from({
            length: cap
          }, (_, i) => ({
            id: 'c' + i,
            v: i < storage.length ? storage[i] : null,
            [GC_ANIMATION.unreachableValueKey]: Object.prototype.hasOwnProperty.call(garbageValues, i) ? garbageValues[i] : undefined,
            i
          }))
        }
        snapshot(text, extra = {}) {
          const storage = extra.storage ?? [...this.storage],
            cap = extra.capacity ?? this.capacity,
            garbageValues = extra.garbageValues ?? {},
            originalText = String(text ?? ''),
            visualOnly = extra.visualOnly !== undefined ? !!extra.visualOnly : /^\s*Visualization only:/i.test(originalText);
          return {
            cells: this.cells(storage, cap, garbageValues),
            capacity: cap,
            first: extra.first ?? this.first,
            last: extra.last ?? this.last,
            size: extra.size ?? this.size,
            ...extra,
            visualOnly,
            text: visualOnly ? '' : originalText,
            storage: [...storage],
            garbageValues
          }
        }
        next(i, cap = this.capacity) {
          return (i + 1) % cap
        }
        activeList(storage = this.storage, first = this.first, size = this.size, cap = this.capacity) {
          let out = [];
          for (let k = 0; k < size; k++) out.push(storage[(first + k) % cap]);
          return out
        }
        reallocCells(vals, sourceIndices, oldStorage, oldCap, newCap, copiedCount = 0) {
          const b = BASE;
          const newStorage = Array.from({
            length: newCap
          }, (_, i) => i < copiedCount ? vals[i] : null);
          const oldCells = Array.from({
            length: oldCap
          }, (_, i) => ({
            id: 'old' + i,
            fromId: 'c' + i,
            i,
            v: i < oldStorage.length ? oldStorage[i] : null,
            x: b.arrayLeftX + i * b.cellPitch,
            y: b.reallocOldArrayY,
            active: i < oldStorage.length && oldStorage[i] !== null && oldStorage[i] !== undefined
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
        reallocSnapshot(text, vals, sourceIndices, oldStorage, oldCap, newCap, copiedCount, extra = {}) {
          return this.snapshot(text, {
            capacity: oldCap,
            storage: [...oldStorage],
            first: this.first,
            last: this.last,
            size: this.size,
            cells: this.reallocCells(vals, sourceIndices, oldStorage, oldCap, newCap, copiedCount),
            labels: this.reallocLabels(oldCap, newCap),
            arrayPointerId: 'old0',
            ...extra
          })
        }
        reallocFinalSnapshot(text, vals, newCap, extra = {}) {
          const finalStorage = Array.from({
            length: newCap
          }, (_, i) => i < vals.length ? vals[i] : null);
          const finalCells = this.cells(finalStorage, newCap).map(c => ({
            ...c,
            fromId: 'new' + c.i
          }));
          return this.snapshot(text, {
            capacity: newCap,
            storage: finalStorage,
            first: 0,
            last: vals.length - 1,
            size: vals.length,
            cells: finalCells,
            ...extra
          })
        }
        ensureSnaps(need, lead) {
          let snaps = [];
          if (this.size + need <= this.capacity) return {
            cap: this.capacity,
            storage: [...this.storage],
            first: this.first,
            last: this.last,
            snaps
          };
          snaps.push(this.snapshot(lead + ' the circular array is full, so capacity must be ensured', {
            flashSize: true,
            pause: true
          }));
          const vals = this.activeList();
          const oldStorage = [...this.storage];
          const sourceIndices = Array.from({
            length: this.size
          }, (_, k) => (this.first + k) % this.capacity);
          let newCap = Math.max(1, this.capacity * 2);
          while (this.size + need > newCap) newCap *= 2;
          snaps.push(this.reallocSnapshot('A new larger array is allocated; the current circular array moves smoothly to become the old array', vals, sourceIndices, oldStorage, this.capacity, newCap, 0, {
            pause: true
          }));
          for (let k = 0; k < vals.length; k++) {
            const b = BASE;
            const sourceIndex = sourceIndices[k];
            const fromX = b.arrayLeftX + sourceIndex * b.cellPitch;
            const toX = b.arrayLeftX + k * b.cellPitch;
            snaps.push(this.reallocSnapshot('Copying queue element ' + k + ' from old elements[' + sourceIndex + '] to new elements[' + k + ']', vals, sourceIndices, oldStorage, this.capacity, newCap, k, {
              ghosts: [{
                id: 'copy' + k,
                i: k,
                v: vals[k],
                x: fromX,
                y: b.reallocOldArrayY,
                border: false
              }]
            }));
            snaps.push(this.reallocSnapshot('The copied reference, with its blue arrow and value, reaches new elements[' + k + ']', vals, sourceIndices, oldStorage, this.capacity, newCap, k, {
              ghosts: [{
                id: 'copy' + k,
                i: k,
                v: vals[k],
                x: toX,
                y: b.reallocNewArrayY,
                border: false
              }]
            }));
            snaps.push(this.reallocSnapshot('The destination cell in the new array is filled and its border flashes', vals, sourceIndices, oldStorage, this.capacity, newCap, k + 1, {
              flashCellIds: ['new' + k],
              pause: true
            }));
          }
          snaps.push(this.reallocSnapshot('All queue elements have been copied in logical order; elements will now point to the new array', vals, sourceIndices, oldStorage, this.capacity, newCap, vals.length, {
            pause: true
          }));
          snaps.push(this.reallocFinalSnapshot('The new array replaces the old one; first becomes 0 and last becomes size - 1', vals, newCap, {
            flashElements: true,
            flashFirst: true,
            flashLast: true,
            pause: true
          }));
          const st = Array.from({
            length: newCap
          }, (_, i) => i < vals.length ? vals[i] : null);
          return {
            cap: newCap,
            storage: st,
            first: 0,
            last: vals.length - 1,
            snaps
          }
        }
        enqueue(e) {
          if (isNaN(e)) return;

          let snaps = [this.snapshot('Visualization only: the current ArrayQueue state is displayed before the operation begins.')];
          let ec = this.ensureSnaps(1, 'Before enqueueing,');
          snaps.push(...ec.snaps);
          let cap = ec.cap,
            st = [...ec.storage],
            first = ec.first,
            last = ec.last,
            size = this.size;
          let newLast = (last + 1) % cap;
          snaps.push(this.snapshot('The last field is updated to advance(last).', {
            capacity: cap,
            storage: st,
            first,
            last: newLast,
            size,
            flashLast: true,
            pause: true
          }));
          st[newLast] = e;
          snaps.push(this.snapshot('The new reference is stored at elements[last]', {
            capacity: cap,
            storage: [...st],
            first,
            last: newLast,
            size,
            flashCells: [newLast],
            pause: true
          }));
          size++;
          snaps.push(this.snapshot('The size field is incremented; the element becomes the new last element', {
            capacity: cap,
            storage: [...st],
            first,
            last: newLast,
            size,
            flashSize: true,
            flashCells: [newLast],
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayQueue state is displayed.', {
            capacity: cap,
            storage: [...st],
            first,
            last: newLast,
            size
          }));
          this.capacity = cap;
          this.storage = st;
          this.first = first;
          this.last = newLast;
          this.size = size;
          this.enqueueSnapshots(snaps);

        }
        firstOp() {
          if (this.size === 0) {
            this.enqueueSnapshots([this.snapshot('The queue is empty: first() would throw EmptyQueueException.', {
              flashSize: true,
              pause: true
            }), this.snapshot('Visualization only: the completed ArrayQueue state is displayed.')]);
            return
          }
          this.enqueueSnapshots([this.snapshot('Visualization only: the current ArrayQueue state is displayed before the operation begins.'), this.snapshot('first() accesses elements[first]', {
            cellLabels: [{
              text: 'elements[first]',
              i: this.first
            }],
            greenReferenceCells: [this.first],
            flashValueCells: [this.first],
            flashFirst: true,
            pause: true
          }), this.snapshot('The first element is elements[first] = ' + this.storage[this.first], {
            cellLabels: [{
              text: 'elements[first]',
              i: this.first
            }],
            greenReferenceCells: [this.first],
            flashValueCells: [this.first],
            pause: true
          }), this.snapshot('Visualization only: the reference arrow is redrawn in its normal color.', {
            pause: true
          }), this.snapshot('Visualization only: the completed ArrayQueue state is displayed.')]);

        }
        dequeue() {
          if (this.size === 0) {
            this.enqueueSnapshots([this.snapshot('The queue is empty: dequeue() would throw EmptyQueueException.', {
              flashSize: true,
              pause: true
            }), this.snapshot('Visualization only: the completed ArrayQueue state is displayed.')]);
            return
          }

          let stBeforeNull = [...this.storage],
            stAfterNull = [...this.storage],
            oldFirst = this.first,
            removedValue = stBeforeNull[oldFirst],
            newFirst = this.next(this.first),
            newSize = this.size - 1,
            unreachable = {
              [oldFirst]: removedValue
            };
          stAfterNull[oldFirst] = null;
          let snaps = [
            this.snapshot('Visualization only: the current ArrayQueue state is displayed before the operation begins.', {
              storage: stBeforeNull
            }),
            this.snapshot('First, elements[first] is set to null.', {
              storage: [...stAfterNull],
              garbageValues: unreachable,
              flashCells: [oldFirst],
              pause: true
            }),
            this.snapshot('The first field is advanced and the size field is decremented.', {
              storage: [...stAfterNull],
              first: newFirst,
              last: this.last,
              size: newSize,
              garbageValues: unreachable,
              flashFirst: true,
              flashSize: true,
              pause: true
            }),
            this.snapshot('The value that used to be first is unreachable; the Java garbage collector may reclaim it later.', {
              storage: [...stAfterNull],
              first: newFirst,
              last: this.last,
              size: newSize,
              garbageValues: unreachable,
              crossCells: [oldFirst],
              pause: true
            }),
            this.snapshot('Visualization only: the unreachable value object is removed from the drawing after being marked as unreachable and eligible for later garbage collection.', {
              storage: [...stAfterNull],
              first: newFirst,
              last: this.last,
              size: newSize,
              pause: true
            }),
            this.snapshot('Visualization only: the completed ArrayQueue state is displayed.', {
              storage: [...stAfterNull],
              first: newFirst,
              last: this.last,
              size: newSize
            })
          ];
          this.storage = stAfterNull;
          this.first = newFirst;
          this.size = newSize;
          this.enqueueSnapshots(snaps);

        }
        isEmpty() {
          let e = this.size === 0;
          this.enqueueSnapshots([this.snapshot('isEmpty() checks whether size == 0', {
            flashSize: true,
            pause: true
          }), this.snapshot('Result: isEmpty() = ' + e, {
            flashSize: true,
            pause: true
          }), this.snapshot('Visualization only: the completed ArrayQueue state is displayed.')])
        }
        showSize() {
          this.enqueueSnapshots([this.snapshot('size() returns the integer field size', {
            flashSize: true,
            pause: true
          }), this.snapshot('Result: size() = ' + this.size, {
            flashSize: true,
            pause: true
          }), this.snapshot('Visualization only: the completed ArrayQueue state is displayed.')])
        }
        clear() {

          let st = [...this.storage],
            oldFirst = this.first,
            oldLast = this.last,
            oldSize = this.size,
            snaps = [this.snapshot('Visualization only: the current ArrayQueue state is displayed before the operation begins.')];
          for (let j = 0; j < st.length; j++) {
            if (st[j] === null || st[j] === undefined) continue;
            const removedValue = st[j];
            st[j] = null;
            const garbage = {
              [j]: removedValue
            };
            snaps.push(this.snapshot('elements[' + j + '] is set to null. Its value is still visible, but no array reference points to it.', {
              storage: [...st],
              first: oldFirst,
              last: oldLast,
              size: oldSize,
              garbageValues: garbage,
              flashCells: [j],
              pause: true
            }));
            snaps.push(this.snapshot('The former value at index ' + j + ' is unreachable; the Java garbage collector may reclaim it later.', {
              storage: [...st],
              first: oldFirst,
              last: oldLast,
              size: oldSize,
              garbageValues: garbage,
              crossCells: [j],
              pause: true
            }));
            snaps.push(this.snapshot('Visualization only: the unreachable value object is removed from the drawing after being marked as unreachable and eligible for later garbage collection.', {
              storage: [...st],
              first: oldFirst,
              last: oldLast,
              size: oldSize,
              pause: true
            }))
          }
          snaps.push(this.snapshot('The size field is set to 0, first is reset to 0, and last is reset to elements.length - 1.', {
            storage: [...st],
            first: 0,
            last: this.capacity - 1,
            size: 0,
            flashFirst: true,
            flashLast: true,
            flashSize: true,
            pause: true
          }));
          snaps.push(this.snapshot('Visualization only: the completed ArrayQueue state is displayed.', {
            storage: [...st],
            first: 0,
            last: this.capacity - 1,
            size: 0
          }));
          this.storage = st;
          this.first = 0;
          this.last = this.capacity - 1;
          this.size = 0;
          this.enqueueSnapshots(snaps);

        }

}
export { ArrayQueueModel, BASE };
