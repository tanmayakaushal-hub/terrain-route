import { computeEdgeCost } from '../dsa/pathfinder';

export default function GraphCanvas({
  nodes,
  edges,
  blockedEdgeIds,
  onToggleEdge,
  startId,
  endId,
  onSelectNode,
  primaryPath,
  altPath,
  activeStep,
  constraintMode
}) {
  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const primaryEdgeSet = new Set(primaryPath?.pathEdges || []);
  const altEdgeSet = new Set(altPath?.pathEdges || []);
  const primaryNodeSet = new Set(primaryPath?.pathNodes || []);

  const visitedSet = activeStep?.visited || new Set();
  const frontierSet = activeStep?.frontier || new Set();
  const currentNodeId = activeStep?.currentNode || null;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 overflow-hidden shadow-xl">
      <svg
        viewBox="0 0 960 550"
        className="w-full h-auto bg-slate-950/80 rounded-xl border border-slate-800/60 select-none"
      >
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="rgba(148, 163, 184, 0.06)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        {/* Layer 1: Subtle Topographic Coordinate Grid */}
        <rect width="960" height="550" fill="url(#grid)" />

        {/* Layer 2: Edges (Pathways) */}
        {edges.map((edge) => {
          const from = nodeMap[edge.from];
          const to = nodeMap[edge.to];
          const isBlocked = blockedEdgeIds.has(edge.id);
          const isPrimary = primaryEdgeSet.has(edge.id);
          const isAlt = !isPrimary && altEdgeSet.has(edge.id);

          const midX = (from.x + to.x) / 2;
          const midY = (from.y + to.y) / 2;
          const cost = computeEdgeCost(edge, constraintMode);

          let strokeColor = '#334155'; // slate-700
          let strokeWidth = 2.5;
          let dashArray = undefined;

          if (isBlocked) {
            strokeColor = '#ef4444'; // red-500
            strokeWidth = 2.5;
            dashArray = '6 6';
          } else if (isPrimary) {
            strokeColor = '#10b981'; // emerald-500
            strokeWidth = 5;
          } else if (isAlt) {
            strokeColor = '#06b6d4'; // cyan-500
            strokeWidth = 3;
            dashArray = '8 5';
          }

          return (
            <g key={edge.id} className="cursor-pointer group" onClick={() => onToggleEdge(edge.id)}>
              {/* Invisible wider hit-target so clicking thin edges feels effortless */}
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="transparent"
                strokeWidth="18"
              />
              {/* Visible pathway line */}
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                strokeLinecap="round"
                className="transition-all duration-200 group-hover:opacity-80"
              />
              {/* Midpoint cost badge */}
              <g transform={`translate(${midX}, ${midY})`}>
                <rect
                  x="-18"
                  y="-10"
                  width="36"
                  height="20"
                  rx="6"
                  fill={isBlocked ? '#450a0a' : '#0f172a'}
                  stroke={isBlocked ? '#ef4444' : isPrimary ? '#10b981' : '#334155'}
                  strokeWidth="1"
                />
                <text
                  textAnchor="middle"
                  dy="4"
                  fontSize="10"
                  fontFamily="monospace"
                  fill={isBlocked ? '#fca5a5' : isPrimary ? '#6ee7b7' : '#94a3b8'}
                >
                  {isBlocked ? '✕' : cost}
                </text>
              </g>
            </g>
          );
        })}

        {/* Layer 3: Vertices (NIT Hamirpur Landmarks) */}
        {nodes.map((node) => {
          const isStart = node.id === startId;
          const isEnd = node.id === endId;
          const isCurrent = node.id === currentNodeId;
          const isVisited = visitedSet.has(node.id);
          const isFrontier = frontierSet.has(node.id);
          const isOnPrimary = primaryNodeSet.has(node.id);

          let fill = '#0f172a';
          let stroke = '#64748b';
          let radius = 17;

          if (isStart) {
            fill = '#4f46e5'; // indigo-600
            stroke = '#a5b4fc';
            radius = 20;
          } else if (isEnd) {
            fill = '#059669'; // emerald-600
            stroke = '#6ee7b7';
            radius = 20;
          } else if (isCurrent) {
            fill = '#d97706'; // amber-600
            stroke = '#fde68a';
            radius = 19;
          } else if (isOnPrimary) {
            fill = '#064e3b';
            stroke = '#10b981';
          } else if (isVisited) {
            fill = '#1e293b';
            stroke = '#818cf8';
          } else if (isFrontier) {
            fill = '#1e293b';
            stroke = '#f59e0b';
          }

          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              className="cursor-pointer"
              onClick={() => onSelectNode?.(node.id)}
            >
              <circle
                r={radius}
                fill={fill}
                stroke={stroke}
                strokeWidth="2.5"
                className="transition-all duration-200"
              />
              <text
                textAnchor="middle"
                dy="4"
                fontSize="11"
                fontWeight="700"
                fontFamily="monospace"
                fill="#f8fafc"
              >
                {node.id}
              </text>
              <text
                textAnchor="middle"
                y={radius + 14}
                fontSize="10.5"
                fontWeight="600"
                fill={isStart || isEnd ? '#f8fafc' : '#cbd5e1'}
              >
                {node.name}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Compact Color Legend */}
      <div className="flex flex-wrap items-center gap-4 px-2 pt-3 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-emerald-500 inline-block" /> Optimal Path
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-cyan-500 inline-block border-t border-dashed border-cyan-400" />{' '}
          2nd-Best Detour
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-red-500 inline-block" /> Blocked (Click edge to toggle)
        </span>
      </div>
    </div>
  );
}