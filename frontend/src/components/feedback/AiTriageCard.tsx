/**
 * TryLo AI Automated Bug Triaging & Root Cause Intelligence Card
 * Replaces the "Coming Soon" placeholder with active root cause detection,
 * complexity estimation, duplicate correlation, and 1-click GitHub/Linear dev tickets.
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSearch,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Tag,
  Wrench,
  Gauge,
  Smile,
  Frown,
  Meh,
  Terminal,
  Download,
  Play,
  Loader2,
} from 'lucide-react';
import type { FounderFeedbackDetail, AiE2eReproductionResponse } from '../../api/feedback';
import { useRunAiFeedbackTriage, useGenerateE2eReproductionScript } from '../../context/useFeedback';

interface AiTriageCardProps {
  feedback: FounderFeedbackDetail;
}

export const AiTriageCard: React.FC<AiTriageCardProps> = ({ feedback }) => {
  const triage = feedback.ai_triage;
  const { mutate: runTriage, isPending: isRunningTriage } = useRunAiFeedbackTriage(feedback.id);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [showRawTicket, setShowRawTicket] = useState(false);

  const { mutateAsync: generateE2e, isPending: isGeneratingE2e } = useGenerateE2eReproductionScript();
  const [selectedFramework, setSelectedFramework] = useState<'playwright' | 'cypress'>('playwright');
  const [e2eData, setE2eData] = useState<AiE2eReproductionResponse | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showE2eSection, setShowE2eSection] = useState(false);

  // Patch state and handlers
  const [copiedPatchCmd, setCopiedPatchCmd] = useState(false);
  const [copiedPatchDiff, setCopiedPatchDiff] = useState(false);

  const handleDownloadPatch = () => {
    const patch = triage?.git_diff_patch;
    if (!patch) return;
    const blob = new Blob([patch], { type: 'text/x-diff' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trylo-fix-${feedback.id.slice(0, 8)}.patch`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const patchApplyCommand = `curl -sSL "http://localhost:8000/api/founder/feedback/${feedback.id}/download-patch" | git apply`;

  const handleGenerateE2e = async (framework: 'playwright' | 'cypress' = selectedFramework) => {
    setSelectedFramework(framework);
    try {
      const res = await generateE2e({
        feedbackId: feedback.id,
        payload: { framework },
      });
      setE2eData(res);
      setShowE2eSection(true);
    } catch (err) {
      console.error('Failed to generate E2E script', err);
    }
  };

  const handleCopyCode = () => {
    if (!e2eData?.test_script_code) return;
    navigator.clipboard.writeText(e2eData.test_script_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2200);
  };

  const handleDownloadCode = () => {
    if (!e2eData) return;
    const blob = new Blob([e2eData.test_script_code], { type: 'text/typescript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = e2eData.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyTicket = () => {
    if (!triage?.dev_ticket_markdown) return;
    navigator.clipboard.writeText(triage.dev_ticket_markdown);
    setCopiedTicket(true);
    setTimeout(() => setCopiedTicket(false), 2200);
  };

  const getComplexityColor = (complexity: string) => {
    const c = complexity.toLowerCase();
    if (c.includes('low')) return 'bg-[#E6F7F0] text-[#0E7C57] border-[#B6EDD5]';
    if (c.includes('high')) return 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]';
    return 'bg-[#FEF3C7] text-[#9A4200] border-[#FDE68A]';
  };

  const getFrictionColor = (score: number) => {
    if (score >= 8) return { text: 'text-[#B91C1C]', bg: 'bg-[#B91C1C]', border: 'border-[#FECACA]' };
    if (score >= 5) return { text: 'text-[#9A4200]', bg: 'bg-[#9A4200]', border: 'border-[#FDE68A]' };
    return { text: 'text-[#0E7C57]', bg: 'bg-[#0E7C57]', border: 'border-[#B6EDD5]' };
  };

  const getSentimentIcon = (sentiment: string) => {
    const s = sentiment.toLowerCase();
    if (s === 'frustrated') return <Frown className="h-3.5 w-3.5 text-[#B91C1C]" />;
    if (s === 'confused') return <Meh className="h-3.5 w-3.5 text-[#9A4200]" />;
    return <Smile className="h-3.5 w-3.5 text-[#0E7C57]" />;
  };

  return (
    <div className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-7 space-y-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE7E3]">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#D7EFEB] border border-[#BCE1DA] flex items-center justify-center">
            <FileSearch className="h-4 w-4 text-[#07545A]" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#102A35] flex items-center gap-2">
              <span>Root Cause &amp; Triage Diagnostics</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                v2
              </span>
            </h2>
            <p className="text-[11px] text-[#52656B]">
              Root cause analysis, duplicate clustering, and 1-click developer tickets.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => runTriage(feedback.id)}
          disabled={isRunningTriage}
          className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#07545A] hover:bg-[#087C80] text-white transition-colors cursor-pointer shadow-xs disabled:opacity-50 shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRunningTriage ? 'animate-spin' : ''}`} />
          <span>{isRunningTriage ? 'Analyzing...' : triage ? 'Re-run Analysis' : 'Run Triage'}</span>
        </button>
      </div>

      {/* Main Content */}
      {!triage ? (
        /* Empty / Not run state */
        <div className="py-8 text-center bg-[#F6F5ED] rounded-2xl border border-dashed border-[#DCE7E3] p-6 space-y-3">
          <div className="w-10 h-10 mx-auto rounded-xl bg-white border border-[#DCE7E3] flex items-center justify-center">
            <Wrench className="h-5 w-5 text-[#07545A]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-[#102A35]">Triage Ready to Analyze</h3>
            <p className="text-[11px] text-[#52656B] max-w-sm mx-auto leading-relaxed">
              Click &quot;Run Triage&quot; above to deduce likely root causes, detect duplicate issues in this campaign, evaluate friction, and generate a GitHub/Linear ticket.
            </p>
          </div>
          <button
            type="button"
            onClick={() => runTriage(feedback.id)}
            disabled={isRunningTriage}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#07545A] text-white hover:bg-[#087C80] shadow-xs cursor-pointer transition-all"
          >
            <FileSearch className="h-3.5 w-3.5" />
            <span>Generate Triage Report</span>
          </button>
        </div>
      ) : (
        /* Triage Analysis Results */
        <div className="space-y-5">
          {/* Engine & Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] text-xs">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${triage.engine_metadata?.is_live_llm ? 'bg-[#0E7C57] animate-pulse' : 'bg-[#9A4200]'}`} />
              <span className="font-bold text-[#102A35]">
                {triage.engine_metadata?.is_live_llm ? 'TryLo Diagnostic Engine' : (triage.engine_metadata?.provider || 'Local Diagnostic Engine')}
              </span>
              {triage.engine_metadata?.fallback_used && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#9A4200] border border-[#FDE68A]">
                  Heuristic Fallback
                </span>
              )}
            </div>
            {triage.gemini_hypotheses && (
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                  {triage.gemini_hypotheses.suggested_priority} • {triage.gemini_hypotheses.bug_category}
                </span>
                <span className="text-[11px] font-semibold text-[#52656B]">
                  {Math.round(triage.gemini_hypotheses.confidence_score * 100)}% Confidence
                </span>
              </div>
            )}
          </div>

          {/* Top Metric Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Fix Complexity */}
            <div className="p-3.5 rounded-2xl bg-[#FDFCFA] border border-[#DCE7E3] space-y-1">
              <div className="flex items-center space-x-1.5 text-[#52656B] text-[11px] font-semibold">
                <Wrench className="h-3.5 w-3.5" />
                <span>Estimated Fix Complexity</span>
              </div>
              <div className="pt-0.5">
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${getComplexityColor(triage.fix_complexity)}`}>
                  {triage.fix_complexity}
                </span>
              </div>
            </div>

            {/* Friction Score */}
            <div className="p-3.5 rounded-2xl bg-[#FDFCFA] border border-[#DCE7E3] space-y-1">
              <div className="flex items-center space-x-1.5 text-[#52656B] text-[11px] font-semibold">
                <Gauge className="h-3.5 w-3.5" />
                <span>User Friction Score</span>
              </div>
              <div className="flex items-center space-x-2 pt-0.5">
                <span className={`text-base font-extrabold ${getFrictionColor(triage.friction_score).text}`}>
                  {triage.friction_score} / 10
                </span>
                <div className="flex-1 h-2 bg-[#EFEFE5] rounded-full overflow-hidden">
                  <div
                    className={`h-full ${getFrictionColor(triage.friction_score).bg}`}
                    style={{ width: `${triage.friction_score * 10}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Tester Sentiment */}
            <div className="p-3.5 rounded-2xl bg-[#FDFCFA] border border-[#DCE7E3] space-y-1">
              <div className="flex items-center space-x-1.5 text-[#52656B] text-[11px] font-semibold">
                <span>Tester Sentiment</span>
              </div>
              <div className="flex items-center space-x-1.5 pt-0.5">
                {getSentimentIcon(triage.sentiment_label)}
                <span className="text-xs font-bold text-[#102A35] capitalize">
                  {triage.sentiment_label}
                </span>
              </div>
            </div>
          </div>

          {/* Suspected Root Cause & Tags */}
          <div className="p-4 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] space-y-2">
            <span className="text-[10px] font-bold text-[#52656B] uppercase tracking-wider block">
              Suspected Root Cause Hypothesis
            </span>
            <p className="text-xs sm:text-sm font-semibold text-[#102A35] leading-relaxed">
              {triage.root_cause_hypothesis}
            </p>

            {/* Technical Tags */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Tag className="h-3 w-3 text-[#52656B]" />
              {triage.technical_tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-white border border-[#DCE7E3] text-[#07545A]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Actionable Code Fix Suggestion */}
          <div className="p-4 rounded-2xl bg-[#EBF7F5] border border-[#BCE1DA] space-y-1.5">
            <div className="flex items-center space-x-1.5 text-[#07545A] font-bold text-xs">
              <Wrench className="h-3.5 w-3.5 text-[#07545A]" />
              <span>Architectural Fix Recommendation</span>
            </div>
            <p className="text-xs text-[#102A35] leading-relaxed">
              {triage.suggested_fix}
            </p>
          </div>

          {/* Gemini Hypotheses & Evidence */}
          {triage.gemini_hypotheses && triage.gemini_hypotheses.root_cause_hypotheses.length > 1 && (
            <div className="p-4 rounded-2xl bg-white border border-[#DCE7E3] space-y-2">
              <span className="text-[10px] font-bold text-[#52656B] uppercase tracking-wider block">
                Secondary Root Cause Hypotheses
              </span>
              <ul className="list-disc pl-4 space-y-1 text-xs text-[#52656B]">
                {triage.gemini_hypotheses.root_cause_hypotheses.slice(1).map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          {triage.gemini_hypotheses && triage.gemini_hypotheses.supporting_evidence.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#FDFCFA] border border-[#DCE7E3] space-y-2">
              <span className="text-[10px] font-bold text-[#52656B] uppercase tracking-wider block">
                Tester Citations &amp; Supporting Evidence
              </span>
              <ul className="space-y-1 text-xs text-[#52656B]">
                {triage.gemini_hypotheses.supporting_evidence.map((ev, i) => (
                  <li key={i} className="italic text-[#102A35] bg-white p-2 rounded-lg border border-[#EFEFE5]">
                    &ldquo;{ev}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          )}

          {triage.gemini_hypotheses && triage.gemini_hypotheses.recommended_debugging_steps.length > 0 && (
            <div className="p-4 rounded-2xl bg-white border border-[#DCE7E3] space-y-2">
              <span className="text-[10px] font-bold text-[#52656B] uppercase tracking-wider block">
                Recommended Debugging Checklist
              </span>
              <ul className="space-y-1.5 text-xs text-[#52656B]">
                {triage.gemini_hypotheses.recommended_debugging_steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded bg-[#D7EFEB] text-[#07545A] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="text-[#102A35]">{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {triage.gemini_hypotheses?.uncertainty_notes && (
            <div className="p-3 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[11px] text-[#9A4200] flex items-start gap-2">
              <span className="font-bold shrink-0">Note:</span>
              <span>{triage.gemini_hypotheses.uncertainty_notes}</span>
            </div>
          )}

          {/* Duplicate Detection Section */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#102A35]">
                Semantic Duplicate Correlation ({triage.potential_duplicates.length})
              </span>
              <span className="text-[10px] text-[#52656B]">
                Scanned across {feedback.campaign_title}
              </span>
            </div>

            {triage.potential_duplicates.length === 0 ? (
              <div className="p-3 bg-[#FDFCFA] rounded-xl border border-[#DCE7E3] text-xs text-[#52656B] flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-[#0E7C57]" />
                <span>Zero duplicate reports detected. This appears to be a unique issue submission.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {triage.potential_duplicates.map((dup) => (
                  <div
                    key={dup.id}
                    className="p-3 rounded-xl bg-[#FDFCFA] border border-[#DCE7E3] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:border-[#087C80]/50 transition-colors"
                  >
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#9A4200] border border-[#FDE68A]">
                          {dup.similarity_score}% Similar
                        </span>
                        {dup.severity && (
                          <span className="text-[10px] uppercase font-semibold text-[#52656B]">
                            {dup.severity}
                          </span>
                        )}
                        <span className="text-[11px] text-[#52656B]">
                          by {dup.tester_name}
                        </span>
                      </div>
                      <h4 className="text-xs font-semibold text-[#102A35] truncate">{dup.title}</h4>
                    </div>

                    <Link
                      to={`/founder/feedback/${dup.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1 px-3 py-1 rounded-lg text-[11px] font-semibold bg-white border border-[#DCE7E3] text-[#07545A] hover:bg-[#EFEFE5] transition-colors shrink-0"
                    >
                      <span>View Related Issue</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 1-Click Developer Ticket Section */}
          <div className="pt-3 border-t border-[#DCE7E3] space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-[#102A35] block">
                  Export Developer Issue Ticket
                </span>
                <span className="text-[10px] text-[#52656B]">
                  Formatted markdown ready to paste directly into GitHub Issues, Linear, or Jira.
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowRawTicket((prev) => !prev)}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#EFEFE5] hover:bg-[#DCE7E3] text-[#102A35] transition-colors cursor-pointer inline-flex items-center space-x-1"
                >
                  <span>{showRawTicket ? 'Hide Preview' : 'Preview Ticket'}</span>
                  {showRawTicket ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>

                <button
                  type="button"
                  onClick={handleCopyTicket}
                  className="px-3.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#07545A] hover:bg-[#087C80] text-white transition-colors cursor-pointer inline-flex items-center space-x-1.5 shadow-xs"
                >
                  {copiedTicket ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#D7EFEB]" />
                      <span>Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Markdown</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Collapsible Markdown Preview */}
            {showRawTicket && (
              <pre className="p-4 bg-[#102A35] text-white rounded-xl text-[11px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap max-h-64 border border-[#07545A]">
                {triage.dev_ticket_markdown}
              </pre>
            )}
          </div>

          {/* Autonomous E2E Reproduction Code Generator */}
          <div className="pt-3 border-t border-[#DCE7E3] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-[#102A35] flex items-center gap-1.5">
                    <Terminal className="h-3.5 w-3.5 text-[#07545A]" />
                    <span>Autonomous E2E Reproduction Script</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                    Playwright &amp; Cypress
                  </span>
                </div>
                <p className="text-[10px] text-[#52656B]">
                  Generates runnable browser automation tests to replicate this defect locally in headless Chrome.
                </p>
              </div>

              {/* Framework Toggle & Generate Button */}
              <div className="flex items-center space-x-2 shrink-0">
                <div className="inline-flex rounded-lg border border-[#DCE7E3] p-0.5 bg-[#FDFCFA]">
                  <button
                    type="button"
                    onClick={() => handleGenerateE2e('playwright')}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                      selectedFramework === 'playwright'
                        ? 'bg-[#07545A] text-white shadow-2xs'
                        : 'text-[#52656B] hover:text-[#102A35]'
                    }`}
                  >
                    Playwright
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateE2e('cypress')}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                      selectedFramework === 'cypress'
                        ? 'bg-[#07545A] text-white shadow-2xs'
                        : 'text-[#52656B] hover:text-[#102A35]'
                    }`}
                  >
                    Cypress
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleGenerateE2e(selectedFramework)}
                  disabled={isGeneratingE2e}
                  className="px-3.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#102A35] hover:bg-[#07545A] text-white transition-colors cursor-pointer inline-flex items-center space-x-1.5 shadow-xs disabled:opacity-50"
                >
                  {isGeneratingE2e ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin text-[#D7EFEB]" />
                      <span>Generating Script...</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 text-[#D7EFEB] fill-[#D7EFEB]" />
                      <span>{e2eData ? 'Regenerate Script' : 'Generate Test Code'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Generated E2E Script Box */}
            {e2eData && showE2eSection && (
              <div className="rounded-2xl bg-[#102A35] border border-[#07545A] p-4 space-y-3 shadow-inner">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#07545A]">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-[#0E7C57]"></span>
                    <span className="text-xs font-mono font-bold text-white">
                      {e2eData.filename}
                    </span>
                    <span className="text-[10px] text-[#7E939B] font-mono">
                      ({e2eData.framework.toUpperCase()})
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="px-3 py-1 rounded-md text-[11px] font-semibold bg-[#07545A] hover:bg-[#087C80] text-white transition-colors cursor-pointer inline-flex items-center space-x-1.5"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3 w-3 text-[#D7EFEB]" />
                          <span className="text-[#D7EFEB]">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-[#D7EFEB]" />
                          <span>Copy Script</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadCode}
                      className="px-3 py-1 rounded-md text-[11px] font-semibold bg-[#07545A] hover:bg-[#087C80] text-white transition-colors cursor-pointer inline-flex items-center space-x-1.5"
                    >
                      <Download className="h-3 w-3 text-[#D7EFEB]" />
                      <span>Download File</span>
                    </button>
                  </div>
                </div>

                {/* Code Block */}
                <pre className="text-[11px] font-mono text-[#D7EFEB] leading-relaxed overflow-x-auto max-h-72 p-2.5 bg-black/25 rounded-xl select-all">
                  <code>{e2eData.test_script_code}</code>
                </pre>

                {/* Execution CLI Command */}
                <div className="p-2.5 rounded-xl bg-black/25 border border-[#07545A] space-y-1">
                  <span className="text-[10px] font-bold text-[#7E939B] uppercase tracking-wider block">
                    Execution Command
                  </span>
                  <div className="flex items-center justify-between font-mono text-xs text-white">
                    <code>{e2eData.cli_command}</code>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(e2eData.cli_command)}
                      className="text-[10px] text-[#D7EFEB] hover:text-white transition-colors cursor-pointer underline ml-2"
                    >
                      copy cmd
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 1-Click Git Diff Patch & Terminal Quick-Fix */}
          {triage?.git_diff_patch && (
            <div className="pt-3 border-t border-[#DCE7E3] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-[#102A35] flex items-center gap-1.5">
                      <Terminal className="h-3.5 w-3.5 text-[#07545A]" />
                      <span>Unified Git Diff Patch (.patch)</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                      1-Click Hotfix
                    </span>
                  </div>
                  <p className="text-[10px] text-[#52656B]">
                    Production unified diff ready to apply locally to your source tree using <code className="font-mono bg-[#EFEFE5] px-1 py-0.5 rounded">git apply</code>.
                  </p>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadPatch}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#07545A] hover:bg-[#087C80] text-white transition-all cursor-pointer inline-flex items-center space-x-1.5 shadow-xs"
                  >
                    <Download className="h-3 w-3" />
                    <span>Download .patch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(triage.git_diff_patch || '');
                      setCopiedPatchDiff(true);
                      setTimeout(() => setCopiedPatchDiff(false), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white hover:bg-[#F6F5ED] text-[#102A35] border border-[#DCE7E3] transition-colors cursor-pointer inline-flex items-center space-x-1"
                  >
                    {copiedPatchDiff ? (
                      <>
                        <Check className="h-3 w-3 text-[#0E7C57]" />
                        <span className="text-[#0E7C57] font-bold">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 text-[#52656B]" />
                        <span>Copy Patch</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Terminal Quick-Fix Command Bar */}
              <div className="p-3 rounded-2xl bg-[#102A35] border border-[#07545A] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-[#0E7C57]"></span>
                    <span className="text-[10px] font-bold text-[#7E939B] uppercase tracking-wider">
                      Terminal Hotfix Command
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(patchApplyCommand);
                      setCopiedPatchCmd(true);
                      setTimeout(() => setCopiedPatchCmd(false), 2000);
                    }}
                    className="text-[10px] font-mono text-[#D7EFEB] hover:text-white transition-colors cursor-pointer inline-flex items-center space-x-1"
                  >
                    {copiedPatchCmd ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>Copied command!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Terminal Command</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="font-mono text-xs text-white bg-black/25 p-2.5 rounded-xl border border-[#07545A] overflow-x-auto select-all">
                  <code>{patchApplyCommand}</code>
                </div>

                {/* Diff Viewer with Line Highlighting */}
                <div className="mt-2 pt-2 border-t border-[#07545A]">
                  <span className="text-[10px] text-[#7E939B] block mb-1">
                    Patch Preview:
                  </span>
                  <pre className="text-[11px] font-mono leading-relaxed overflow-x-auto max-h-56 p-2.5 bg-black/25 rounded-xl text-[#D7EFEB]">
                    {(triage.git_diff_patch || '').split('\n').map((line: string, idx: number) => {
                      const isAdded = line.startsWith('+') && !line.startsWith('+++');
                      const isRemoved = line.startsWith('-') && !line.startsWith('---');
                      const isHeader = line.startsWith('@@') || line.startsWith('---') || line.startsWith('+++');

                      return (
                        <div
                          key={idx}
                          className={
                            isAdded
                              ? 'text-[#E6F7F0] bg-[#0E7C57]/30 -mx-2.5 px-2.5'
                              : isRemoved
                              ? 'text-[#FEE2E2] bg-[#B91C1C]/30 -mx-2.5 px-2.5'
                              : isHeader
                              ? 'text-[#D7EFEB] font-semibold'
                              : 'text-[#DCE7E3]'
                          }
                        >
                          {line || ' '}
                        </div>
                      );
                    })}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
};

