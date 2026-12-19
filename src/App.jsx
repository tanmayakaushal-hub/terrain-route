import { useState, useMemo, useCallback } from 'react';
import { Route, RotateCcw } from 'lucide-react';
import { NODES, LANDMARKS, RAW_EDGES } from './data/campusGraph';
import { runShortestPath, findAlternativeRoute } from './dsa/pathfinder';
import GraphCanvas from './components/GraphCanvas';

export default function App() {
  const [startId, setStartId] = useState('G1');
  const [endId, setEndId] = useState('KBH');
  const [algorithm, setAlgorithm] = useState('astar');
  const [constraintMode, setConstraintMode] = useState('balanced');
  const [blockedEdgeIds, setBlockedEdgeIds] = useState(() => new Set());

  const handleToggleEdge = useCallback((edgeId) => {
    setBlockedEdgeIds((prev) => {
      const next = new Set(prev);
      if (next.has(edgeId)) next.delete(edgeId);
      else next.add(edgeId);
      return next;
    });
  }, []);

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

  const nodeMap = useMemo(() => Object.fromEntries(NODES.map((n) => [n.id, n])), []);
  const startName = nodeMap[startId]?.name || startId;
  const endName = nodeMap[endId]?.name || endId;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-3 py-3 md:px-5 md:py-4 font-sans">
      <div className="max-w-[1600px] mx-auto space-y-3">
        {/* Compact Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <Route className="w-5 h-5 text-emerald-400" />
              TerrainRoute — NIT Hamirpur
            </h1>
            <span className="hidden lg:inline text-xs text-slate-400">
              Real OpenStreetMap road network ({NODES.length} vertices, {RAW_EDGES.length} road segments)
            </span>
          </div>

          <button
            onClick={() => setBlockedEdgeIds(new Set())}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Blocks ({blockedEdgeIds.size})
          </button>
        </header>

        {/* Controls Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 bg-slate-900 border border-slate-800 rounded-xl p-3">
          <label className="text-xs text-slate-400 space-y-1">
            <span>Origin</span>
            <select
              value={startId}
              onChange={(e) => setStartId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm text-white"
            >
              {LANDMARKS.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-slate-400 space-y-1">
            <span>Destination</span>
            <select
              value={endId}
              onChange={(e) => setEndId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm text-white"
            >
              {LANDMARKS.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-slate-400 space-y-1">
            <span>Algorithm</span>
            <select
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm text-white"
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
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm text-white"
            >
              <option value="balanced">Balanced (All 3)</option>
              <option value="distance">Shortest Distance</option>
              <option value="effort">Least Climb Effort</option>
              <option value="crowd">Lowest Crowd</option>
            </select>
          </label>
        </div>

        {/* Real Interactive Leaflet Map */}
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

        {/* Route & Telemetry Summary Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap justify-between gap-3 text-sm">
          {primaryResult.found ? (
            <>
              <div className="font-mono text-emerald-400">
                {startName} &rarr; {endName} ({primaryResult.pathEdges.length} segments)
              </div>
              <div className="text-slate-300 font-mono text-xs flex flex-wrap items-center gap-4">
                <span>Dist: {primaryResult.totalDistance}m</span>
                <span>Climb: +{primaryResult.totalClimb}m</span>
                <span>Cost: {primaryResult.totalCost}</span>
                <span>Junctions Popped: {primaryResult.metrics.nodesPopped}</span>
                <span>Heap Ops: {primaryResult.metrics.heapSwaps}</span>
              </div>
            </>
          ) : (
            <div className="text-red-400 font-medium">
              No valid path exists—click a red blocked road on the map to reopen it.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}