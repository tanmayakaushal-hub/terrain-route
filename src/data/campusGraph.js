// ============================================================================
// NIT Hamirpur Real-World Road & Footpath Graph
// Merges OpenStreetMap geometry + Copernicus DEM elevations with:
//   1. 13 Academic Departments & Centres (90° perpendicular road-edge split
//      for Central Block entry via HSS; no direct road spur for MSE)
//   2. Verified ground-truth campus shortcuts missing/disconnected in OSM
// ============================================================================
import osmData from './osmCampusData.json';

const COS_CAMPUS_LAT = Math.cos((31.708 * Math.PI) / 180);

export function haversineDistance(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

function polylineDistance(coords) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  let total = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const [lat1, lng1] = coords[i];
    const [lat2, lng2] = coords[i + 1];
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    total += 2 * R * Math.asin(Math.sqrt(h));
  }
  return Math.max(5, Math.round(total));
}

/**
 * Orthogonally projects a point onto the nearest segment of an edge polyline
 * using cosine-scaled local coordinates for a true 90° perpendicular drop.
 */
function projectPointOntoEdge(point, edge) {
  let best = null;

  for (let i = 0; i < edge.coords.length - 1; i++) {
    const [lat1, lng1] = edge.coords[i];
    const [lat2, lng2] = edge.coords[i + 1];

    const dx = (lng2 - lng1) * COS_CAMPUS_LAT;
    const dy = lat2 - lat1;
    const px = (point.lng - lng1) * COS_CAMPUS_LAT;
    const py = point.lat - lat1;

    const lenSq = dx * dx + dy * dy;
    const rawT = lenSq === 0 ? 0 : (px * dx + py * dy) / lenSq;
    const t = Math.max(0, Math.min(1, rawT));

    const lat = Number((lat1 + t * (lat2 - lat1)).toFixed(6));
    const lng = Number((lng1 + t * (lng2 - lng1)).toFixed(6));
    const dist = haversineDistance(point, { lat, lng });

    if (!best || dist < best.dist) {
      best = { edge, segIndex: i, t, lat, lng, dist };
    }
  }
  return best;
}

// Reference point on the road running directly between Admin and Central Block
const ADMIN_CENTRAL_ROAD_ANCHOR = { lat: 31.70793, lng: 76.52788 };

/**
 * NIT Hamirpur Academic Departments & Centres
 */
const RAW_DEPARTMENTS = [
  { id: 'CSE', name: 'Computer Science & Engg. (CSE)', lat: 31.708488, lng: 76.526984 },
  { id: 'ECE', name: 'Electronics & Comm. Engg. (ECE)', lat: 31.708120, lng: 76.526720 },
  { id: 'EE', name: 'Electrical Engineering (EE)', lat: 31.707963, lng: 76.527266 },
  { id: 'ME', name: 'Mechanical Engineering (ME)', lat: 31.708760, lng: 76.526625 },
  { id: 'CE', name: 'Civil Engineering (CE)', lat: 31.709113, lng: 76.527297 },
  { id: 'CHE', name: 'Chemical Engineering (ChE)', lat: 31.708088, lng: 76.525859 },
  {
    id: 'MSE',
    name: 'Material Science & Engg. (Central Block)',
    lat: 31.707625,
    lng: 76.527965,
    noPath: true
  },
  { id: 'ARCH', name: 'Architecture (DoA)', lat: 31.709038, lng: 76.526266 },
  { id: 'MNC', name: 'Mathematics & Scientific Computing (MNC)', lat: 31.708388, lng: 76.527641 },
  { id: 'PHY', name: 'Physics & Photonics Science', lat: 31.707963, lng: 76.526609 },
  {
    id: 'HSS',
    name: 'Humanities & Social Sciences (Central Block)',
    lat: 31.707688,
    lng: 76.527891,
    perpendicularRoadAnchor: ADMIN_CENTRAL_ROAD_ANCHOR
  },
  { id: 'DOMS', name: 'Management Studies (DoMS)', lat: 31.708240, lng: 76.527780 },
  { id: 'CES', name: 'Centre for Energy Studies (CES)', lat: 31.709138, lng: 76.526422 },
  { id: 'OLH', name: 'OLH', lat: 31.707556, lng: 76.526528 , elevation: 900, isLandmark: true },
];

