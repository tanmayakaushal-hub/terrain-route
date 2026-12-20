// ============================================================================
// Interactive Leaflet Canvas Map for NIT Hamirpur
// Supports 24 Campus Landmarks + 14 Academic Departments, Keyless Dark/Streets/
// Satellite switching, Click-to-Block road closures, and A*/Dijkstra overlays.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { computeEdgeCost } from '../dsa/pathfinder';

const TILE_LAYERS = {
  dark: {
    label: 'Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxNativeZoom: 19,
    maxZoom: 19
  },
  streets: {
    label: 'Streets',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    subdomains: 'abc',
    maxNativeZoom: 19,
    maxZoom: 19
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
    subdomains: 'abc',
    maxNativeZoom: 17,
    maxZoom: 19
  }
};

function getBaseRoadColor(styleKey) {
  if (styleKey === 'satellite') return '#cbd5e1';
  if (styleKey === 'streets') return '#475569';
  return '#64748b';
}

function formatEdgeTooltip(edge, isBlocked, mode) {
  const cost = computeEdgeCost(edge, mode);
  return `${isBlocked ? 'BLOCKED • ' : ''}${edge.distance}m • +${edge.climb}m climb • Cost ${cost} (Click to ${isBlocked ? 'unblock' : 'block'})`;
}

