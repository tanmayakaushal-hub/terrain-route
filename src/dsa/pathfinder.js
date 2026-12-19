// ============================================================================
// Multi-Constraint Pathfinding Engine (Dijkstra, A*, & Detour Solver)
// Runs on the real OpenStreetMap NIT Hamirpur road network using MinHeap.
// ============================================================================
import { MinHeap } from './MinHeap';
import { haversineDistance } from '../data/campusGraph';

export function computeEdgeCost(edge, mode) {
  switch (mode) {
    case 'distance':
      return edge.distance;
    case 'effort':
      return Math.round(edge.distance + edge.climb * 4.5);
    case 'crowd':
      return Math.round(edge.distance * (1 + (edge.crowd - 1) * 0.18));
    case 'balanced':
    default:
      return Math.round(edge.distance + edge.climb * 2.2 + edge.crowd * 12);
  }
}

export function computeHeuristic(nodeA, nodeB, mode) {
  const meters = haversineDistance(nodeA, nodeB);
  const scale = mode === 'crowd' ? 0.95 : 1.0;
  return Math.round(meters * scale);
}

export function runShortestPath({
  nodes,
  edges,
  blockedEdgeIds,
  startId,
  endId,
  algorithm = 'astar',
  constraintMode = 'balanced'
}) {
  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const edgeMap = Object.fromEntries(edges.map((e) => [e.id, e]));
  const adj = Object.fromEntries(nodes.map((n) => [n.id, []]));

  edges.forEach((edge) => {
    if (blockedEdgeIds.has(edge.id)) return;
    const cost = computeEdgeCost(edge, constraintMode);
    adj[edge.from].push({ to: edge.to, edge, cost });
    adj[edge.to].push({ to: edge.from, edge, cost });
  });

  const gScore = {};
  const fScore = {};
  const cameFrom = {};
  const cameFromEdge = {};
  const visited = new Set();
  const frontierSet = new Set([startId]);

  nodes.forEach((n) => {
    gScore[n.id] = Infinity;
    fScore[n.id] = Infinity;
  });

  gScore[startId] = 0;
  fScore[startId] =
    algorithm === 'astar'
      ? computeHeuristic(nodeMap[startId], nodeMap[endId], constraintMode)
      : 0;

  const pq = new MinHeap();
  pq.push({ id: startId, priority: fScore[startId] });

  const steps = [];
  let maxFrontierSize = 1;
  let relaxations = 0;

  while (!pq.isEmpty()) {
    maxFrontierSize = Math.max(maxFrontierSize, pq.size());
    const current = pq.pop();
    const u = current.id;

    if (visited.has(u)) continue;
    visited.add(u);
    frontierSet.delete(u);

    const relaxedEdgesThisStep = [];

    if (u === endId) {
      steps.push({
        currentNode: u,
        visited: new Set(visited),
        frontier: new Set(frontierSet),
        relaxedEdges: [],
        gScore: { ...gScore },
        note: `Target ${nodeMap[endId].name} settled with optimal cost ${gScore[endId]}.`
      });
      break;
    }

    for (const neighbor of adj[u]) {
      const { to: v, edge, cost } = neighbor;
      if (visited.has(v)) continue;

      relaxations++;
      const tentativeG = gScore[u] + cost;
      if (tentativeG < gScore[v]) {
        gScore[v] = tentativeG;
        cameFrom[v] = u;
        cameFromEdge[v] = edge.id;
        const h =
          algorithm === 'astar'
            ? computeHeuristic(nodeMap[v], nodeMap[endId], constraintMode)
            : 0;
        fScore[v] = tentativeG + h;
        pq.push({ id: v, priority: fScore[v] });
        frontierSet.add(v);
        relaxedEdgesThisStep.push(edge.id);
      }
    }

    steps.push({
      currentNode: u,
      visited: new Set(visited),
      frontier: new Set(frontierSet),
      relaxedEdges: relaxedEdgesThisStep,
      gScore: { ...gScore },
      note: `Settled ${nodeMap[u].name} (g=${gScore[u]}). Relaxed ${relaxedEdgesThisStep.length} edge(s).`
    });
  }

  const pathNodes = [];
  const pathEdges = [];
  let totalDistance = 0;
  let totalClimb = 0;
  let totalCrowd = 0;

  if (gScore[endId] !== Infinity) {
    let curr = endId;
    while (curr) {
      pathNodes.unshift(curr);
      const eId = cameFromEdge[curr];
      if (eId) {
        pathEdges.unshift(eId);
        const edgeObj = edgeMap[eId];
        if (edgeObj) {
          totalDistance += edgeObj.distance;
          totalClimb += edgeObj.climb;
          totalCrowd += edgeObj.crowd;
        }
      }
      curr = cameFrom[curr];
    }
  }

  return {
    found: gScore[endId] !== Infinity,
    pathNodes,
    pathEdges,
    totalCost: gScore[endId],
    totalDistance,
    totalClimb,
    avgCrowd: pathEdges.length ? (totalCrowd / pathEdges.length).toFixed(1) : '0.0',
    steps,
    metrics: {
      nodesPopped: visited.size,
      edgeRelaxations: relaxations,
      heapSwaps: pq.operations,
      peakHeapSize: maxFrontierSize
    }
  };
}

export function findAlternativeRoute(params, primaryResult) {
  if (!primaryResult.found || primaryResult.pathEdges.length === 0) return null;
  let bestAlt = null;

  for (const edgeIdToSkip of primaryResult.pathEdges) {
    // Only test blocking real road segments (skip short building entrance connectors)
    if (edgeIdToSkip.startsWith('A')) continue;
    const tempBlocked = new Set(params.blockedEdgeIds);
    tempBlocked.add(edgeIdToSkip);
    const candidate = runShortestPath({ ...params, blockedEdgeIds: tempBlocked });
    if (candidate.found) {
      if (!bestAlt || candidate.totalCost < bestAlt.totalCost) {
        bestAlt = { ...candidate, bypassedEdgeId: edgeIdToSkip };
      }
    }
  }
  return bestAlt;
}