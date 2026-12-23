import { useState, useMemo, useCallback } from 'react';
import { Route, RotateCcw, Clock } from 'lucide-react';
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
  buildStepSnapshot,
  estimateWalkingTime
} from './dsa/pathfinder';
import GraphCanvas from './components/GraphCanvas';
import MetricsComparison from './components/MetricsComparison';

const DEFAULT_START_ID =
  CAMPUS_LANDMARKS.find((n) => n.id === 'HMD' || /himadri/i.test(n.name))?.id ||
  CAMPUS_LANDMARKS[0]?.id ||
  '';

const DEFAULT_END_ID =
  DEPARTMENTS.find((n) => n.id === 'CSE' || /computer science/i.test(n.name))?.id ||
  DEPARTMENTS[0]?.id ||
  '';

export default function App() {
  const [startId, setStartId] = useState(DEFAULT_START_ID);
  const [endId, setEndId] = useState(DEFAULT_END_ID);
  const [algorithm, setAlgorithm] = useState('astar');
  const [constraintMode, setConstraintMode] = useState('balanced');
  const [blockedEdgeIds, setBlockedEdgeIds] = useState(() => new Set());

  const campusGraph = useMemo(() => prepareGraph(NODES, RAW_EDGES), []);

  const nodeMap = useMemo(
    () => Object.fromEntries(NODES.map((n) => [n.id, n])),
    []
  );

  const edgeMap = useMemo(
    () => Object.fromEntries(RAW_EDGES.map((e) => [e.id, e])),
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

  const primaryWalkTime = useMemo(() => {
    if (!primaryResult?.found) return null;
    return estimateWalkingTime(primaryResult.pathEdges, edgeMap, nodeMap, startId);
  }, [primaryResult, edgeMap, nodeMap, startId]);

  const altWalkTime = useMemo(() => {
    if (!altResult?.found) return null;
    return estimateWalkingTime(altResult.pathEdges, edgeMap, nodeMap, startId);
  }, [altResult, edgeMap, nodeMap, startId]);

  const lastStep = useMemo(() => {
    const count = primaryResult?.steps?.length || 0;
    return count > 0 ? buildStepSnapshot(primaryResult.steps, count - 1) : null;
  }, [primaryResult]);

  const startName = nodeMap[startId]?.name || startId;
  const endName = nodeMap[endId]?.name || endId;

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2C241E] px-3 py-4 md:px-6 md:py-5 font-sans">
      <div className="max-w-[1600px] mx-auto space-y-3.5">
        {/* Compact Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-[#2C241E] tracking-tight flex items-center gap-2">
              <Route className="w-5 h-5 text-[#2F6F4E]" />
              TerrainRoute — NIT Hamirpur
            </h1>
            <span className="hidden lg:inline text-xs text-[#7A6C5E]">
              Real OpenStreetMap road network ({NODES.length} vertices, {RAW_EDGES.length} road segments)
            </span>
          </div>

          <button
            onClick={() => setBlockedEdgeIds(new Set())}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FFFDF9] border border-[#DDD0BE] text-xs font-medium text-[#4A3F35] hover:bg-[#F4EDE2] shadow-xs cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#8A7562]" /> Reset Blocks ({blockedEdgeIds.size})
          </button>
        </header>

        {/* Controls Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-[#FFFDF9] border border-[#E6DCCE] rounded-2xl p-3.5 shadow-xs">
          <label className="text-xs font-medium text-[#6E6155] space-y-1.5">
            <span>Origin</span>
            <select
              value={startId}
              onChange={(e) => setStartId(e.target.value)}
              className="w-full bg-[#FAF6F0] border border-[#DDD0BE] rounded-xl px-3 py-2 text-sm text-[#2C241E] focus:outline-none focus:border-[#2F6F4E] transition"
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

          <label className="text-xs font-medium text-[#6E6155] space-y-1.5">
            <span>Destination</span>
            <select
              value={endId}
              onChange={(e) => setEndId(e.target.value)}
              className="w-full bg-[#FAF6F0] border border-[#DDD0BE] rounded-xl px-3 py-2 text-sm text-[#2C241E] focus:outline-none focus:border-[#2F6F4E] transition"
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

          <label className="text-xs font-medium text-[#6E6155] space-y-1.5">
            <span>Algorithm</span>
            <select
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value)}
              className="w-full bg-[#FAF6F0] border border-[#DDD0BE] rounded-xl px-3 py-2 text-sm text-[#2C241E] focus:outline-none focus:border-[#2F6F4E] transition"
            >
              <option value="astar">A* Heuristic Search</option>
              <option value="dijkstra">Dijkstra&apos;s Algorithm</option>
            </select>
          </label>

          <label className="text-xs font-medium text-[#6E6155] space-y-1.5">
            <span>Optimization Mode</span>
            <select
              value={constraintMode}
              onChange={(e) => setConstraintMode(e.target.value)}
              className="w-full bg-[#FAF6F0] border border-[#DDD0BE] rounded-xl px-3 py-2 text-sm text-[#2C241E] focus:outline-none focus:border-[#2F6F4E] transition"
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
        <div className="bg-[#FFFDF9] border border-[#E6DCCE] rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm shadow-xs">
          {!startId || !endId ? (
            <div className="text-[#6E6155]">
              Select an <span className="text-[#2C241E] font-medium">Origin</span> and{' '}
              <span className="text-[#2C241E] font-medium">Destination</span> to compute and benchmark the optimal campus route.
            </div>
          ) : startId === endId ? (
            <div className="text-[#B45309] font-medium">
              Origin and Destination are identical—choose two different locations.
            </div>
          ) : primaryResult?.found ? (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[#2F6F4E] font-semibold">
                  {startName} &rarr; {endName} ({primaryResult.pathEdges.length} segments)
                </span>
                {primaryWalkTime && (
                  <span
                    title="Slope-adjusted walking ETA (Tobler's Hiking Function)"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2F6F4E] bg-[#2F6F4E]/10 border border-[#2F6F4E]/25 rounded-full px-2.5 py-0.5"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {primaryWalkTime.label} walk
                  </span>
                )}
              </div>

              <div className="text-[#5C5046] font-mono text-xs flex flex-wrap items-center gap-4">
                <span>Dist: {primaryResult.totalDistance}m</span>
                <span>Climb: +{primaryResult.totalClimb}m</span>
                <span>Cost: {primaryResult.totalCost}</span>
                {altResult && (
                  <span className="text-[#0E7490] font-medium">
                    Detour: {altResult.totalDistance}m
                    {altWalkTime ? ` (${altWalkTime.label})` : ''} • Cost {altResult.totalCost}
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="text-[#B91C1C] font-medium">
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