// ============================================================================
// Multi-Objective Geospatial Pathfinding Engine (A* + Dijkstra + Detours)
// Precomputed adjacency graph + telemetry + lightweight step deltas
// ============================================================================
import { MinHeap } from './MinHeap';
import { haversineDistance } from '../data/campusGraph';

/**
 * Computes scalar edge cost under the active optimization mode.
 * Every mode guarantees cost >= edge.distance so straight-line Haversine
 * distance remains strictly admissible for A*.
 */
export function computeEdgeCost(edge, constraintMode = 'balanced') {
  const dist = edge.distance || 0;
  const climb = edge.climb || 0;
  const crowd = edge.crowd ?? 3;
  const stairsPenalty = edge.highway === 'steps' ? 40 : 0;

  switch (constraintMode) {
    case 'distance':
      return Math.round(dist);
    case 'effort':
      return Math.round(dist + climb * 14 + stairsPenalty);
    case 'crowd':
      return Math.round(dist * (1 + crowd * 0.14));
    case 'balanced':
    default:
      return Math.round(dist + climb * 7 + stairsPenalty * 0.5 + dist * crowd * 0.05);
  }
}

/**
 * Precomputes lookup map and undirected adjacency list once per campus graph.
 */
export function prepareGraph(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map();

  for (const n of nodes) {
    adj.set(n.id, []);
  }

  for (const edge of edges) {
    if (adj.has(edge.from) && adj.has(edge.to)) {
      adj.get(edge.from).push({ to: edge.to, edge });
      adj.get(edge.to).push({ to: edge.from, edge });
    }
  }

  return { nodeMap, adj };
}

/**
 * Reconstructs { visited, frontier, currentNode, meta } for any step index.
 */
export function buildStepSnapshot(steps, stepIndex) {
  if (!steps || steps.length === 0 || stepIndex < 0) return null;

  const clamped = Math.min(stepIndex, steps.length - 1);
  const visited = new Set();
  const frontier = new Set();

  for (let i = 0; i <= clamped; i++) {
    const s = steps[i];
    visited.add(s.currentNode);
    frontier.delete(s.currentNode);

    for (const neighborId of s.addedToFrontier) {
      if (!visited.has(neighborId)) {
        frontier.add(neighborId);
      }
    }
  }

  const active = steps[clamped];
  return {
    visited,
    frontier,
    currentNode: active.currentNode,
    meta: active,
    index: clamped,
    total: steps.length
  };
}

export function runShortestPath({
  nodes,
  edges,
  graph,
  blockedEdgeIds = new Set(),
  startId,
  endId,
  algorithm = 'astar',
  constraintMode = 'balanced',
  recordSteps = true,
  penalizedEdgeIds = null,
  penaltyFactor = 3.2
}) {
  const { nodeMap, adj } = graph || prepareGraph(nodes, edges);

  const emptyMetrics = {
    nodesPopped: 0,
    edgesRelaxed: 0,
    heapSwaps: 0,
    heapPushes: 0,
    heapPops: 0,
    maxFrontierSize: 0,
    runtimeMs: 0
  };

  if (!startId || !endId || !nodeMap.has(startId) || !nodeMap.has(endId)) {
    return {
      found: false,
      algorithm,
      constraintMode,
      pathNodes: [],
      pathEdges: [],
      totalDistance: 0,
      totalClimb: 0,
      totalCost: 0,
      steps: [],
      metrics: emptyMetrics
    };
  }

  const t0 = performance.now();
  const endNode = nodeMap.get(endId);

  const heuristic = (nodeId) => {
    if (algorithm !== 'astar') return 0;
    const node = nodeMap.get(nodeId);
    // Subtract 1m tolerance so integer rounding never breaks admissibility
    return Math.max(0, haversineDistance(node, endNode) - 1);
  };

  const pq = new MinHeap((a, b) => a.f - b.f || a.g - b.g);
  const dist = new Map([[startId, 0]]);
  const prev = new Map();
  const settled = new Set();
  const steps = [];

  let nodesPopped = 0;
  let edgesRelaxed = 0;

  const h0 = heuristic(startId);
  pq.push({ id: startId, g: 0, h: h0, f: h0 });

  while (!pq.isEmpty()) {
    const current = pq.pop();
    const { id: u, g: gU, h: hU, f: fU } = current;

    if (settled.has(u)) continue;
    settled.add(u);
    nodesPopped++;

    if (u === endId) {
      if (recordSteps) {
        steps.push({
          step: steps.length,
          currentNode: u,
          gScore: Math.round(gU),
          hScore: Math.round(hU),
          fScore: Math.round(fU),
          addedToFrontier: [],
          relaxedCount: 0,
          reachedGoal: true
        });
      }
      break;
    }

    const addedToFrontier = [];
    let relaxedCount = 0;

    for (const { to: v, edge } of adj.get(u) || []) {
      if (blockedEdgeIds.has(edge.id) || settled.has(v)) continue;

      let weight = computeEdgeCost(edge, constraintMode);
      if (
        penalizedEdgeIds &&
        edge.highway !== 'access' &&
        penalizedEdgeIds.has(edge.id)
      ) {
        weight = Math.round(weight * penaltyFactor);
      }

      const tentativeG = gU + weight;
      if (tentativeG < (dist.get(v) ?? Infinity)) {
        dist.set(v, tentativeG);
        prev.set(v, { from: u, edge });
        const hV = heuristic(v);
        pq.push({ id: v, g: tentativeG, h: hV, f: tentativeG + hV });
        edgesRelaxed++;
        relaxedCount++;
        if (recordSteps) {
          addedToFrontier.push(v);
        }
      }
    }

    if (recordSteps) {
      steps.push({
        step: steps.length,
        currentNode: u,
        gScore: Math.round(gU),
        hScore: Math.round(hU),
        fScore: Math.round(fU),
        addedToFrontier,
        relaxedCount,
        reachedGoal: false
      });
    }
  }

  const runtimeMs = Number((performance.now() - t0).toFixed(2));
  const found = settled.has(endId);

  const pathNodes = [];
  const pathEdges = [];
  let totalDistance = 0;
  let totalClimb = 0;
  let totalCost = 0;

  if (found) {
    let curr = endId;
    while (curr !== undefined) {
      pathNodes.push(curr);
      const link = prev.get(curr);
      if (!link) break;
      pathEdges.push(link.edge.id);
      totalDistance += link.edge.distance || 0;
      totalClimb += link.edge.climb || 0;
      totalCost += computeEdgeCost(link.edge, constraintMode);
      curr = link.from;
    }
    pathNodes.reverse();
    pathEdges.reverse();
  }

  return {
    found,
    algorithm,
    constraintMode,
    pathNodes,
    pathEdges,
    totalDistance: Math.round(totalDistance),
    totalClimb: Math.round(totalClimb),
    totalCost: Math.round(totalCost),
    steps,
    metrics: {
      nodesPopped,
      edgesRelaxed,
      heapSwaps: pq.swaps,
      heapPushes: pq.pushes,
      heapPops: pq.pops,
      maxFrontierSize: pq.maxSize,
      runtimeMs
    }
  };
}