export default function GraphCanvas({
  nodes,
  edges,
  blockedEdgeIds,
  onToggleEdge,
  startId,
  endId,
  primaryPath,
  altPath,
  activeStep,
  constraintMode
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const rendererRef = useRef(null);
  const tileRef = useRef(null);

  const baseRoadsLayerRef = useRef(null);
  const overlayRoadsLayerRef = useRef(null);
  const searchNodesLayerRef = useRef(null);
  const landmarksLayerRef = useRef(null);

  const onToggleEdgeRef = useRef(onToggleEdge);
  const blockedEdgeIdsRef = useRef(blockedEdgeIds);
  const constraintModeRef = useRef(constraintMode);
  const mapStyleRef = useRef('dark');

  const [mapStyle, setMapStyle] = useState('dark');

  useEffect(() => {
    onToggleEdgeRef.current = onToggleEdge;
    blockedEdgeIdsRef.current = blockedEdgeIds;
    constraintModeRef.current = constraintMode;
    mapStyleRef.current = mapStyle;
  }, [onToggleEdge, blockedEdgeIds, constraintMode, mapStyle]);

  // 1. Initialize Leaflet map with hardware-accelerated Canvas renderer once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const canvasRenderer = L.canvas({ padding: 0.5, tolerance: 12 });
    rendererRef.current = canvasRenderer;

    const map = L.map(containerRef.current, {
      center: [31.7076, 76.5256],
      zoom: 16,
      maxZoom: 19,
      minZoom: 14,
      zoomControl: true,
      preferCanvas: true,
      renderer: canvasRenderer
    });

    baseRoadsLayerRef.current = L.layerGroup().addTo(map);
    overlayRoadsLayerRef.current = L.layerGroup().addTo(map);
    searchNodesLayerRef.current = L.layerGroup().addTo(map);
    landmarksLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const landmarks = nodes.filter((n) => n.isLandmark);
    if (landmarks.length > 0) {
      const bounds = L.latLngBounds(landmarks.map((n) => [n.lat, n.lng]));
      map.fitBounds(bounds, { padding: [36, 36] });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
    };
  }, [nodes]);

  // 2. Switch base map tile layer cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cfg = TILE_LAYERS[mapStyle];
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }

    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains,
      maxNativeZoom: cfg.maxNativeZoom,
      maxZoom: cfg.maxZoom
    }).addTo(map);
    tileRef.current.bringToBack();

    const baseColor = getBaseRoadColor(mapStyle);
    baseRoadsLayerRef.current?.eachLayer((line) => {
      line.setStyle({ color: baseColor });
    });
  }, [mapStyle]);

  // 3. Draw static base road network once (zero teardown on route updates)
  useEffect(() => {
    const layer = baseRoadsLayerRef.current;
    const renderer = rendererRef.current;
    if (!layer || !renderer) return;
    layer.clearLayers();

    const baseColor = getBaseRoadColor(mapStyleRef.current);

    edges.forEach((edge) => {
      const isAccess = edge.highway === 'access';
      const line = L.polyline(edge.coords, {
        renderer,
        color: baseColor,
        weight: isAccess ? 1.8 : 3,
        opacity: isAccess ? 0.3 : 0.45,
        dashArray: isAccess ? '3 4' : null,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: !isAccess
      }).addTo(layer);

      if (!isAccess) {
        line.bindTooltip(
          () =>
            formatEdgeTooltip(
              edge,
              blockedEdgeIdsRef.current.has(edge.id),
              constraintModeRef.current
            ),
          { sticky: true, direction: 'top' }
        );
        line.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          line.closeTooltip();
          onToggleEdgeRef.current(edge.id);
        });
      }
    });
  }, [edges]);

  // 4. Dynamic overlay: blocked roads, 2nd-best detour, and primary optimal path
  useEffect(() => {
    const layer = overlayRoadsLayerRef.current;
    const renderer = rendererRef.current;
    if (!layer || !renderer) return;
    layer.clearLayers();

    const primaryEdgeSet = new Set(primaryPath?.pathEdges || []);
    const altEdgeSet = new Set(altPath?.pathEdges || []);

    const highlighted = edges
      .filter(
        (e) =>
          primaryEdgeSet.has(e.id) ||
          altEdgeSet.has(e.id) ||
          blockedEdgeIds.has(e.id)
      )
      .sort((a, b) => {
        const rank = (e) =>
          primaryEdgeSet.has(e.id) ? 3 : altEdgeSet.has(e.id) ? 2 : 1;
        return rank(a) - rank(b);
      });

    highlighted.forEach((edge) => {
      const isBlocked = blockedEdgeIds.has(edge.id);
      const isPrimary = primaryEdgeSet.has(edge.id);
      const isAccess = edge.highway === 'access';

      let color = '#06b6d4';
      let weight = 4;
      let opacity = 0.85;
      let dashArray = '8 6';

      if (isBlocked) {
        color = '#ef4444';
        weight = 4.5;
        opacity = 0.95;
        dashArray = '6 6';
      } else if (isPrimary) {
        color = '#10b981';
        weight = 6;
        opacity = 0.98;
        dashArray = null;
      }

      const line = L.polyline(edge.coords, {
        renderer,
        color,
        weight,
        opacity,
        dashArray,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: !isAccess
      }).addTo(layer);

      if (!isAccess) {
        line.bindTooltip(formatEdgeTooltip(edge, isBlocked, constraintMode), {
          sticky: true,
          direction: 'top'
        });
        line.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          line.closeTooltip();
          onToggleEdgeRef.current(edge.id);
        });
      }
    });
  }, [edges, blockedEdgeIds, primaryPath, altPath, constraintMode]);

  // 5. Render explored & frontier road junction dots on Canvas
  useEffect(() => {
    const layer = searchNodesLayerRef.current;
    const renderer = rendererRef.current;
    if (!layer || !renderer) return;
    layer.clearLayers();

    if (!activeStep) return;

    const visitedSet = activeStep.visited || new Set();
    const frontierSet = activeStep.frontier || new Set();
    const currentNodeId = activeStep.currentNode || null;

    nodes.forEach((n) => {
      if (n.isLandmark) return;
      const isVisited = visitedSet.has(n.id);
      const isFrontier = frontierSet.has(n.id);
      if (!isVisited && !isFrontier) return;

      const isCurrent = n.id === currentNodeId;
      L.circleMarker([n.lat, n.lng], {
        renderer,
        radius: isCurrent ? 5 : 3,
        color: isCurrent ? '#fbbf24' : isFrontier ? '#f59e0b' : '#818cf8',
        fillColor: isCurrent ? '#f59e0b' : isFrontier ? '#f59e0b' : '#6366f1',
        fillOpacity: 0.75,
        weight: 1,
        interactive: false
      }).addTo(layer);
    });
  }, [nodes, activeStep]);

  // 6. Render 24 campus landmarks + 14 sky-blue department pins
  useEffect(() => {
    const layer = landmarksLayerRef.current;
    const renderer = rendererRef.current;
    if (!layer || !renderer) return;
    layer.clearLayers();

    nodes
      .filter((n) => n.isLandmark)
      .forEach((node) => {
        const isStart = node.id === startId;
        const isEnd = node.id === endId;
        const isDept = Boolean(node.isDepartment);

        const marker = L.circleMarker([node.lat, node.lng], {
          renderer,
          radius: isStart || isEnd ? 8.5 : isDept ? 5.5 : 6,
          fillColor: isStart
            ? '#4f46e5'
            : isEnd
              ? '#059669'
              : isDept
                ? '#0284c7'
                : '#0f172a',
          color: isStart
            ? '#a5b4fc'
            : isEnd
              ? '#6ee7b7'
              : isDept
                ? '#7dd3fc'
                : '#e2e8f0',
          weight: isStart || isEnd ? 3 : 2,
          fillOpacity: 0.95
        }).addTo(layer);

        marker.bindTooltip(`${node.name} (${Math.round(node.elevation)}m)`, {
          permanent: !isDept || isStart || isEnd,
          direction: 'top',
          offset: [0, -8],
          className:
            isStart || isEnd
              ? 'terrain-label terrain-label-active'
              : 'terrain-label'
        });
      });
  }, [nodes, startId, endId]);

  return (
    <div className="relative bg-slate-900 border border-slate-800 rounded-2xl p-2 overflow-hidden shadow-xl">
      {/* Map Style Switcher */}
      <div className="absolute top-4 right-4 z-[1000] flex bg-slate-950/90 backdrop-blur border border-slate-700 rounded-lg p-1 gap-1">
        {Object.entries(TILE_LAYERS).map(([key, cfg]) => (
          <button
            key={key}
            onClick={() => setMapStyle(key)}
            className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition ${
              mapStyle === key
                ? 'bg-emerald-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {cfg.label}
          </button>
        ))}
      </div>

      {/* Interactive Leaflet Canvas Map Container */}
      <div
        ref={containerRef}
        className="w-full h-[74vh] min-h-[540px] rounded-xl overflow-hidden z-0"
      />

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center gap-5 px-2 pt-2.5 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-1 bg-emerald-500 inline-block rounded" /> Optimal Path
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-0.5 bg-cyan-400 inline-block border-t border-dashed border-cyan-400" />{' '}
          2nd-Best Detour
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-0.5 bg-red-500 inline-block" /> Blocked Road (Click any road to toggle)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500 border border-sky-300 inline-block" />{' '}
          Academic Departments (Hover)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 inline-block" /> Explored Junctions
        </span>
      </div>
    </div>
  );
}