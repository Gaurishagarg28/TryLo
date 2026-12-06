import React from 'react';
import {
  Play,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Network,
  ShieldCheck,
  Terminal,
  Coins,
} from 'lucide-react';
import { useFeedbackShadowRepro, useRunShadowRepro } from '../../context/useShadowTwin';

interface ShadowReproCardProps {
  feedbackId: string;
}

export const ShadowReproCard: React.FC<ShadowReproCardProps> = ({ feedbackId }) => {
  const { data: statusData, isLoading } = useFeedbackShadowRepro(feedbackId);
  const runMutation = useRunShadowRepro(feedbackId);

  const repro = statusData?.reproduction || null;

  const handleRunRepro = async () => {
    try {
      await runMutation.mutateAsync(null);
    } catch {
      // Handled by runMutation.error
    }
  };

  const getEscrowText = (rec: string) => {
    if (rec === 'unlock_payout') {
      return 'Escrow Verified: Bug deterministically reproduced — safe to release bounty.';
    }
    if (rec === 'needs_human_review') {
      return 'Inconclusive Replay: Founder review recommended before escrow release.';
    }
    return 'Hold Escrow: Reproduction steps insufficient or unverified in sandbox.';
  };

  return (
    <div
      id="shadow-twin-repro-card"
      className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-7 space-y-5 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE7E3]">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Network className="h-4 w-4 text-[#07545A]" />
            <h3 className="text-base font-extrabold text-[#102A35]">
              Shadow-Twin Sandbox Reproducer
            </h3>
            {repro && (
              <span className="text-xs font-semibold text-[#07545A]">
                ({repro.repro_status.replace('_', ' ').toUpperCase()} &bull; {repro.confidence_score}%)
              </span>
            )}
          </div>
          <p className="text-xs text-[#52656B]">
            Replays the tester’s reproduction steps against the Shadow-Twin UI state graph and target endpoint.
          </p>
        </div>

        <button
          type="button"
          id="run-shadow-repro-btn"
          onClick={handleRunRepro}
          disabled={runMutation.isPending}
          className="shrink-0 inline-flex items-center space-x-2 px-4.5 py-2.5 rounded-full text-xs font-bold bg-[#07545A] hover:bg-[#087C80] text-white shadow-xs transition-all disabled:opacity-50 cursor-pointer"
        >
          {runMutation.isPending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Replaying in Sandbox...</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              <span>{repro ? 'Re-Run Sandbox Replay' : 'Auto-Reproduce in Sandbox'}</span>
            </>
          )}
        </button>
      </div>

      {runMutation.isError && (
        <div className="p-3.5 rounded-2xl bg-[#F6F5ED] border border-rose-300 text-xs text-rose-800">
          {runMutation.error?.message || 'Failed to run sandbox reproduction.'}
        </div>
      )}

      {isLoading && <div className="h-24 rounded-2xl bg-[#F6F5ED] animate-pulse" />}

      {!isLoading && !repro && (
        <div className="p-5 rounded-2xl bg-[#F6F5ED] border border-dashed border-[#DCE7E3] text-center space-y-1.5">
          <p className="text-xs font-bold text-[#102A35]">No Sandbox Replay Executed Yet</p>
          <p className="text-[11px] text-[#52656B] max-w-md mx-auto">
            Click <strong>Auto-Reproduce in Sandbox</strong> to deterministically verify the tester’s steps,
            capture DOM/HTTP status traces, and get an escrow payout signal.
          </p>
        </div>
      )}

      {repro && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Escrow Verification Banner */}
          <div className="p-3.5 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] text-xs font-semibold text-[#102A35] flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <Coins className="h-4 w-4 text-[#07545A] shrink-0" />
              <span>{getEscrowText(repro.escrow_recommendation)}</span>
            </div>
            <span className="text-[10px] font-mono text-[#52656B] shrink-0">
              {repro.duration_ms}ms &bull; {repro.execution_mode}
            </span>
          </div>

          {/* Root Cause Hypothesis */}
          <div className="p-4 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#52656B] flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#07545A]" />
              <span>Root Cause Hypothesis</span>
            </span>
            <p className="text-xs text-[#102A35] leading-relaxed">{repro.root_cause_hypothesis}</p>
          </div>

          {/* Step-by-Step Replay Timeline */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#102A35] uppercase tracking-wider block">
              Step-by-Step Replay Trace ({repro.step_trace.length} steps)
            </span>
            <div className="space-y-2">
              {repro.step_trace.map((st) => (
                <div
                  key={st.step_num}
                  className="p-3.5 rounded-2xl bg-white border border-[#DCE7E3] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 flex-1">
                    <div className="flex items-center space-x-2">
                      {st.status === 'pass' ? (
                        <CheckCircle2 className="h-4 w-4 text-[#07545A] shrink-0" />
                      ) : st.status === 'fail' ? (
                        <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                      )}
                      <span className="font-bold text-[#102A35]">
                        Step {st.step_num}: {st.action}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#52656B] pl-6">
                      Observed: <span className="text-[#102A35]">{st.observed}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pl-6 sm:pl-0 shrink-0 font-mono text-[10px] text-[#52656B]">
                    <span>{st.selector_or_endpoint}</span>
                    {st.http_status && <span>HTTP {st.http_status}</span>}
                    <span>{st.latency_ms}ms</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Captured Console / Network Errors */}
          {(repro.console_errors_captured.length > 0 || repro.network_failures_captured.length > 0) && (
            <div className="p-3.5 rounded-2xl bg-[#102A35] text-slate-100 font-mono text-[11px] space-y-1">
              <div className="flex items-center space-x-1.5 text-teal-300 font-bold uppercase text-[10px]">
                <Terminal className="h-3.5 w-3.5" />
                <span>Captured Runtime Diagnostics</span>
              </div>
              {repro.console_errors_captured.map((ce, i) => (
                <div key={i}>• {ce}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
