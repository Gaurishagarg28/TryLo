import React, { useState } from 'react';
import {
  Network,
  Play,
  Loader2,
  AlertTriangle,
  Layers,
  Users,
  EyeOff,
  Activity,
  Terminal,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Bug,
  ShieldAlert,
} from 'lucide-react';
import { useCampaignShadowTwin, useCrawlShadowTwin } from '../../context/useShadowTwin';
import type { ShadowGraphNode } from '../../api/shadowTwin';

interface ShadowTwinGraphPanelProps {
  campaignId: string;
  defaultUrl?: string | null;
}

export const ShadowTwinGraphPanel: React.FC<ShadowTwinGraphPanelProps> = ({
  campaignId,
  defaultUrl,
}) => {
  const { data: graph, isLoading, isError, error } = useCampaignShadowTwin(campaignId);
  const crawlMutation = useCrawlShadowTwin(campaignId);

  const [targetUrlInput, setTargetUrlInput] = useState<string>(defaultUrl || '');
  const [swarmIntensity, setSwarmIntensity] = useState<'quick' | 'deep'>('quick');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showSwarmLogs, setShowSwarmLogs] = useState<boolean>(false);
  const [crawlError, setCrawlError] = useState<string | null>(null);

  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];
  const metrics = graph?.coverage_metrics;
  const activeNode: ShadowGraphNode | undefined =
    nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  const handleLaunchSwarm = async (e: React.FormEvent) => {
    e.preventDefault();
    setCrawlError(null);
    try {
      const res = await crawlMutation.mutateAsync({
        target_url: targetUrlInput.trim() || defaultUrl || null,
        swarm_intensity: swarmIntensity,
      });
      if (res.nodes.length > 0) {
        setSelectedNodeId(res.nodes[0].id);
      }
    } catch (err: unknown) {
      setCrawlError(err instanceof Error ? err.message : 'Failed to run Shadow-Twin Swarm crawl.');
    }
  };

  const getNodeStyle = (node: ShadowGraphNode) => {
    if (node.source === 'unexplored') {
      return {
        fill: '#FAF9F5',
        stroke: '#B91C1C',
        label: 'Blind Spot (0% Reached)',
        dashed: true,
      };
    }
    if (node.bug_count > 0 || node.friction_score >= 60) {
      return {
        fill: '#FFFFFF',
        stroke: '#9A4200',
        label: 'Divergence / Defect',
        dashed: false,
      };
    }
    if (node.source === 'both') {
      return {
        fill: '#FFFFFF',
        stroke: '#07545A',
        label: 'Swarm + Human Verified',
        dashed: false,
      };
    }
    return {
      fill: '#FFFFFF',
      stroke: '#52656B',
      label: 'Automated Swarm Explored',
      dashed: false,
    };
  };

  const nodeById = new Map<string, ShadowGraphNode>(nodes.map((n) => [n.id, n]));

  return (
    <div
      id="shadow-twin-graph-panel"
      className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-8 space-y-6 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#DCE7E3]">
        <div className="space-y-1">
          <div className="flex items-center space-x-2 text-[#07545A]">
            <Network className="h-4 w-4" />
            <h2 className="text-lg sm:text-xl font-extrabold text-[#102A35]">
              Shadow-Twin Behavioral App Graph
            </h2>
          </div>
          <p className="text-xs text-[#52656B] max-w-2xl">
            Maps autonomous swarm exploration (structural DOM SimHash) and human tester journeys onto one state graph
            to expose blind spots and human-vs-swarm divergence.
          </p>
        </div>

        {/* Swarm Launcher Form */}
        <form onSubmit={handleLaunchSwarm} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="url"
            value={targetUrlInput}
            onChange={(e) => setTargetUrlInput(e.target.value)}
            placeholder={defaultUrl || 'https://your-staging-app.com'}
            className="px-3.5 py-2 rounded-xl bg-[#F6F5ED] border border-[#DCE7E3] text-xs text-[#102A35] w-full sm:w-56 focus:outline-none focus:border-[#087C80]"
          />
          <select
            value={swarmIntensity}
            onChange={(e) => setSwarmIntensity(e.target.value as 'quick' | 'deep')}
            className="px-3 py-2 rounded-xl bg-white border border-[#DCE7E3] text-xs font-semibold text-[#102A35]"
          >
            <option value="quick">Quick Recon</option>
            <option value="deep">Deep Chaos Swarm</option>
          </select>
          <button
            type="submit"
            id="launch-shadow-swarm-btn"
            disabled={crawlMutation.isPending}
            className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#07545A] hover:bg-[#087C80] text-white shadow-xs transition-all disabled:opacity-50 cursor-pointer shrink-0"
          >
            {crawlMutation.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Swarm Crawling...</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Launch Swarm</span>
              </>
            )}
          </button>
        </form>
      </div>

      {crawlError && (
        <div className="p-3.5 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center space-x-2">
          <ShieldAlert className="h-4 w-4 text-[#B91C1C] shrink-0" />
          <span>{crawlError}</span>
        </div>
      )}

      {isLoading && (
        <div className="h-64 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] animate-pulse flex items-center justify-center text-xs text-[#52656B]">
          Synthesizing Shadow-Twin behavioral state graph...
        </div>
      )}

      {isError && (
        <div className="p-4 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
          {error?.message || 'Unable to load Shadow-Twin graph.'}
        </div>
      )}

      {graph && metrics && (
        <>
          {/* Uniform Minimal KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] space-y-0.5">
              <span className="text-[11px] font-semibold text-[#52656B] flex items-center gap-1">
                <Layers className="h-3.5 w-3.5 text-[#087C80]" />
                <span>Canonical States</span>
              </span>
              <p className="text-xl font-extrabold text-[#102A35]">{metrics.total_states}</p>
              <p className="text-[10px] text-[#52656B]">
                Swarm: {metrics.ai_explored_count} &bull; Humans: {metrics.human_explored_count}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] space-y-0.5">
              <span className="text-[11px] font-semibold text-[#52656B] flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#07545A]" />
                <span>Hybrid Coverage</span>
              </span>
              <p className="text-xl font-extrabold text-[#102A35]">{metrics.overall_coverage_pct}%</p>
              <p className="text-[10px] text-[#52656B]">{metrics.overlap_count} Swarm+Human overlap nodes</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] space-y-0.5">
              <span className="text-[11px] font-semibold text-[#52656B] flex items-center gap-1">
                <EyeOff className="h-3.5 w-3.5 text-[#52656B]" />
                <span>Blind Spots</span>
              </span>
              <p className="text-xl font-extrabold text-[#102A35]">{metrics.unexplored_blind_spots}</p>
              <p className="text-[10px] text-[#52656B]">0% swarm or human reach</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] space-y-0.5">
              <span className="text-[11px] font-semibold text-[#52656B] flex items-center gap-1">
                <Activity className="h-3.5 w-3.5 text-[#087C80]" />
                <span>Divergence Index</span>
              </span>
              <p className="text-xl font-extrabold text-[#102A35]">{metrics.human_ai_divergence_score}/100</p>
              <p className="text-[10px] text-[#52656B]">
                {metrics.divergence_alerts.length} human-vs-swarm alert(s)
              </p>
            </div>
          </div>

          {/* Interactive Graph + Selected Node Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* SVG Behavioral Graph Canvas */}
            <div className="lg:col-span-2 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] p-3 space-y-2.5 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-[11px] text-[#52656B]">
                <span className="font-semibold text-[#102A35]">Select a state node to inspect DOM SimHash &amp; telemetry</span>
                <div className="flex flex-wrap items-center gap-3 text-[10px]">
                  <span>Solid Teal: Swarm+Human</span>
                  <span>Amber Border: Defect</span>
                  <span>Dashed: Blind Spot</span>
                </div>
              </div>

              <div className="w-full overflow-x-auto rounded-xl bg-white border border-[#DCE7E3]">
                <svg viewBox="0 0 880 420" className="w-full min-w-[640px] h-72 sm:h-80 select-none">
                  <defs>
                    <marker
                      id="shadow-arrow"
                      viewBox="0 0 10 10"
                      refX="9"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#7E939B" />
                    </marker>
                  </defs>

                  {/* Edges */}
                  {edges.map((edge) => {
                    const src = nodeById.get(edge.source_id);
                    const dst = nodeById.get(edge.target_id);
                    if (!src || !dst) return null;
                    const midX = (src.x + dst.x) / 2;
                    const curveOffset = src.y === dst.y ? -24 : 0;
                    const pathD = `M ${src.x} ${src.y} Q ${midX} ${(src.y + dst.y) / 2 + curveOffset} ${dst.x} ${dst.y}`;
                    const isUnexplored = edge.actor === 'unexplored';
                    return (
                      <g key={edge.id}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke={isUnexplored ? '#DCE7E3' : edge.error_count > 0 ? '#9A4200' : '#7E939B'}
                          strokeWidth={edge.error_count > 0 ? 2 : 1.5}
                          strokeDasharray={isUnexplored ? '5,5' : undefined}
                          markerEnd="url(#shadow-arrow)"
                        />
                        <text
                          x={midX}
                          y={(src.y + dst.y) / 2 + curveOffset - 6}
                          textAnchor="middle"
                          className="fill-[#52656B] text-[9px] font-medium"
                        >
                          {edge.action_label.slice(0, 22)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {nodes.map((node) => {
                    const style = getNodeStyle(node);
                    const isSelected = activeNode?.id === node.id;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => setSelectedNodeId(node.id)}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <rect
                            x={-76}
                            y={-32}
                            width={152}
                            height={64}
                            rx={16}
                            fill="none"
                            stroke="#07545A"
                            strokeWidth={2}
                            strokeDasharray="4,3"
                          />
                        )}
                        <rect
                          x={-70}
                          y={-26}
                          width={140}
                          height={52}
                          rx={13}
                          fill={style.fill}
                          stroke={style.stroke}
                          strokeWidth={isSelected ? 2.25 : 1.5}
                          strokeDasharray={style.dashed ? '5,4' : undefined}
                        />
                        <text
                          x={0}
                          y={-6}
                          textAnchor="middle"
                          className="fill-[#102A35] text-[10px] font-bold"
                        >
                          {node.label.length > 20 ? `${node.label.slice(0, 19)}…` : node.label}
                        </text>
                        <text
                          x={0}
                          y={8}
                          textAnchor="middle"
                          className="fill-[#52656B] text-[9px] font-mono"
                        >
                          {node.route.length > 20 ? `${node.route.slice(0, 19)}…` : node.route}
                        </text>
                        <text
                          x={0}
                          y={20}
                          textAnchor="middle"
                          className="fill-[#07545A] text-[8px] font-semibold"
                        >
                          {node.source === 'unexplored'
                            ? '0% REACHED'
                            : `SWARM:${node.ai_visits} · HUM:${node.human_visits}${node.bug_count > 0 ? ` · BUG:${node.bug_count}` : ''}`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Selected Node Telemetry Inspector */}
            <div className="rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] p-4 sm:p-5 space-y-4">
              {activeNode ? (
                <>
                  <div className="space-y-1 border-b border-[#DCE7E3] pb-3">
                    <span className="text-[11px] font-semibold text-[#07545A] block">
                      {getNodeStyle(activeNode).label}
                    </span>
                    <h3 className="text-sm font-extrabold text-[#102A35]">{activeNode.label}</h3>
                    <p className="text-xs font-mono text-[#52656B]">{activeNode.route}</p>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#52656B]">DOM SimHash</span>
                      <span className="font-mono font-bold text-[#102A35] bg-white px-2 py-0.5 rounded border border-[#DCE7E3] text-[11px]">
                        {activeNode.dom_simhash}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#52656B]">HTTP / Latency</span>
                      <span className="font-semibold text-[#102A35]">
                        {activeNode.status_code ? `HTTP ${activeNode.status_code}` : 'Not Reached'} &bull;{' '}
                        {activeNode.latency_ms}ms
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#52656B] flex items-center gap-1">
                        <Activity className="h-3.5 w-3.5 text-[#087C80]" /> Automated Visits
                      </span>
                      <span className="font-bold text-[#102A35]">{activeNode.ai_visits}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#52656B] flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-[#07545A]" /> Human Visits
                      </span>
                      <span className="font-bold text-[#102A35]">{activeNode.human_visits}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#52656B] flex items-center gap-1">
                        <Bug className="h-3.5 w-3.5 text-[#52656B]" /> Bugs Mapped
                      </span>
                      <span className="font-bold text-[#102A35]">{activeNode.bug_count}</span>
                    </div>

                    {/* Friction Bar */}
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#52656B] font-semibold">State Friction Score</span>
                        <span className="font-bold text-[#102A35]">{activeNode.friction_score}/100</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white border border-[#DCE7E3] overflow-hidden">
                        <div
                          className="h-full bg-[#07545A] transition-all"
                          style={{ width: `${Math.min(100, activeNode.friction_score)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {activeNode.console_errors && activeNode.console_errors.length > 0 && (
                    <div className="p-3 rounded-xl bg-white border border-[#DCE7E3] space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#52656B] block">
                        Mapped Defects / Errors
                      </span>
                      <ul className="space-y-1 text-[11px] text-[#102A35] font-mono">
                        {activeNode.console_errors.map((errStr, i) => (
                          <li key={i} className="truncate" title={errStr}>
                            • {errStr}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#52656B]">Select a node on the graph to inspect details.</p>
              )}
            </div>
          </div>

          {/* Human-vs-Swarm Divergence Alerts */}
          {metrics.divergence_alerts.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] space-y-2">
              <div className="flex items-center space-x-2 text-xs font-bold text-[#102A35] uppercase tracking-wider">
                <AlertTriangle className="h-4 w-4 text-[#07545A]" />
                <span>Human-vs-Swarm Coverage Divergence Alerts ({metrics.divergence_alerts.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {metrics.divergence_alerts.map((al, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedNodeId(al.node_id)}
                    className="p-3 rounded-xl bg-white border border-[#DCE7E3] text-left text-xs hover:border-[#087C80] transition-colors cursor-pointer"
                  >
                    <span className="font-bold text-[#102A35] block">
                      {al.label} ({al.route})
                    </span>
                    <span className="text-[11px] text-[#52656B]">{al.message}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Expandable Swarm Execution Log */}
          {graph.swarm_logs && graph.swarm_logs.length > 0 && (
            <div className="border-t border-[#DCE7E3] pt-3">
              <button
                type="button"
                onClick={() => setShowSwarmLogs(!showSwarmLogs)}
                className="inline-flex items-center space-x-2 text-xs font-bold text-[#07545A] hover:text-[#087C80] cursor-pointer"
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>Autonomous Swarm Execution Trace ({graph.swarm_logs.length} steps)</span>
                {showSwarmLogs ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              {showSwarmLogs && (
                <div className="mt-3 rounded-2xl bg-[#102A35] text-white p-4 text-[11px] font-mono space-y-1.5 max-h-56 overflow-y-auto">
                  {graph.swarm_logs.map((entry) => (
                    <div key={entry.step} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[#D7EFEB] font-bold">[{entry.agent_name}]</span>
                      <span className="text-[#7E939B]">#{entry.step}</span>
                      <span className="text-white">{entry.status}</span>
                      <span className="text-[#7E939B]">{entry.dom_hash.slice(0, 12)}</span>
                      <span className="text-[#D7EFEB]/80">{entry.duration_ms}ms</span>
                      <span className="text-white">— {entry.finding}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
