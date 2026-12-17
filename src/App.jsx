import { NODES, RAW_EDGES } from './data/campusGraph';
import { runShortestPath, findAlternativeRoute } from './dsa/pathFinder';

export default function App() {
  const blocked = new Set(['E13']);
  const params = {
    nodes: NODES,
    edges: RAW_EDGES,
    blockedEdgeIds: blocked,
    startId: 'N1',
    endId: 'N11',
    constraintMode: 'balanced'
  };

  const astar = runShortestPath({ ...params, algorithm: 'astar' });
  const dijkstra = runShortestPath({ ...params, algorithm: 'dijkstra' });
  const detour = findAlternativeRoute({ ...params, algorithm: 'astar' }, astar);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-8 font-sans">
      <h1 className="text-2xl font-bold text-white">
        TerrainRoute — Day 3: Pathfinder Engine Verification
      </h1>
      <p className="text-slate-400 mt-1">
        Comparing A* vs. Dijkstra from N1 (Main Gate) &rarr; N11 (Udaygiri BH) with E13 blocked.
      </p>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
        {[
          { label: 'A* Heuristic Search', data: astar, color: 'text-indigo-400' },
          { label: "Dijkstra's Algorithm", data: dijkstra, color: 'text-amber-400' }
        ].map(({ label, data, color }) => (
          <div key={label} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
            <div className={`text-sm font-bold ${color}`}>{label}</div>
            <div className="text-xs font-mono text-slate-300">
              Path: {data.pathNodes.join(' → ')}
            </div>
            <div className="text-xs font-mono text-emerald-400">
              Optimal Cost: {data.totalCost} | Distance: {data.totalDistance}m | Climb: +{data.totalClimb}m
            </div>
            <div className="text-xs font-mono text-slate-400 pt-2 border-t border-slate-800">
              Nodes Settled: {data.metrics.nodesPopped} | Relaxations: {data.metrics.edgeRelaxations} | Heap Ops: {data.metrics.heapSwaps}
            </div>
          </div>
        ))}
      </div>

      {detour && (
        <div className="mt-4 max-w-4xl bg-slate-900 border border-cyan-500/30 rounded-2xl p-4 text-xs font-mono text-cyan-300">
          2nd-Best Detour (bypassing {detour.bypassedEdgeId}): {detour.pathNodes.join(' → ')} | Cost: {detour.totalCost}
        </div>
      )}
    </div>
  );
}