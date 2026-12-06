import React, { useState, useEffect } from 'react';
import {
  Sliders,
  TrendingUp,
  DollarSign,
  ShieldCheck,
  Activity,
  CheckSquare,
  Square,
  RotateCcw,
  Info,
  Loader2,
} from 'lucide-react';
import { useSimulateLaunchRoi } from '../../context/useFeedback';
import type {
  FounderFeedbackListItem,
  LaunchRoiSimulationResponse,
} from '../../api/feedback';

interface AiLaunchRoiSimulatorProps {
  campaignId?: string;
  feedbackItems: FounderFeedbackListItem[];
}

export const AiLaunchRoiSimulator: React.FC<AiLaunchRoiSimulatorProps> = ({
  campaignId,
  feedbackItems,
}) => {
  const { mutateAsync: simulateRoi, isPending } = useSimulateLaunchRoi();
  const [selectedResolvedIds, setSelectedResolvedIds] = useState<string[]>([]);
  const [simulation, setSimulation] = useState<LaunchRoiSimulationResponse | null>(null);
  const [mrrInput, setMrrInput] = useState<string>('');

  const parsedMrr = (() => {
    const val = Number(mrrInput);
    return Number.isFinite(val) && val > 0 ? val : 0;
  })();

  // Fallback list before first response; synced with backend open_defects afterward
  const fallbackOpenBugs = feedbackItems
    .filter((f) => f.feedback_type === 'bug_report' && f.status !== 'resolved')
    .slice(0, 12);

  const openBugs =
    simulation?.open_defects && simulation.open_defects.length > 0
      ? simulation.open_defects
      : fallbackOpenBugs.map((b) => ({
          id: b.id,
          title: b.title,
          severity: b.severity || 'medium',
          status: b.status,
          tester_name: b.tester_name,
        }));

  const runSimulation = async (resolvedIds: string[], mrrValue: number) => {
    try {
      const res = await simulateRoi({
        campaign_id: campaignId || null,
        simulated_resolved_ids: resolvedIds,
        monthly_revenue: mrrValue,
      });
      setSimulation(res);
    } catch {
      // Keep UI interactive on transient failure
    }
  };

  useEffect(() => {
    runSimulation(selectedResolvedIds, parsedMrr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId, feedbackItems.length]);

  const toggleBugResolved = (id: string) => {
    const next = selectedResolvedIds.includes(id)
      ? selectedResolvedIds.filter((item) => item !== id)
      : [...selectedResolvedIds, id];
    setSelectedResolvedIds(next);
    runSimulation(next, parsedMrr);
  };

  const handleSelectAllCritical = () => {
    const criticalIds = openBugs.filter((b) => b.severity === 'critical').map((b) => b.id);
    setSelectedResolvedIds(criticalIds);
    runSimulation(criticalIds, parsedMrr);
  };

  const handleReset = () => {
    setSelectedResolvedIds([]);
    runSimulation([], parsedMrr);
  };

  const handleApplyMrr = (nextRaw: string) => {
    setMrrInput(nextRaw);
    const val = Number(nextRaw);
    const nextMrr = Number.isFinite(val) && val > 0 ? val : 0;
    runSimulation(selectedResolvedIds, nextMrr);
  };

  if (openBugs.length === 0 && !simulation) {
    return null;
  }

  const baseScore = simulation?.baseline_readiness_score ?? 100;
  const simScore = simulation?.simulated_readiness_score ?? baseScore;
  const delta = simulation?.readiness_delta ?? 0;
  const protectedMrr = simulation?.protected_revenue_monthly ?? 0;
  const remainingMrrRisk = simulation?.remaining_revenue_risk_monthly ?? 0;
  const simChurn = simulation?.simulated_churn_rate_pct ?? 2;
  const churnReduction = simulation?.churn_reduction_pct ?? 0;

  return (
    <div className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-8 space-y-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#DCE7E3]">
        <div className="flex items-start space-x-3.5">
          <div className="p-3 rounded-2xl bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA] shrink-0 mt-0.5">
            <Sliders className="h-6 w-6 text-[#07545A]" />
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-[#102A35]">
                Launch Readiness &amp; Impact Simulator
              </h3>
            </div>
            <p className="text-xs text-[#52656B] max-w-2xl leading-relaxed">
              Toggle hypothetical bug fixes below to recalculate live release readiness, churn exposure, and scaled MRR impact.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="flex items-center rounded-full bg-[#FAF9F5] border border-[#DCE7E3] px-3 py-1">
            <span className="text-[11px] font-semibold text-[#52656B] mr-1.5">MRR ($):</span>
            <input
              type="number"
              min={0}
              step={500}
              value={mrrInput}
              onChange={(e) => handleApplyMrr(e.target.value)}
              placeholder="e.g. 10000"
              aria-label="Baseline Monthly Revenue in USD"
              className="w-24 bg-transparent text-xs font-bold text-[#102A35] placeholder-[#52656B]/50 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleSelectAllCritical}
            disabled={!openBugs.some((b) => b.severity === 'critical')}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#D7EFEB] hover:bg-[#BCE1DA] text-[#07545A] border border-[#BCE1DA] transition-all disabled:opacity-40 cursor-pointer"
          >
            Fix All Critical
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={selectedResolvedIds.length === 0}
            className="p-1.5 rounded-full hover:bg-[#EFEFE5] text-[#52656B] disabled:opacity-30 cursor-pointer"
            title="Reset Simulation"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3 Live KPI Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Readiness Score */}
        <div className="p-4.5 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#52656B]">
              Simulated Readiness
            </span>
            <ShieldCheck className="h-4 w-4 text-[#07545A]" />
          </div>
          <div className="flex items-baseline space-x-2.5">
            <span className="text-2xl sm:text-3xl font-black text-[#102A35]">{simScore}/100</span>
            {delta > 0 && (
              <span className="inline-flex items-center text-xs font-black text-[#0E7C57] bg-[#D7EFEB] px-2 py-0.5 rounded-full border border-[#BCE1DA]">
                <TrendingUp className="h-3 w-3 mr-0.5" />+{delta} pts
              </span>
            )}
          </div>
          <div className="w-full bg-[#E5ECE9] h-2 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                simScore >= 80
                  ? 'bg-[#087C80]'
                  : simScore >= 60
                  ? 'bg-[#9A4200]'
                  : 'bg-[#B91C1C]'
              }`}
              style={{ width: `${simScore}%` }}
            />
          </div>
        </div>

        {/* Protected MRR */}
        <div className="p-4.5 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#52656B]">
              Protected Monthly Revenue
            </span>
            <DollarSign className="h-4 w-4 text-[#07545A]" />
          </div>
          {parsedMrr > 0 ? (
            <>
              <div className="flex items-baseline space-x-2.5">
                <span className="text-2xl sm:text-3xl font-black text-[#07545A]">
                  +${protectedMrr.toLocaleString()}
                </span>
                <span className="text-[11px] font-semibold text-[#52656B]">/mo MRR</span>
              </div>
              <p className="text-[11px] text-[#52656B]">
                Remaining risk: ${remainingMrrRisk.toLocaleString()}/mo
              </p>
            </>
          ) : (
            <>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl sm:text-3xl font-black text-[#102A35]">--</span>
                <span className="text-[11px] font-semibold text-[#52656B]">MRR not set</span>
              </div>
              <p className="text-[11px] text-[#52656B]">
                Enter baseline MRR above to scale revenue risk
              </p>
            </>
          )}
        </div>

        {/* Estimated Churn Risk */}
        <div className="p-4.5 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#52656B]">
              Estimated Churn Risk
            </span>
            <Activity className="h-4 w-4 text-[#07545A]" />
          </div>
          <div className="flex items-baseline space-x-2.5">
            <span className="text-2xl sm:text-3xl font-black text-[#102A35]">{simChurn}%</span>
            {churnReduction > 0 && (
              <span className="inline-flex items-center text-xs font-black text-[#07545A] bg-[#D7EFEB] px-2 py-0.5 rounded-full border border-[#BCE1DA]">
                -{churnReduction} pts
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#52656B]">
            Status: <span className="font-bold text-[#102A35]">{simulation?.verdict || 'Evaluating...'}</span>
          </p>
        </div>
      </div>

      {/* Advice Banner */}
      {simulation?.strategic_advice && (
        <div className="p-3.5 rounded-2xl bg-[#D7EFEB]/40 border border-[#BCE1DA] flex items-center space-x-2.5 text-xs text-[#07545A]">
          <Info className="h-4 w-4 text-[#07545A] shrink-0" />
          <span className="font-medium">{simulation.strategic_advice}</span>
        </div>
      )}

      {/* Highest Leverage Next Fix Banner */}
      {simulation?.highest_leverage_next_fix && (
        <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#07545A]">
              Highest-Impact Next Fix:
            </span>
            <p className="text-xs font-bold text-[#102A35]">
              &ldquo;{simulation.highest_leverage_next_fix.title}&rdquo;
            </p>
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            {parsedMrr > 0 && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-[#07545A] border border-[#BCE1DA]">
                +${simulation.highest_leverage_next_fix.marginal_mrr_protection.toLocaleString()}/mo MRR
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
              +{simulation.highest_leverage_next_fix.marginal_readiness_gain} pts
            </span>
          </div>
        </div>
      )}

      {/* Interactive Bug List */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-extrabold text-[#102A35]">
            Open Bugs in Scope ({simulation?.total_feedback_count ?? openBugs.length} items):
          </span>
          <span className="text-[11px] text-[#52656B]">
            {selectedResolvedIds.length} simulated as resolved
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {openBugs.map((bug) => {
            const isResolvedInSim = selectedResolvedIds.includes(bug.id);
            return (
              <div
                key={bug.id}
                onClick={() => toggleBugResolved(bug.id)}
                className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isResolvedInSim
                    ? 'bg-[#D7EFEB]/45 border-[#087C80] shadow-2xs'
                    : 'bg-[#FAF9F5] border-[#DCE7E3] hover:border-[#087C80]'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="shrink-0 text-[#07545A]">
                    {isResolvedInSim ? (
                      <CheckSquare className="h-4 w-4 text-[#07545A]" />
                    ) : (
                      <Square className="h-4 w-4 text-[#52656B]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold truncate ${
                        isResolvedInSim ? 'line-through text-[#52656B]' : 'text-[#102A35]'
                      }`}
                    >
                      {bug.title}
                    </p>
                    <span className="text-[10px] text-[#52656B]">
                      Reported by {bug.tester_name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                      bug.severity === 'critical'
                        ? 'bg-white text-[#B91C1C] border-[#B91C1C]/35'
                        : bug.severity === 'high'
                        ? 'bg-white text-[#9A4200] border-[#9A4200]/35'
                        : 'bg-[#EFEFE5] text-[#102A35] border-[#DCE7E3]'
                    }`}
                  >
                    {bug.severity || 'medium'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {isPending && (
        <div className="flex items-center justify-center space-x-2 text-xs font-semibold text-[#07545A]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Recalculating Launch Readiness...</span>
        </div>
      )}
    </div>
  );
};
