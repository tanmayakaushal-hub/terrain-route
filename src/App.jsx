import { useState, useMemo, useCallback } from 'react';
import { Route, RotateCcw } from 'lucide-react';
import {
  NODES,
  CAMPUS_LANDMARKS,
  DEPARTMENTS,
  RAW_EDGES
} from './data/campusGraph';
import {
  prepareGraph,
  runShortestPath,
  findAlternativeRoute,
  buildStepSnapshot
} from './dsa/pathfinder';
import GraphCanvas from './components/GraphCanvas';
import MetricsComparison from './components/MetricsComparison';

export default function App() {
  const [startId, setStartId] = useState('');
  const [endId, setEndId] = useState('');
  const [algorithm, setAlgorithm] = useState('astar');
  const [constraintMode, setConstraintMode] = useState('balanced');
  const [blockedEdgeIds, setBlockedEdgeIds] = useState(() => new Set());

  const campusGraph = useMemo(() => prepareGraph(NODES, RAW_EDGES), []);

  const nodeMap = useMemo(
    () => Object.fromEntries(NODES.map((n) => [n.id, n])),
    []
  );

  const handleToggleEdge = useCallback((edgeId) => {
    setBlockedEdgeIds((prev) => {
      const next = new Set(prev);
      if (next.has(edgeId)) next.delete(edgeId);
      else next.add(edgeId);
      return next;
    });
  }, []);

  const hasValidPair = Boolean(startId && endId && startId !== endId);

  const astarResult = useMemo(() => {
    if (!hasValidPair) return null;
    return runShortestPath({
      graph: campusGraph,
      blockedEdgeIds,
      startId,
      endId,
      algorithm: 'astar',
      constraintMode,
      recordSteps: algorithm === 'astar'
    });
  }, [hasValidPair, campusGraph, blockedEdgeIds, startId, endId, algorithm, constraintMode]);

  const dijkstraResult = useMemo(() => {
    if (!hasValidPair) return null;
    return runShortestPath({
      graph: campusGraph,
      blockedEdgeIds,
      startId,
      endId,
      algorithm: 'dijkstra',
      constraintMode,
      recordSteps: algorithm === 'dijkstra'
    });
  }, [hasValidPair, campusGraph, blockedEdgeIds, startId, endId, algorithm, constraintMode]);

  const primaryResult = algorithm === 'astar' ? astarResult : dijkstraResult;

  const altResult = useMemo(() => {
    if (!hasValidPair || !primaryResult?.found) return null;
    return findAlternativeRoute(
      {
        graph: campusGraph,
        blockedEdgeIds,
        startId,
        endId,
        algorithm,
        constraintMode
      },
      primaryResult
    );
  }, [hasValidPair, campusGraph, blockedEdgeIds, startId, endId, algorithm, constraintMode, primaryResult]);

  const lastStep = useMemo(() => {
    const count = primaryResult?.steps?.length || 0;
    return count > 0 ? buildStepSnapshot(primaryResult.steps, count - 1) : null;
  }, [primaryResult]);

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
              <option value="">Select Origin...</option>
              <optgroup label="Academic Departments">
                {DEPARTMENTS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Hostels & Campus Landmarks">
                {CAMPUS_LANDMARKS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>

          <label className="text-xs text-slate-400 space-y-1">
            <span>Destination</span>
            <select
              value={endId}
              onChange={(e) => setEndId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm text-white"
            >
              <option value="">Select Destination...</option>
              <optgroup label="Academic Departments">
                {DEPARTMENTS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Hostels & Campus Landmarks">
                {CAMPUS_LANDMARKS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </optgroup>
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

        {/* Route Summary Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap justify-between gap-3 text-sm">
          {!startId || !endId ? (
            <div className="text-slate-400">
              Select an <span className="text-slate-200 font-medium">Origin</span> and{' '}
              <span className="text-slate-200 font-medium">Destination</span> to compute and benchmark the optimal campus route.
            </div>
          ) : startId === endId ? (
            <div className="text-amber-400">
              Origin and Destination are identical—choose two different locations.
            </div>
          ) : primaryResult?.found ? (
            <>
              <div className="font-mono text-emerald-400">
                {startName} &rarr; {endName} ({primaryResult.pathEdges.length} segments)
              </div>
              <div className="text-slate-300 font-mono text-xs flex flex-wrap items-center gap-4">
                <span>Dist: {primaryResult.totalDistance}m</span>
                <span>Climb: +{primaryResult.totalClimb}m</span>
                <span>Cost: {primaryResult.totalCost}</span>
                {altResult && (
                  <span className="text-cyan-400">
                    Detour: {altResult.totalDistance}m (Cost {altResult.totalCost})
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="text-red-400 font-medium">
              No valid path exists—click a red blocked road on the map to reopen it.
            </div>
          )}
        </div>

        {/* Live A* vs. Dijkstra Benchmark Table */}
        {hasValidPair && (
          <MetricsComparison
            astarResult={astarResult}
            dijkstraResult={dijkstraResult}
            activeAlgorithm={algorithm}
          />
        )}
      </div>
    </div>
  );
}