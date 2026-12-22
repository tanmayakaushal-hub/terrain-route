import { Cpu, CheckCircle2, AlertTriangle } from 'lucide-react';

function formatPruning(astarVal, dijkstraVal, unitLabel = 'saved') {
  if (!dijkstraVal) return '—';
  const diff = dijkstraVal - astarVal;
  if (diff === 0) return 'Tie (0%)';
  const pct = Math.round((Math.abs(diff) / dijkstraVal) * 100);
  return diff > 0
    ? `A* ${pct}% fewer (${diff} ${unitLabel})`
    : `Dijkstra ${pct}% fewer`;
}

export default function MetricsComparison({
  astarResult,
  dijkstraResult,
  activeAlgorithm
}) {
  if (!astarResult || !dijkstraResult) return null;

  const bothFound = astarResult.found && dijkstraResult.found;
  const costMatches =
    bothFound && astarResult.totalCost === dijkstraResult.totalCost;

  const aM = astarResult.metrics;
  const dM = dijkstraResult.metrics;

  const rows = [
    {
      label: 'Optimal Cost',
      astar: astarResult.found ? astarResult.totalCost : 'No Path',
      dijkstra: dijkstraResult.found ? dijkstraResult.totalCost : 'No Path',
      insight: costMatches
        ? 'Identical (admissible h(n))'
        : bothFound
          ? 'Cost mismatch'
          : 'Blocked'
    },
    {
      label: 'Junctions Popped',
      astar: aM.nodesPopped,
      dijkstra: dM.nodesPopped,
      insight: formatPruning(aM.nodesPopped, dM.nodesPopped, 'pruned')
    },
    {
      label: 'Edge Relaxations',
      astar: aM.edgesRelaxed,
      dijkstra: dM.edgesRelaxed,
      insight: formatPruning(aM.edgesRelaxed, dM.edgesRelaxed, 'saved')
    },
    {
      label: 'Min-Heap Swaps',
      astar: aM.heapSwaps,
      dijkstra: dM.heapSwaps,
      insight: formatPruning(aM.heapSwaps, dM.heapSwaps, 'fewer')
    },
    {
      label: 'Heap Push / Pop Ops',
      astar: `${aM.heapPushes} / ${aM.heapPops}`,
      dijkstra: `${dM.heapPushes} / ${dM.heapPops}`,
      insight: formatPruning(
        aM.heapPushes + aM.heapPops,
        dM.heapPushes + dM.heapPops,
        'ops saved'
      )
    },
    {
      label: 'Peak Frontier Size',
      astar: aM.maxFrontierSize,
      dijkstra: dM.maxFrontierSize,
      insight: formatPruning(aM.maxFrontierSize, dM.maxFrontierSize, 'smaller')
    }
  ];

  return (
    <div className="bg-[#FFFDF9] border border-[#E6DCCE] rounded-2xl overflow-hidden shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E6DCCE]">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#2C241E]">
          <Cpu className="w-4 h-4 text-[#9A4E23]" />
          Live A* vs. Dijkstra Benchmark
        </div>

        {bothFound ? (
          costMatches ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2F6F4E] bg-[#2F6F4E]/10 border border-[#2F6F4E]/25 rounded-full px-2.5 py-0.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Optimal Cost Match Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] bg-[#B45309]/10 border border-[#B45309]/25 rounded-full px-2.5 py-0.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Cost Discrepancy Detected
            </span>
          )
        ) : (
          <span className="text-xs font-medium text-[#B91C1C]">Destination Unreachable</span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-[#F4EDE2] text-[#6E6155] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-2.5">Metric</th>
              <th
                className={`px-4 py-2.5 ${
                  activeAlgorithm === 'astar' ? 'text-[#2F6F4E]' : ''
                }`}
              >
                A* (Haversine) {activeAlgorithm === 'astar' ? '• Active' : ''}
              </th>
              <th
                className={`px-4 py-2.5 ${
                  activeAlgorithm === 'dijkstra' ? 'text-[#2F6F4E]' : ''
                }`}
              >
                Dijkstra {activeAlgorithm === 'dijkstra' ? '• Active' : ''}
              </th>
              <th className="px-4 py-2.5">Delta / Insight</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE6D8]">
            {rows.map((row) => (
              <tr key={row.label} className="hover:bg-[#FAF6F0]/80">
                <td className="px-4 py-2.5 font-sans font-medium text-[#2C241E]">
                  {row.label}
                </td>
                <td
                  className={`px-4 py-2.5 ${
                    activeAlgorithm === 'astar'
                      ? 'bg-[#2F6F4E]/8 text-[#1E3A2A] font-semibold'
                      : 'text-[#5C5046]'
                  }`}
                >
                  {row.astar}
                </td>
                <td
                  className={`px-4 py-2.5 ${
                    activeAlgorithm === 'dijkstra'
                      ? 'bg-[#2F6F4E]/8 text-[#1E3A2A] font-semibold'
                      : 'text-[#5C5046]'
                  }`}
                >
                  {row.dijkstra}
                </td>
                <td className="px-4 py-2.5 text-[#9A4E23] font-medium">{row.insight}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}