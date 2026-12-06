import React, { useState } from 'react';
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
  CheckCheck,
} from 'lucide-react';
import {
  useFeedbackShadowRepro,
  useRunShadowRepro,
  useVerifyFeedbackFix,
} from '../../context/useShadowTwin';

interface ShadowReproCardProps {
  feedbackId: string;
}

export const ShadowReproCard: React.FC<ShadowReproCardProps> = ({ feedbackId }) => {
  const { data: statusData, isLoading } = useFeedbackShadowRepro(feedbackId);
  const runMutation = useRunShadowRepro(feedbackId);
  const verifyMutation = useVerifyFeedbackFix(feedbackId);
  const [stagingUrl, setStagingUrl] = useState('');

  const repro = statusData?.reproduction || null;
  const verifyResult = verifyMutation.data || null;

  const handleRunRepro = async () => {
    try {
      await runMutation.mutateAsync(stagingUrl.trim() || null);
    } catch {
      // Handled by runMutation.error
    }
  };

  const handleVerifyFix = async (markResolved: boolean) => {
    try {
      await verifyMutation.mutateAsync({
        target_url: stagingUrl.trim() || null,
        mark_resolved_on_pass: markResolved,
      });
    } catch {
      // Handled by verifyMutation.error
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="run-shadow-repro-btn"
            onClick={handleRunRepro}
            disabled={runMutation.isPending || verifyMutation.isPending}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-full text-xs font-bold bg-[#07545A] hover:bg-[#087C80] text-white shadow-xs transition-all disabled:opacity-50 cursor-pointer"
          >
            {runMutation.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Replaying...</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>{repro ? 'Re-Run Replay' : 'Auto-Reproduce'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="run-fix-verify-btn"
            onClick={() => handleVerifyFix(false)}
            disabled={verifyMutation.isPending || runMutation.isPending}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-full text-xs font-bold bg-[#FFFFFF] hover:bg-[#D7EFEB] text-[#07545A] border border-[#087C80]/40 shadow-xs transition-all disabled:opacity-50 cursor-pointer"
          >
            {verifyMutation.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Verifying Fix...</span>
              </>
            ) : (
              <>
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Verify Fix</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Optional Staging URL Input for Replay & Fix-Verify Runner */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-[#F6F5ED] border border-[#DCE7E3] rounded-2xl p-3">
        <input
          type="url"
          value={stagingUrl}
          onChange={(e) => setStagingUrl(e.target.value)}
          placeholder="Optional staging URL to probe (defaults to campaign URL)"
          className="flex-1 bg-white border border-[#DCE7E3] rounded-xl px-3 py-2 text-xs text-[#102A35] placeholder:text-[#7E939B] focus:outline-none focus:border-[#087C80]"
        />
        <button
          type="button"
          onClick={() => handleVerifyFix(true)}
          disabled={verifyMutation.isPending || runMutation.isPending}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#087C80] hover:bg-[#07545A] text-white transition-colors disabled:opacity-50 cursor-pointer"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Verify &amp; Resolve</span>
        </button>
      </div>

      {verifyMutation.isError && (
        <div className="p-3.5 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
          {verifyMutation.error?.message || 'Failed to run fix verification.'}
        </div>
      )}

      {verifyResult && (
        <div className="rounded-2xl border border-[#BCE1DA] bg-[#F6F5ED] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {verifyResult.verified_fixed ? (
                <CheckCircle2 className="h-4 w-4 text-[#0E7C57] shrink-0" />
              ) : verifyResult.verdict === 'still_failing' ? (
                <XCircle className="h-4 w-4 text-[#B91C1C] shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-[#9A4200] shrink-0" />
              )}
              <span className="text-xs font-extrabold text-[#102A35]">
                Fix-Verify Result: {verifyResult.checks_passed}/{verifyResult.checks_total} Assertions Passed
              </span>
              {verifyResult.status_updated && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                  Marked Resolved
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono text-[#52656B]">
              {verifyResult.engine_mode} &bull; {verifyResult.duration_ms}ms
            </span>
          </div>

          <p className="text-xs text-[#52656B]">{verifyResult.summary}</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {verifyResult.assertions.map((a, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-white border border-[#DCE7E3] p-3 space-y-1 text-xs"
              >
                <div className="flex items-center gap-1.5 font-bold text-[#102A35]">
                  {a.status === 'pass' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0E7C57] shrink-0" />
                  ) : a.status === 'fail' ? (
                    <XCircle className="h-3.5 w-3.5 text-[#B91C1C] shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-[#9A4200] shrink-0" />
                  )}
                  <span className="truncate">{a.name}</span>
                </div>
                <p className="text-[11px] text-[#52656B] leading-snug">{a.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {runMutation.isError && (
        <div className="p-3.5 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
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
                        <XCircle className="h-4 w-4 text-[#B91C1C] shrink-0" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-[#9A4200] shrink-0" />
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
            <div className="p-3.5 rounded-2xl bg-[#102A35] text-white font-mono text-[11px] space-y-1">
              <div className="flex items-center space-x-1.5 text-[#D7EFEB] font-bold uppercase text-[10px]">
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
