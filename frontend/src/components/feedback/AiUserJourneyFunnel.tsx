/**
 * TryLo User Journey Funnel & Drop-Off Analysis Component
 * Displays a connected telemetry pipeline reconstructing tester progression across:
 * Discovery -> Auth -> Onboarding -> Core Workflow -> Monetization & Checkout.
 */

import React, { useState } from 'react';
import {
  Compass,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Activity,
  Wrench,
  Users,
  Layers,
} from 'lucide-react';
import { useUserJourneyFunnel } from '../../context/useFeedback';
import type { UserJourneyStageItem } from '../../api/feedback';

interface AiUserJourneyFunnelProps {
  campaignId?: string;
}

export const AiUserJourneyFunnel: React.FC<AiUserJourneyFunnelProps> = ({ campaignId }) => {
  const { data: funnel, isLoading, isError } = useUserJourneyFunnel(campaignId);
  const [expandedStageId, setExpandedStageId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="rounded-3xl bg-white border border-[#DCE7E3] p-6 text-center space-y-2 animate-pulse shadow-xs">
        <div className="h-4 w-48 bg-[#EFEFE5] rounded-full mx-auto" />
        <div className="h-3 w-72 bg-[#FAF9F5] rounded-full mx-auto" />
      </div>
    );
  }

  if (isError || !funnel) return null;

  const getStatusBadge = (status: UserJourneyStageItem['status']) => {
    switch (status) {
      case 'healthy':
        return {
          bg: 'bg-[#D7EFEB] text-[#07545A] border-[#BCE1DA]',
          label: 'Healthy Stage',
          icon: <CheckCircle2 className="h-3 w-3 text-[#07545A]" />,
        };
      case 'warning':
        return {
          bg: 'bg-white text-[#9A4200] border-[#9A4200]/35',
          label: 'Friction Warning',
          icon: <AlertTriangle className="h-3 w-3 text-[#9A4200]" />,
        };
      case 'critical_bottleneck':
        return {
          bg: 'bg-white text-[#B91C1C] border-[#B91C1C]/35',
          label: 'Critical Bottleneck',
          icon: <ShieldAlert className="h-3 w-3 text-[#B91C1C]" />,
        };
    }
  };

  const getProgressBarColor = (status: UserJourneyStageItem['status']) => {
    switch (status) {
      case 'healthy':
        return 'bg-[#087C80]';
      case 'warning':
        return 'bg-[#9A4200]';
      case 'critical_bottleneck':
        return 'bg-[#B91C1C]';
    }
  };

  const hasBottleneck = funnel.stages.some((s) => s.drop_off_percentage > 0);

  return (
    <div className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-8 space-y-6 shadow-xs">
      {/* Funnel Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DCE7E3]">
        <div className="flex items-start space-x-3.5">
          <div className="p-3 rounded-2xl bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA] shrink-0 mt-0.5">
            <Compass className="h-6 w-6 text-[#07545A]" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#102A35]">
                User Journey Funnel &amp; Drop-Off Analysis
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                Live Data
              </span>
            </div>
            <p className="text-xs text-[#52656B] max-w-2xl leading-relaxed">
              Maps unresolved campaign defects across sequential user journey stages to pinpoint where participants encounter friction.
            </p>
          </div>
        </div>

        {/* Funnel Efficiency Score Pill */}
        <div className="flex items-center space-x-3 shrink-0 self-start sm:self-auto bg-[#FAF9F5] border border-[#DCE7E3] rounded-2xl p-3">
          <div className="text-right">
            <span className="text-[10px] font-bold text-[#52656B] uppercase tracking-wider block">
              Stage Health Avg
            </span>
            <span className="text-lg font-black text-[#102A35]">
              {funnel.overall_funnel_efficiency_score}%
            </span>
          </div>
          <div className="h-8 w-px bg-[#DCE7E3]" />
          <div className="text-left">
            <span className="text-[10px] font-bold text-[#52656B] uppercase tracking-wider block">
              Testers in Scope
            </span>
            <span className="text-sm font-bold text-[#07545A] flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              <span>{funnel.total_testers_evaluated}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Bottleneck Callout */}
      <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start space-x-3">
          <span
            className={`p-2 rounded-xl border shrink-0 mt-0.5 ${
              hasBottleneck
                ? 'bg-white border-[#9A4200]/35 text-[#9A4200]'
                : 'bg-[#D7EFEB] border-[#BCE1DA] text-[#07545A]'
            }`}
          >
            <Activity className="h-4 w-4" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-[#102A35]">
                Primary Drop-Off Focus:
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                  hasBottleneck
                    ? 'bg-white text-[#9A4200] border-[#9A4200]/35'
                    : 'bg-[#D7EFEB] text-[#07545A] border-[#BCE1DA]'
                }`}
              >
                {funnel.critical_drop_off_stage}
              </span>
            </div>
            <p className="text-xs text-[#52656B] leading-relaxed">
              {funnel.executive_funnel_takeaway}
            </p>
          </div>
        </div>
      </div>

      {/* Connected Visual Pipeline Flow */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-[#102A35] uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#07545A]" />
            <span>Journey Milestones</span>
          </h4>
          <span className="text-[11px] text-[#52656B]">Click any stage to inspect reported defects &amp; recommendations</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {funnel.stages.map((stage) => {
            const isExpanded = expandedStageId === stage.stage_id;
            const badge = getStatusBadge(stage.status);
            const progressColor = getProgressBarColor(stage.status);

            return (
              <div
                key={stage.stage_id}
                onClick={() => setExpandedStageId(isExpanded ? null : stage.stage_id)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  isExpanded
                    ? 'bg-white border-[#087C80] shadow-xs ring-1 ring-[#087C80]/20'
                    : 'bg-[#FAF9F5] hover:bg-white border-[#DCE7E3] hover:border-[#BCE1DA]'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Top indicator & order */}
                  <div className="flex items-center justify-between gap-1">
                    <span className="w-5 h-5 rounded-md bg-[#07545A] text-white text-[10px] font-black flex items-center justify-center shrink-0">
                      {stage.order}
                    </span>
                    <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${badge.bg}`}>
                      {badge.icon}
                      <span>{stage.pass_rate_percentage}% Pass</span>
                    </span>
                  </div>

                  {/* Stage Name */}
                  <h5 className="text-xs font-bold text-[#102A35] line-clamp-1">
                    {stage.stage_name}
                  </h5>

                  {/* Pass Rate Bar */}
                  <div className="space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-[#DCE7E3] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
                        style={{ width: `${stage.pass_rate_percentage}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#52656B]">
                      <span>{stage.testers_reached} reached</span>
                      <span className={stage.drop_off_percentage > 20 ? 'font-bold text-[#B91C1C]' : ''}>
                        {stage.drop_off_percentage > 0 ? `-${stage.drop_off_percentage}% drop` : '0% drop'}
                      </span>
                    </div>
                  </div>

                  {/* Defect Count Pill */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-[#52656B]">Open Defects:</span>
                    <span className="px-1.5 py-0.2 rounded-md bg-white border border-[#DCE7E3] text-[10px] font-bold text-[#102A35]">
                      {stage.reported_defects_count}
                    </span>
                  </div>
                </div>

                <div className="pt-2.5 flex items-center justify-end text-[10px] font-semibold text-[#07545A]">
                  <span>{isExpanded ? 'Collapse' : 'Inspect'}</span>
                  {isExpanded ? <ChevronUp className="h-3 w-3 ml-0.5" /> : <ChevronDown className="h-3 w-3 ml-0.5" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expanded Stage Detail Drawer */}
      {expandedStageId && (() => {
        const stage = funnel.stages.find((s) => s.stage_id === expandedStageId);
        if (!stage) return null;
        const badge = getStatusBadge(stage.status);

        return (
          <div className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] space-y-3.5 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#DCE7E3]">
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-xs text-[#102A35]">
                  Stage Detail: {stage.stage_name}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.bg}`}>
                  {badge.label}
                </span>
              </div>
              <span className="text-xs text-[#52656B]">
                {stage.testers_reached} testers reached milestone ({stage.pass_rate_percentage}% pass rate)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Top Defect */}
              <div className="p-3.5 rounded-xl bg-white border border-[#DCE7E3] space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#52656B] block">
                  Top Open Friction Point
                </span>
                <p className="text-xs text-[#102A35] font-semibold leading-relaxed">
                  {stage.top_defect_headline || 'No open blocking defects filed in this stage.'}
                </p>
              </div>

              {/* Recommended Fix Action */}
              <div className="p-3.5 rounded-xl bg-[#D7EFEB]/40 border border-[#BCE1DA] space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#07545A] flex items-center gap-1">
                  <Wrench className="h-3 w-3 text-[#07545A]" />
                  <span>Recommended Fix Action</span>
                </span>
                <p className="text-xs text-[#102A35] font-medium leading-relaxed">
                  {stage.ai_recommendation}
                </p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
