import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  RefreshCw,
  Code2,
  ExternalLink,
  GitPullRequest,
  ArrowRight,
} from 'lucide-react';
import {
  getCampaignReleaseGate,
  getCampaignWidgetSnippet,
  type ReleaseGateStatusResponse,
  type WidgetSnippetResponse,
} from '../../api/releaseGate';

interface CampaignDevOpsHubProps {
  campaignId: string;
}

export const CampaignDevOpsHub: React.FC<CampaignDevOpsHubProps> = ({ campaignId }) => {
  const [activeTab, setActiveTab] = useState<'gate' | 'widget'>('gate');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const {
    data: gateData,
    isLoading: gateLoading,
    refetch: refetchGate,
    isFetching: gateFetching,
  } = useQuery<ReleaseGateStatusResponse, Error>({
    queryKey: ['campaign', 'release-gate', campaignId],
    queryFn: () => getCampaignReleaseGate(campaignId),
    enabled: !!campaignId,
    staleTime: 10000,
  });

  const { data: widgetData, isLoading: widgetLoading } = useQuery<WidgetSnippetResponse, Error>({
    queryKey: ['campaign', 'widget-snippet', campaignId],
    queryFn: () => getCampaignWidgetSnippet(campaignId),
    enabled: !!campaignId,
    staleTime: 30000,
  });

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div
      id="campaign-devops-hub"
      className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-8 shadow-sm space-y-6"
    >
      {/* Header & Clean Theme Tab Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#DCE7E3]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitPullRequest className="h-4 w-4 text-[#087C80]" />
            <h3 className="text-lg font-extrabold text-[#102A35] tracking-tight">
              Release Gate &amp; Embeddable Beta Widget
            </h3>
          </div>
          <p className="text-xs text-[#52656B]">
            Block broken GitHub PRs automatically and capture bug telemetry directly inside your staging app.
          </p>
        </div>

        <div className="inline-grid grid-cols-2 p-1 bg-[#EFEFE5] rounded-full border border-[#DCE7E3] w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('gate')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'gate'
                ? 'bg-[#087C80] text-white shadow-xs'
                : 'text-[#52656B] hover:text-[#102A35]'
            }`}
          >
            GitHub PR Gate
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('widget')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'widget'
                ? 'bg-[#087C80] text-white shadow-xs'
                : 'text-[#52656B] hover:text-[#102A35]'
            }`}
          >
            1-Line Beta Widget
          </button>
        </div>
      </div>

      {/* TAB 1: GITHUB PR RELEASE GATE */}
      {activeTab === 'gate' && (
        <div className="space-y-5">
          {gateLoading ? (
            <div className="h-40 rounded-2xl bg-[#F6F5ED] animate-pulse" />
          ) : gateData ? (
            <>
              {/* Verdict Banner */}
              <div className="rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-white border border-[#DCE7E3] flex items-center justify-center shrink-0">
                    {gateData.gate_status === 'pass' ? (
                      <ShieldCheck className="h-5 w-5 text-[#0E7C57]" />
                    ) : gateData.gate_status === 'warn' ? (
                      <AlertTriangle className="h-5 w-5 text-[#9A4200]" />
                    ) : (
                      <ShieldAlert className="h-5 w-5 text-[#B91C1C]" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#102A35]">
                        PR Check: {gateData.gate_status.toUpperCase()}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          gateData.gate_status === 'pass'
                            ? 'bg-[#E6F7F0] text-[#0E7C57] border-[#B6EDD5]'
                            : gateData.gate_status === 'warn'
                            ? 'bg-[#FEF3C7] text-[#9A4200] border-[#FDE68A]'
                            : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                        }`}
                      >
                        Readiness {gateData.readiness_score}%
                      </span>
                    </div>
                    <p className="text-xs text-[#52656B]">{gateData.verdict_summary}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => refetchGate()}
                  disabled={gateFetching}
                  className="self-start lg:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-white hover:bg-[#D7EFEB] text-[#07545A] border border-[#DCE7E3] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${gateFetching ? 'animate-spin' : ''}`} />
                  <span>Re-evaluate Gate</span>
                </button>
              </div>

              {/* 4 Checks Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {gateData.checks.map((chk) => (
                  <div
                    key={chk.key}
                    className="rounded-2xl bg-white border border-[#DCE7E3] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#102A35]">{chk.label}</span>
                      {chk.status === 'pass' ? (
                        <CheckCircle2 className="h-4 w-4 text-[#0E7C57] shrink-0" />
                      ) : chk.status === 'warn' ? (
                        <AlertTriangle className="h-4 w-4 text-[#9A4200] shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[#B91C1C] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#52656B] leading-snug">{chk.detail}</p>
                  </div>
                ))}
              </div>

              {/* Blocking Bugs List */}
              {gateData.blockers.length > 0 && (
                <div className="rounded-2xl border border-[#DCE7E3] bg-[#F6F5ED] p-4 space-y-2.5">
                  <span className="text-xs font-bold text-[#102A35] uppercase tracking-wider block">
                    Open Release Blockers ({gateData.blockers.length})
                  </span>
                  <div className="space-y-2">
                    {gateData.blockers.map((b) => (
                      <Link
                        key={b.feedback_id}
                        to={`/founder/feedback/${b.feedback_id}`}
                        className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#DCE7E3] hover:border-[#087C80] px-3.5 py-2.5 text-xs transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#EFEFE5] text-[#102A35] border border-[#DCE7E3] shrink-0">
                            {b.severity}
                          </span>
                          <span className="font-semibold text-[#102A35] truncate">{b.title}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#087C80] shrink-0">
                          <span>Inspect &amp; Verify Fix</span>
                          <ArrowRight className="h-3 w-3" />
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* GitHub Action Workflow + CI Endpoint */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#DCE7E3] bg-[#F6F5ED] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#102A35]">
                      CI Probe URL (HTTP 412 when blocked with &amp;strict=true)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy('probe', `${gateData.status_endpoint_url}&strict=true`)
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#087C80] hover:text-[#07545A] cursor-pointer"
                    >
                      {copiedKey === 'probe' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="rounded-xl bg-white border border-[#DCE7E3] p-3 font-mono text-[11px] text-[#102A35] break-all">
                    {gateData.status_endpoint_url}&amp;strict=true
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DCE7E3] bg-[#F6F5ED] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#102A35]">
                      GitHub Actions Workflow (.github/workflows/trylo-gate.yml)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('yaml', gateData.github_action_yaml)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#087C80] hover:text-[#07545A] cursor-pointer"
                    >
                      {copiedKey === 'yaml' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy YAML</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="rounded-xl bg-[#102A35] text-[#EBF7F5] p-3 font-mono text-[10px] overflow-x-auto max-h-36 leading-relaxed">
                    {gateData.github_action_yaml}
                  </pre>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* TAB 2: 1-LINE EMBEDDABLE BETA WIDGET */}
      {activeTab === 'widget' && (
        <div className="space-y-5">
          {widgetLoading ? (
            <div className="h-36 rounded-2xl bg-[#F6F5ED] animate-pulse" />
          ) : widgetData ? (
            <>
              <div className="rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-[#087C80]" />
                    <span className="text-sm font-extrabold text-[#102A35]">
                      Drop-In Staging Capture Script
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                      {widgetData.widget_submissions_count} captured report(s)
                    </span>
                  </div>
                  <p className="text-xs text-[#52656B]">
                    Paste this single line before &lt;/body&gt; on your staging app to give testers a floating checklist &amp; auto-captured bug reporter.
                  </p>
                </div>

                <Link
                  to={widgetData.sandbox_path}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-full text-xs font-bold bg-[#087C80] hover:bg-[#07545A] text-white shadow-xs transition-colors"
                >
                  <span>Open Live Widget Sandbox</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="rounded-2xl border border-[#DCE7E3] bg-[#F6F5ED] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#102A35]">1-Line HTML Embed Snippet</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('script', widgetData.script_tag)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#087C80] hover:text-[#07545A] cursor-pointer"
                  >
                    {copiedKey === 'script' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied Snippet</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy &lt;script&gt; Tag</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="rounded-xl bg-[#102A35] text-[#EBF7F5] p-3.5 font-mono text-xs overflow-x-auto">
                  {widgetData.script_tag}
                </pre>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-2xl bg-white border border-[#DCE7E3] p-4 space-y-1">
                  <span className="font-bold text-[#102A35] block">Console &amp; Error Hook</span>
                  <span className="text-[11px] text-[#52656B]">
                    Captures uncaught exceptions, rejected promises, and console.error logs automatically.
                  </span>
                </div>
                <div className="rounded-2xl bg-white border border-[#DCE7E3] p-4 space-y-1">
                  <span className="font-bold text-[#102A35] block">Failed Request Trace</span>
                  <span className="text-[11px] text-[#52656B]">
                    Records HTTP 4xx/5xx fetch failures with endpoint URL and status code.
                  </span>
                </div>
                <div className="rounded-2xl bg-white border border-[#DCE7E3] p-4 space-y-1">
                  <span className="font-bold text-[#102A35] block">Selector &amp; Route Trail</span>
                  <span className="text-[11px] text-[#52656B]">
                    Attaches the last clicked DOM selector, route URL, and viewport dimensions.
                  </span>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
};
