// ============================================================================
// Fetches the real NIT Hamirpur road & footpath network from OpenStreetMap
// (OSM API v0.6 primary + Overpass API fallback) + Copernicus DEM elevations
// (Open-Meteo), then exports src/data/osmCampusData.json.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LANDMARKS = [
  { id: 'G1', name: 'Gate 1', lat: 31.701833, lng: 76.522694, zone: 'Entry' },
  { id: 'ST', name: 'Shiva Temple', lat: 31.702111, lng: 76.524083, zone: 'Central' },
  { id: 'AMB', name: 'Ambika', lat: 31.704028, lng: 76.525500, zone: 'Hostels' },
  { id: 'PAR', name: 'Parvati', lat: 31.703778, lng: 76.526222, zone: 'Hostels' },
  { id: 'OAT', name: 'OAT', lat: 31.705611, lng: 76.525306, zone: 'Commons' },
  { id: 'GH', name: 'Guest House', lat: 31.705861, lng: 76.526472, zone: 'Central' },
  { id: 'HC', name: 'Health Centre', lat: 31.706389, lng: 76.527806, zone: 'Central' },
  { id: 'NLH', name: 'NLH', lat: 31.706583, lng: 76.526806, zone: 'Academic' },
  { id: 'GND', name: 'Ground', lat: 31.706778, lng: 76.525889, zone: 'Athletics' },
  { id: 'AUD', name: 'Audi & Library', lat: 31.707000, lng: 76.527222, zone: 'Academic' },
  { id: 'SP', name: 'SP', lat: 31.707222, lng: 76.528806, zone: 'Commons' },
  { id: 'SAC', name: 'SAC', lat: 31.708000, lng: 76.525611, zone: 'Commons' },
  { id: 'ADM', name: 'Admin', lat: 31.708083, lng: 76.527833, zone: 'Central' },
  { id: '4H', name: '4H', lat: 31.710944, lng: 76.526889, zone: 'Commons' },
  { id: 'KBH', name: 'KBH & Vindhyachal', lat: 31.710278, lng: 76.527222, zone: 'Hostels' },
  { id: 'UDY', name: 'Udaygiri', lat: 31.707750, lng: 76.523417, zone: 'Hostels' },
  { id: 'HMG', name: 'Himgiri', lat: 31.708222, lng: 76.523972, zone: 'Hostels' },
  { id: 'HMD', name: 'Himadri', lat: 31.708917, lng: 76.524056, zone: 'Hostels' },
  { id: 'FP', name: 'Food Plaza', lat: 31.708778, lng: 76.522972, zone: 'Commons' },
  { id: 'G2', name: 'Gate 2', lat: 31.708778, lng: 76.522500, zone: 'Entry' },
  { id: 'NLK', name: 'Neelkanth', lat: 31.710917, lng: 76.523639, zone: 'Hostels' },
  { id: 'DHL', name: 'Dhauladhar', lat: 31.711750, lng: 76.524972, zone: 'Hostels' },
  { id: 'MMG', name: 'Mani Mahesh', lat: 31.712028, lng: 76.525528, zone: 'Hostels' },
  { id: 'SAT', name: 'Satpura', lat: 31.713333, lng: 76.525556, zone: 'North Ridge' }
];

// OSM API v0.6 uses minLng,minLat,maxLng,maxLat; Overpass uses minLat,minLng,maxLat,maxLng
const OSM_BBOX = '76.5205,31.7005,76.5315,31.7150';
const OVERPASS_BBOX = '31.7005,76.5205,31.7150,76.5315';

const REQUEST_HEADERS = {
  'User-Agent': 'TerrainRoute-NITH/1.0 (https://github.com/tanmayakaushal-hub/terrain-route)',
  Accept: 'application/json'
};

const EXCLUDED_HIGHWAYS = new Set(['motorway', 'trunk', 'proposed', 'construction']);