const osmNodeMap = new Map(osmData.nodes.map((n) => [n.id, n]));
const osmRoadNodes = osmData.nodes.filter((n) => !n.isLandmark);
const osmRoadEdges = osmData.edges.filter((e) => e.highway !== 'access');

const SPLIT_NODES = [];
const splitsByEdgeId = new Map();
const DEPARTMENT_NODES = [];
const DEPARTMENT_ACCESS_EDGES = [];

function findNearestOsmRoadNode(point) {
  let nearest = null;
  let bestDist = Infinity;
  for (const roadNode of osmRoadNodes) {
    const d = haversineDistance(point, roadNode);
    if (d < bestDist) {
      bestDist = d;
      nearest = roadNode;
    }
  }
  return nearest;
}

function registerPerpendicularTarget(dept) {
  const anchor = dept.perpendicularRoadAnchor;

  // Prefer road segments near Admin-Central Block that lie on the Admin side (north of dept)
  let bestProj = null;
  for (const edge of osmRoadEdges) {
    const anchorProj = projectPointOntoEdge(anchor, edge);
    if (!anchorProj || anchorProj.dist > 45) continue;

    const deptProj = projectPointOntoEdge(dept, edge);
    if (!deptProj || deptProj.lat <= dept.lat) continue;

    if (!bestProj || deptProj.dist < bestProj.dist) {
      bestProj = deptProj;
    }
  }

  // Fallback: project perpendicularly onto the single edge closest to the Admin-Central anchor
  if (!bestProj) {
    let closestEdge = null;
    let closestAnchorDist = Infinity;
    for (const edge of osmRoadEdges) {
      const p = projectPointOntoEdge(anchor, edge);
      if (p && p.dist < closestAnchorDist) {
        closestAnchorDist = p.dist;
        closestEdge = edge;
      }
    }
    if (closestEdge) {
      bestProj = projectPointOntoEdge(dept, closestEdge);
    }
  }

  if (!bestProj) return null;

  const { edge, segIndex, t, lat, lng } = bestProj;
  const startNode = osmNodeMap.get(edge.from);
  const endNode = osmNodeMap.get(edge.to);

  if (startNode && haversineDistance({ lat, lng }, startNode) < 2) {
    return startNode;
  }
  if (endNode && haversineDistance({ lat, lng }, endNode) < 2) {
    return endNode;
  }

  const existingSplits = splitsByEdgeId.get(edge.id) || [];
  const nearbySplit = existingSplits.find(
    (s) => haversineDistance({ lat, lng }, s) < 2
  );
  if (nearbySplit) {
    return nearbySplit.node;
  }

  const ratio = (segIndex + t) / Math.max(1, edge.coords.length - 1);
  const elevA = startNode?.elevation ?? 900;
  const elevB = endNode?.elevation ?? 900;
  const elevation = Math.round(elevA + (elevB - elevA) * ratio);

  const splitNode = {
    id: `SPLIT_${edge.id}_${existingSplits.length + 1}`,
    name: `Central Block Entry ${existingSplits.length + 1}`,
    lat,
    lng,
    elevation,
    zone: 'Road',
    isLandmark: false
  };

  SPLIT_NODES.push(splitNode);
  existingSplits.push({ segIndex, t, lat, lng, node: splitNode });
  splitsByEdgeId.set(edge.id, existingSplits);
  return splitNode;
}

RAW_DEPARTMENTS.forEach((dept, idx) => {
  const targetRoadNode = dept.noPath
    ? null
    : dept.perpendicularRoadAnchor
      ? registerPerpendicularTarget(dept)
      : findNearestOsmRoadNode(dept);

  const elevation =
    targetRoadNode?.elevation ??
    findNearestOsmRoadNode(dept)?.elevation ??
    900;

  DEPARTMENT_NODES.push({
    id: dept.id,
    name: dept.name,
    lat: dept.lat,
    lng: dept.lng,
    zone: 'Department',
    elevation,
    isLandmark: true,
    isDepartment: true
  });

  if (targetRoadNode) {
    const coords = [
      [dept.lat, dept.lng],
      [targetRoadNode.lat, targetRoadNode.lng]
    ];

    DEPARTMENT_ACCESS_EDGES.push({
      id: `A_D${idx + 1}`,
      from: dept.id,
      to: targetRoadNode.id,
      distance: polylineDistance(coords),
      climb: 0,
      crowd: 5,
      highway: 'access',
      coords
    });
  }
});