/**
 * Computes a realistic 2nd-best backup corridor by soft-penalizing the
 * primary route's non-access segments and re-running pathfinding.
 */
export function findAlternativeRoute(params, primaryResult) {
  if (!primaryResult?.found || primaryResult.pathEdges.length === 0) {
    return null;
  }

  const penalizedEdgeIds = new Set(primaryResult.pathEdges);
  const alt = runShortestPath({
    ...params,
    recordSteps: false,
    penalizedEdgeIds,
    penaltyFactor: 3.2
  });

  if (!alt.found) return null;

  const isIdentical =
    alt.pathEdges.length === primaryResult.pathEdges.length &&
    alt.pathEdges.every((id, idx) => id === primaryResult.pathEdges[idx]);

  return isIdentical ? null : alt;
}

/**
 * Estimates slope-adjusted walking time using Tobler's Hiking Function:
 * W(s) = 6 * exp(-3.5 * |s + 0.05|) km/h, where s = deltaHeight / distance.
 */
export function estimateWalkingTime(pathEdges, edgeMap, nodeMap, startId) {
  if (!pathEdges?.length || !startId) {
    return { seconds: 0, minutes: 0, label: '0 min' };
  }

  let currentId = startId;
  let totalSeconds = 0;

  for (const edgeId of pathEdges) {
    const edge = edgeMap[edgeId];
    if (!edge || !edge.distance) continue;

    const u = edge.from ?? edge.u;
    const v = edge.to ?? edge.v;
    const nextId = currentId === u ? v : currentId === v ? u : v;

    const startElev = nodeMap[currentId]?.elevation;
    const endElev = nodeMap[nextId]?.elevation;

    const deltaH =
      typeof startElev === 'number' && typeof endElev === 'number'
        ? endElev - startElev
        : edge.climb || 0;

    const slope = deltaH / Math.max(edge.distance, 1);
    let speedKmh = 6 * Math.exp(-3.5 * Math.abs(slope + 0.05));

    if (edge.highway === 'steps') {
      speedKmh *= 0.85;
    }

    const speedMs = Math.max(speedKmh / 3.6, 0.35);
    totalSeconds += edge.distance / speedMs;
    currentId = nextId;
  }

  const roundedSeconds = Math.round(totalSeconds);
  const minutes = Math.max(1, Math.round(roundedSeconds / 60));
  const label = roundedSeconds < 60 ? '< 1 min' : `~${minutes} min`;

  return { seconds: roundedSeconds, minutes, label };
}