function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function fetchOsmData() {
  // 1. Primary: Official OpenStreetMap Map API v0.6 (fast & reliable for campus-sized boxes)
  const osmApiUrl = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${OSM_BBOX}`;
  try {
    console.log(`Fetching campus data from OpenStreetMap API v0.6 ...`);
    const res = await fetch(osmApiUrl, { headers: REQUEST_HEADERS });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.elements?.length > 0) return json;
  } catch (err) {
    console.warn(`OSM API v0.6 failed (${err.message}), falling back to Overpass...`);
  }

  // 2. Fallback: Overpass API with required custom User-Agent header
  const query = `
    [out:json][timeout:30];
    (
      way["highway"]["highway"!~"motorway|trunk|proposed|construction"](${OVERPASS_BBOX});
    );
    (._;>;);
    out body;
  `;

  const overpassUrls = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter'
  ];

  for (const url of overpassUrls) {
    try {
      console.log(`Querying Overpass via ${url} ...`);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          ...REQUEST_HEADERS,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: `data=${encodeURIComponent(query)}`
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.elements?.length > 0) return json;
    } catch (err) {
      console.warn(`Mirror failed (${err.message}), trying next...`);
    }
  }

  throw new Error('Could not fetch OpenStreetMap data from any endpoint.');
}

async function fetchElevations(nodes) {
  const elevations = new Map();
  const BATCH_SIZE = 80;

  for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
    const batch = nodes.slice(i, i + BATCH_SIZE);
    const lats = batch.map((n) => n.lat.toFixed(6)).join(',');
    const lngs = batch.map((n) => n.lng.toFixed(6)).join(',');
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`;

    try {
      const res = await fetch(url, { headers: REQUEST_HEADERS });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      batch.forEach((n, idx) => {
        const val = data.elevation?.[idx];
        elevations.set(n.id, typeof val === 'number' ? Math.round(val) : 900);
      });
    } catch (err) {
      console.warn(`Elevation batch ${i} failed (${err.message}), using 900m fallback.`);
      batch.forEach((n) => elevations.set(n.id, 900));
    }
  }
  return elevations;
}

function estimateCrowd(highway, lat, lng) {
  const distToCore = haversine({ lat, lng }, { lat: 31.7070, lng: 76.5268 });
  const coreBoost = distToCore < 220 ? 3 : distToCore < 420 ? 1 : 0;

  const baseByType = {
    pedestrian: 6,
    footway: 5,
    steps: 6,
    path: 4,
    service: 5,
    residential: 4,
    unclassified: 4,
    tertiary: 5,
    secondary: 5
  };

  const base = baseByType[highway] ?? 4;
  return Math.min(10, Math.max(1, base + coreBoost));
}

