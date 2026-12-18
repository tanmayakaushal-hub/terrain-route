import { useState, useMemo } from 'react';
import { Route, RotateCcw } from 'lucide-react';
import { NODES, RAW_EDGES } from './data/campusGraph';
import { runShortestPath, findAlternativeRoute } from './dsa/pathfinder';
import GraphCanvas from './components/GraphCanvas';

export default function App() {
  const [startId, setStartId] = useState('N1');
  const [endId, setEndId] = useState('N11');
  const [algorithm, setAlgorithm] = useState('astar');
  const [constraintMode, setConstraintMode] = useState('balanced');
  const [blockedEdgeIds, setBlockedEdgeIds] = useState(() => new Set());

  const handleToggleEdge = (edgeId) => {
    setBlockedEdgeIds((prev) => {
      const next = new Set(prev);
      if (next.has(edgeId)) next.delete(edgeId);
      else next.add(edgeId);
      return next;
    });
  };

  const primaryResult = useMemo(
    () =>
      runShortestPath({
        nodes: NODES,
        edges: RAW_EDGES,
        blockedEdgeIds,
        startId,
        endId,
        algorithm,
        constraintMode
      }),
    [blockedEdgeIds, startId, endId, algorithm, constraintMode]
  );

  const altResult = useMemo(
    () =>
      findAlternativeRoute(
        {
          nodes: NODES,
          edges: RAW_EDGES,
          blockedEdgeIds,
          startId,
          endId,
          algorithm,
          constraintMode
        },
        primaryResult
      ),
    [blockedEdgeIds, startId, endId, algorithm, constraintMode, primaryResult]
  );

  const lastStep =
    primaryResult.steps.length > 0
      ? primaryResult.steps[primaryResult.steps.length - 1]
      : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Route className="w-6 h-6 text-emerald-400" />
              TerrainRoute — NIT Hamirpur
            </h1>
            <p className="text-sm text-slate-400">
              Click any pathway on the map to simulate a road closure and trigger instant detour rerouting.
            </p>
          </div>
          <button
            onClick={() => setBlockedEdgeIds(new Set())}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Blocks ({blockedEdgeIds.size})
          </button>
        </header>

        {/* Controls Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <label className="text-xs text-slate-400 space-y-1">
            <span>Origin</span>
            <select
              value={startId}
              onChange={(e) => setStartId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-sm text-white"
            >
              {NODES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.id}: {n.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-slate-400 space-y-1">
            <span>Destination</span>
            <select
              value={endId}
              onChange={(e) => setEndId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-sm text-white"
            >
              {NODES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.id}: {n.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-slate-400 space-y-1">
            <span>Algorithm</span>
            <select
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-sm text-white"
            >
              <option value="astar">A* Heuristic Search</option>
              <option value="dijkstra">Dijkstra&apos;s Algorithm</option>
            </select>
          </label>

          <label className="text-xs text-slate-400 space-y-1">
            <span>Optimization Mode</span>
            <select
              value={constraintMode}
              onChange={(e) => setConstraintMode(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-sm text-white"
            >
              <option value="balanced">Balanced (All 3)</option>
              <option value="distance">Shortest Distance</option>
              <option value="effort">Least Climb Effort</option>
              <option value="crowd">Lowest Crowd</option>
            </select>
          </label>
        </div>

        {/* Interactive SVG Graph Map */}
        <GraphCanvas
          nodes={NODES}
          edges={RAW_EDGES}
          blockedEdgeIds={blockedEdgeIds}
          onToggleEdge={handleToggleEdge}
          startId={startId}
          endId={endId}
          primaryPath={primaryResult}
          altPath={altResult}
          activeStep={lastStep}
          constraintMode={constraintMode}
        />

        {/* Quick Route Summary */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap justify-between gap-3 text-sm">
          {primaryResult.found ? (
            <>
              <div className="font-mono text-emerald-400">
                Path: {primaryResult.pathNodes.join(' → ')}
              </div>
              <div className="text-slate-300 font-mono text-xs flex items-center gap-4">
                <span>Cost: {primaryResult.totalCost}</span>
                <span>Dist: {primaryResult.totalDistance}m</span>
                <span>Climb: +{primaryResult.totalClimb}m</span>
                <span>Avg Crowd: {primaryResult.avgCrowd}/10</span>
              </div>
            </>
          ) : (
            <div className="text-red-400 font-medium">
              No valid path exists—too many pathways are blocked! Click a red edge to reopen it.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}