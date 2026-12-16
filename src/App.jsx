import { NODES, RAW_EDGES } from './data/campusGraph';
import { MinHeap } from './dsa/MinHeap';

function runHeapVerification() {
  const pq = new MinHeap();
  // Insert nodes in arbitrary order with varying priorities
  pq.push({ id: 'N10', priority: 340 });
  pq.push({ id: 'N1', priority: 0 });
  pq.push({ id: 'N4', priority: 185 });
  pq.push({ id: 'N2', priority: 185 }); // Duplicate priority edge case
  pq.push({ id: 'N11', priority: 510 });

  const extracted = [];
  while (!pq.isEmpty()) {
    extracted.push(pq.pop());
  }

  return {
    extracted,
    operations: pq.operations,
    emptyPopResult: pq.pop() // Should safely return null
  };
}

export default function App() {
  const heapTest = runHeapVerification();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-8 font-sans">
      <h1 className="text-2xl font-bold text-white">
        TerrainRoute — Day 2: Binary Min-Heap Verification
      </h1>
      <p className="text-slate-400 mt-1">
        Graph loaded ({NODES.length} nodes, {RAW_EDGES.length} edges) + Custom MinHeap verified.
      </p>

      <div className="mt-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 max-w-xl space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono uppercase text-emerald-400">
            Extract-Min Order Check
          </span>
          <span className="text-xs font-mono text-slate-400">
            Heap Rebalance Ops: {heapTest.operations}
          </span>
        </div>

        <div className="space-y-1.5">
          {heapTest.extracted.map((item, i) => (
            <div
              key={`${item.id}-${i}`}
              className="flex justify-between bg-slate-950 border border-slate-800 px-3 py-2 rounded-lg text-sm font-mono"
            >
              <span className="text-indigo-300">
                #{i + 1} Popped: {item.id}
              </span>
              <span className="text-slate-300">priority = {item.priority}</span>
            </div>
          ))}
        </div>

        <div className="text-xs text-slate-400 pt-1">
          Empty-heap <code>pop()</code> safety check:{' '}
          <span className="font-mono text-emerald-400">{String(heapTest.emptyPopResult)}</span>
        </div>
      </div>
    </div>
  );
}