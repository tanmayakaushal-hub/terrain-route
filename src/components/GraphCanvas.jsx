// ============================================================================
// Interactive Leaflet Map over Real OpenStreetMap NIT Hamirpur Roads
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { computeEdgeCost } from '../dsa/pathfinder';

const TILE_LAYERS = {
  dark: {
    label: 'Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO'
  },
  streets: {
    label: 'Streets',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors'
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery'
  }
};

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
  const tileRef = useRef(null);
  const edgesLayerRef = useRef(null);
  const nodesLayerRef = useRef(null);

  const [mapStyle, setMapStyle] = useState('dark');

  // 1. Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [31.7076, 76.5256],
      zoom: 16,
      maxZoom: 19,
      minZoom: 14,
      zoomControl: true
    });

    edgesLayerRef.current = L.layerGroup().addTo(map);
    nodesLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const landmarks = nodes.filter((n) => n.isLandmark);
    if (landmarks.length > 0) {
      const bounds = L.latLngBounds(landmarks.map((n) => [n.lat, n.lng]));
      map.fitBounds(bounds, { padding: [36, 36] });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [nodes]);

  // 2. Switch base map tiles (Dark / Streets / Satellite) without losing zoom
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }

    const cfg = TILE_LAYERS[mapStyle];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19
    }).addTo(map);
    tileRef.current.bringToBack();
  }, [mapStyle]);

  // 3. Render real road edges, optimal path, 2nd-best detour, and click-to-block
  useEffect(() => {
    const layer = edgesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const primaryEdgeSet = new Set(primaryPath?.pathEdges || []);
    const altEdgeSet = new Set(altPath?.pathEdges || []);

    // Draw base & blocked roads first, then detour, then optimal path on top
    const orderedEdges = [...edges].sort((a, b) => {
      const rank = (e) =>
        primaryEdgeSet.has(e.id) ? 3 : altEdgeSet.has(e.id) ? 2 : blockedEdgeIds.has(e.id) ? 1 : 0;
      return rank(a) - rank(b);
    });

    orderedEdges.forEach((edge) => {
      const isBlocked = blockedEdgeIds.has(edge.id);
      const isPrimary = primaryEdgeSet.has(edge.id);
      const isAlt = !isPrimary && altEdgeSet.has(edge.id);
      const isAccess = edge.highway === 'access';
      const cost = computeEdgeCost(edge, constraintMode);

      let color = mapStyle === 'streets' ? '#475569' : '#64748b';
      let weight = isAccess ? 2 : 3;
      let opacity = isAccess ? 0.35 : 0.45;
      let dashArray = isAccess ? '3 4' : null;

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
      } else if (isAlt) {
        color = '#06b6d4';
        weight = 4;
        opacity = 0.85;
        dashArray = '8 6';
      }

      const line = L.polyline(edge.coords, {
        color,
        weight,
        opacity,
        dashArray,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(layer);

      if (!isAccess) {
        line.bindTooltip(
          `${isBlocked ? 'BLOCKED • ' : ''}${edge.distance}m • +${edge.climb}m climb • Cost ${cost} (Click to ${isBlocked ? 'unblock' : 'block'})`,
          { sticky: true, direction: 'top' }
        );
        line.on('click', () => onToggleEdge(edge.id));
      }
    });
  }, [edges, blockedEdgeIds, primaryPath, altPath, constraintMode, mapStyle, onToggleEdge]);

  // 4. Render search exploration dots + 24 campus landmark pins
  useEffect(() => {
    const layer = nodesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const visitedSet = activeStep?.visited || new Set();
    const frontierSet = activeStep?.frontier || new Set();
    const currentNodeId = activeStep?.currentNode || null;

    // Subtle dots on explored road junctions
    nodes
      .filter((n) => !n.isLandmark && (visitedSet.has(n.id) || frontierSet.has(n.id)))
      .forEach((n) => {
        const isCurrent = n.id === currentNodeId;
        const isFrontier = frontierSet.has(n.id);
        L.circleMarker([n.lat, n.lng], {
          radius: isCurrent ? 5 : 3,
          color: isCurrent ? '#fbbf24' : isFrontier ? '#f59e0b' : '#818cf8',
          fillColor: isCurrent ? '#f59e0b' : isFrontier ? '#f59e0b' : '#6366f1',
          fillOpacity: 0.75,
          weight: 1
        }).addTo(layer);
      });

    // 24 Campus Landmarks
    nodes
      .filter((n) => n.isLandmark)
      .forEach((node) => {
        const isStart = node.id === startId;
        const isEnd = node.id === endId;

        const marker = L.circleMarker([node.lat, node.lng], {
          radius: isStart || isEnd ? 8.5 : 6,
          fillColor: isStart ? '#4f46e5' : isEnd ? '#059669' : '#0f172a',
          color: isStart ? '#a5b4fc' : isEnd ? '#6ee7b7' : '#e2e8f0',
          weight: isStart || isEnd ? 3 : 2,
          fillOpacity: 0.95
        }).addTo(layer);

        marker.bindTooltip(`${node.name} (${node.elevation}m)`, {
          permanent: true,
          direction: 'top',
          offset: [0, -8],
          className:
            isStart || isEnd
              ? 'terrain-label terrain-label-active'
              : 'terrain-label'
        });
      });
  }, [nodes, startId, endId, activeStep]);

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

      {/* Interactive Leaflet Map Container */}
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
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 inline-block" /> Explored Road Junctions
        </span>
      </div>
    </div>
  );
}