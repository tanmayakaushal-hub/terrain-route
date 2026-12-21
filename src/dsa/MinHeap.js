// ============================================================================
// Custom Binary Min-Heap Priority Queue with Operation Telemetry
// O(log V) push/pop 
// ============================================================================
export class MinHeap {
  constructor(compareFn = (a, b) => a.priority - b.priority) {
    this.heap = [];
    this.compare = compareFn;
    this.swaps = 0;
    this.pushes = 0;
    this.pops = 0;
    this.maxSize = 0;
  }

  get size() {
    return this.heap.length;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  push(item) {
    this.heap.push(item);
    this.pushes++;
    if (this.heap.length > this.maxSize) {
      this.maxSize = this.heap.length;
    }
    this.#bubbleUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    this.pops++;
    if (this.heap.length === 1) return this.heap.pop();

    const min = this.heap[0];
    this.heap[0] = this.heap.pop();
    this.#bubbleDown(0);
    return min;
  }

  #bubbleUp(index) {
    let i = index;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.compare(this.heap[i], this.heap[parent]) < 0) {
        this.#swap(i, parent);
        i = parent;
      } else {
        break;
      }
    }
  }

  #bubbleDown(index) {
    let i = index;
    const n = this.heap.length;

    while (true) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      let smallest = i;

      if (left < n && this.compare(this.heap[left], this.heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this.compare(this.heap[right], this.heap[smallest]) < 0) {
        smallest = right;
      }

      if (smallest !== i) {
        this.#swap(i, smallest);
        i = smallest;
      } else {
        break;
      }
    }
  }

  #swap(i, j) {
    const tmp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = tmp;
    this.swaps++;
  }
}

export default MinHeap;