async function main() {
  const osm = await fetchOsmData();

  const osmNodes = new Map();
  const ways = [];
  for (const el of osm.elements) {
    if (el.type === 'node') {
      osmNodes.set(el.id, { id: el.id, lat: el.lat, lng: el.lon });
    } else if (
      el.type === 'way' &&
      el.nodes?.length >= 2 &&
      el.tags?.highway &&
      !EXCLUDED_HIGHWAYS.has(el.tags.highway)
    ) {
      ways.push(el);
    }
  }

  // 1. Build raw undirected micro-edge adjacency list
  const adjRaw = new Map();
  const addRawEdge = (a, b, highway) => {
    const nodeA = osmNodes.get(a);
    const nodeB = osmNodes.get(b);
    if (!nodeA || !nodeB || a === b) return;

    const edgeKey = a < b ? `${a}-${b}` : `${b}-${a}`;
    const dist = haversine(nodeA, nodeB);

    if (!adjRaw.has(a)) adjRaw.set(a, []);
    if (!adjRaw.has(b)) adjRaw.set(b, []);

    if (!adjRaw.get(a).some((e) => e.edgeKey === edgeKey)) {
      adjRaw.get(a).push({ to: b, edgeKey, dist, highway });
      adjRaw.get(b).push({ to: a, edgeKey, dist, highway });
    }
  };

  for (const way of ways) {
    const highway = way.tags?.highway || 'road';
    for (let i = 0; i < way.nodes.length - 1; i++) {
      addRawEdge(way.nodes[i], way.nodes[i + 1], highway);
    }
  }

  // 2. Keep only the Largest Connected Component (LCC) via BFS
  const visitedComp = new Set();
  let largestComp = [];

  for (const startId of adjRaw.keys()) {
    if (visitedComp.has(startId)) continue;
    const queue = [startId];
    const comp = [];
    visitedComp.add(startId);

    while (queue.length > 0) {
      const curr = queue.shift();
      comp.push(curr);
      for (const edge of adjRaw.get(curr) || []) {
        if (!visitedComp.has(edge.to)) {
          visitedComp.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
    if (comp.length > largestComp.length) largestComp = comp;
  }

  const lccSet = new Set(largestComp);
  console.log(`OSM raw road nodes: ${adjRaw.size} | Main connected campus network: ${lccSet.size}`);

  // 3. Snap each of the 24 landmarks to its closest real OSM road node in LCC
  const snappedOsmIds = new Set();
  const landmarkSnaps = LANDMARKS.map((lm) => {
    let bestId = null;
    let bestDist = Infinity;
    for (const osmId of lccSet) {
      const d = haversine(lm, osmNodes.get(osmId));
      if (d < bestDist) {
        bestDist = d;
        bestId = osmId;
      }
    }
    snappedOsmIds.add(bestId);
    return { landmark: lm, osmId: bestId, snapDist: Math.max(5, Math.round(bestDist)) };
  });

  // 4. Contract degree-2 intermediate shape nodes while preserving exact curves
  const keeperSet = new Set();
  for (const osmId of lccSet) {
    const degree = (adjRaw.get(osmId) || []).filter((e) => lccSet.has(e.to)).length;
    if (degree !== 2 || snappedOsmIds.has(osmId)) {
      keeperSet.add(osmId);
    }
  }

  const visitedMicro = new Set();
  const contractedEdges = [];
  let roadEdgeIdx = 1;

  for (const u of keeperSet) {
    for (const firstStep of adjRaw.get(u) || []) {
      if (!lccSet.has(firstStep.to) || visitedMicro.has(firstStep.edgeKey)) continue;

      const uNode = osmNodes.get(u);
      const chainCoords = [[uNode.lat, uNode.lng]];
      let totalDist = 0;
      let prev = u;
      let curr = firstStep.to;
      let stepEdge = firstStep;
      let highway = stepEdge.highway;

      while (true) {
        visitedMicro.add(stepEdge.edgeKey);
        totalDist += stepEdge.dist;
        const currNode = osmNodes.get(curr);
        chainCoords.push([currNode.lat, currNode.lng]);

        if (keeperSet.has(curr)) break;

        const nextStep = (adjRaw.get(curr) || []).find(
          (e) => lccSet.has(e.to) && !visitedMicro.has(e.edgeKey) && e.to !== prev
        );
        if (!nextStep) break;
        if (nextStep.highway === 'steps') highway = 'steps';
        prev = curr;
        curr = nextStep.to;
        stepEdge = nextStep;
      }

      if (u === curr) continue;

      contractedEdges.push({
        id: `R${roadEdgeIdx++}`,
        from: `OSM_${u}`,
        to: `OSM_${curr}`,
        distance: Math.max(1, Math.round(totalDist)),
        highway,
        coords: chainCoords
      });
    }
  }

  // 5. Build final node list (24 Landmarks + Road Junctions)
  const finalNodes = [
    ...LANDMARKS.map((lm) => ({ ...lm, isLandmark: true })),
    ...[...keeperSet].map((osmId) => {
      const n = osmNodes.get(osmId);
      return {
        id: `OSM_${osmId}`,
        name: `Junction ${osmId}`,
        lat: Number(n.lat.toFixed(6)),
        lng: Number(n.lng.toFixed(6)),
        zone: 'Road',
        isLandmark: false
      };
    })
  ];

  // 6. Fetch real terrain elevations from Open-Meteo Copernicus DEM
  console.log(`Fetching real elevations for ${finalNodes.length} vertices...`);
  const elevationMap = await fetchElevations(finalNodes);
  finalNodes.forEach((n) => {
    n.elevation = elevationMap.get(n.id) ?? 900;
  });

  const nodeLookup = new Map(finalNodes.map((n) => [n.id, n]));

  // 7. Attach climb + crowd to contracted road edges + add landmark access connectors
  const finalEdges = contractedEdges.map((e) => {
    const a = nodeLookup.get(e.from);
    const b = nodeLookup.get(e.to);
    const midLat = (a.lat + b.lat) / 2;
    const midLng = (a.lng + b.lng) / 2;
    let climb = Math.abs(b.elevation - a.elevation);
    if (e.highway === 'steps' && climb < 4) climb = 5;

    return {
      ...e,
      climb,
      crowd: estimateCrowd(e.highway, midLat, midLng)
    };
  });

  landmarkSnaps.forEach(({ landmark, osmId, snapDist }, idx) => {
    const lmNode = nodeLookup.get(landmark.id);
    const roadNode = nodeLookup.get(`OSM_${osmId}`);
    finalEdges.push({
      id: `A${idx + 1}`,
      from: landmark.id,
      to: `OSM_${osmId}`,
      distance: snapDist,
      climb: Math.abs(roadNode.elevation - lmNode.elevation),
      crowd: 4,
      highway: 'access',
      coords: [
        [lmNode.lat, lmNode.lng],
        [roadNode.lat, roadNode.lng]
      ]
    });
  });

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outPath = path.resolve(__dirname, '../src/data/osmCampusData.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: 'OpenStreetMap (API v0.6) + Copernicus DEM (Open-Meteo)',
        nodes: finalNodes,
        edges: finalEdges
      },
      null,
      2
    )
  );

  console.log(
    `Success! Saved ${finalNodes.length} nodes (24 landmarks + ${keeperSet.size} road junctions) and ${finalEdges.length} real campus paths to src/data/osmCampusData.json`
  );
}

main().catch((err) => {
  console.error(err);
  throw err;
});