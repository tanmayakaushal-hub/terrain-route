import { NODES, RAW_EDGES } from './data/campusGraph';

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-8 font-sans">
      <h1 className="text-2xl font-bold text-white">
        TerrainRoute — NIT Hamirpur Campus Graph
      </h1>
      <p className="text-slate-400 mt-1">
        Day 1 Sanity Check: Loaded {NODES.length} campus landmarks and {RAW_EDGES.length} multi-constraint pathways.
      </p>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {NODES.map((node) => (
          <div key={node.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs font-mono text-indigo-400">
              {node.id} &bull; {node.zone}
            </div>
            <div className="font-semibold text-sm text-white mt-0.5">{node.name}</div>
            <div className="text-xs text-slate-400 mt-1">
              Coords: ({node.x}, {node.y}) &bull; Elev: {node.elevation}m
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}