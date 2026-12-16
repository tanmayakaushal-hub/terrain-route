// ============================================================================
// Day 2: Custom Binary Min-Heap (Priority Queue) with Operation Telemetry
// ============================================================================

export class MinHeap {
  constructor() {
    this.heap = [];
    // Tracks internal tree-rebalancing comparisons/swaps for live benchmarking
    this.operations = 0;
  }

  size() {
    return this.heap.length;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  peek() {
    return this.heap.length > 0 ? this.heap[0] : null;
  }

  /**
   * Inserts { id, priority } into the heap in O(log V) time.
   * Appends at the bottom-right of the complete binary tree, then bubbles up.
   */
  push(item) {
    this.heap.push(item);
    this.bubbleUp(this.heap.length - 1);
  }

  /**
   * Extracts and returns the element with the smallest priority in O(log V) time.
   * Moves the last leaf to the root, then sinks down to restore heap invariant.
   */
  pop() {
    if (this.heap.length === 0) return null;
    if (this.heap.length === 1) {
      this.operations++;
      return this.heap.pop();
    }

    const min = this.heap[0];
    this.heap[0] = this.heap.pop();
    this.sinkDown(0);
    return min;
  }

  /**
   * Restores the Min-Heap invariant upward from index `idx`:
   * parent.priority <= child.priority
   */
  bubbleUp(idx) {
    while (idx > 0) {
      this.operations++;
      const parentIdx = Math.floor((idx - 1) / 2);

      if (this.heap[idx].priority >= this.heap[parentIdx].priority) {
        break;
      }

      [this.heap[idx], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[idx]];
      idx = parentIdx;
    }
  }

  /**
   * Restores the Min-Heap invariant downward from index `idx`:
   * swaps with the smaller of the two children until both children are >= current.
   */
  sinkDown(idx) {
    const length = this.heap.length;

    while (true) {
      this.operations++;
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;

      if (left < length && this.heap[left].priority < this.heap[smallest].priority) {
        smallest = left;
      }
      if (right < length && this.heap[right].priority < this.heap[smallest].priority) {
        smallest = right;
      }

      if (smallest === idx) {
        break;
      }

      [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
      idx = smallest;
    }
  }
}