// Replace any split OSM road edge with cleanly sliced sub-edges
const SPLICED_OSM_EDGES = [];
for (const edge of osmData.edges) {
  const splits = splitsByEdgeId.get(edge.id);
  if (!splits || splits.length === 0) {
    SPLICED_OSM_EDGES.push(edge);
    continue;
  }

  const sorted = [...splits].sort((a, b) => a.segIndex + a.t - (b.segIndex + b.t));
  let currentFrom = edge.from;
  let currentCoords = [edge.coords[0]];
  let subIdx = 1;

  const pushSubEdge = (toId, coords) => {
    const subDist = polylineDistance(coords);
    const ratio = subDist / Math.max(1, edge.distance);
    SPLICED_OSM_EDGES.push({
      ...edge,
      id: `${edge.id}_S${subIdx++}`,
      from: currentFrom,
      to: toId,
      distance: subDist,
      climb: Math.round((edge.climb || 0) * ratio),
      coords
    });
  };

  for (let i = 0; i < edge.coords.length - 1; i++) {
    const segSplits = sorted.filter((s) => s.segIndex === i);
    for (const s of segSplits) {
      currentCoords.push([s.lat, s.lng]);
      pushSubEdge(s.node.id, currentCoords);
      currentFrom = s.node.id;
      currentCoords = [[s.lat, s.lng]];
    }
    currentCoords.push(edge.coords[i + 1]);
  }

  pushSubEdge(edge.to, currentCoords);
}

export const NODES = [...osmData.nodes, ...SPLIT_NODES, ...DEPARTMENT_NODES];
export const CAMPUS_LANDMARKS = osmData.nodes.filter((n) => n.isLandmark);
export const DEPARTMENTS = DEPARTMENT_NODES;
export const LANDMARKS = [...CAMPUS_LANDMARKS, ...DEPARTMENTS];

/**
 * Verified real-life NIT Hamirpur campus links missing/unconnected in OSM.
 */
const CUSTOM_CAMPUS_PATHS = [
  { id: 'C1', from: 'G2', to: 'FP', highway: 'service', crowd: 6 },
  { id: 'C2', from: 'FP', to: 'HMD', highway: 'service', crowd: 5 },
  { id: 'C3', from: 'HMD', to: 'HMG', highway: 'service', crowd: 4 },
  { id: 'C4', from: 'HMG', to: 'UDY', highway: 'service', crowd: 4 },
  { id: 'C5', from: 'FP', to: 'UDY', highway: 'service', crowd: 5 },
  { id: 'C6', from: 'MSE', to: 'HSS', highway: 'access', crowd: 4 }
];

const nodeLookup = new Map(NODES.map((n) => [n.id, n]));

const CUSTOM_EDGES = CUSTOM_CAMPUS_PATHS.map((p) => {
  const a = nodeLookup.get(p.from);
  const b = nodeLookup.get(p.to);
  if (!a || !b) return null;

  const coords = [
    [a.lat, a.lng],
    ...(p.waypoints || []),
    [b.lat, b.lng]
  ];

  const distance = polylineDistance(coords);
  let climb = Math.abs((b.elevation ?? 900) - (a.elevation ?? 900));
  if (p.highway === 'steps' && climb < 4) climb = 5;

  return {
    id: p.id,
    from: p.from,
    to: p.to,
    distance,
    climb,
    crowd: p.crowd ?? 4,
    highway: p.highway ?? 'footway',
    coords
  };
}).filter(Boolean);

export const RAW_EDGES = [
  ...SPLICED_OSM_EDGES,
  ...DEPARTMENT_ACCESS_EDGES,
  ...CUSTOM_EDGES
];