import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Send,
  Edit3,
  Eye,
  ExternalLink,
  Gift,
  Coins,
  Users,
  Cpu,
  Lock,
  Wand2,
  RotateCcw,
  ArrowRight,
  Building2,
} from 'lucide-react';
import type { Startup } from '../../api/startups';
import type { AiCampaignOnboardingResponse } from '../../api/campaigns';
import { useAiOnboardCampaign, usePublishCampaign } from '../../context/useCampaigns';

interface AiCampaignOnboardingPanelProps {
  startups: Startup[];
  defaultStartupId?: string;
  defaultStartupName?: string;
  onSwitchToManual?: () => void;
}

const PROMPT_TEMPLATES = [
  {
    label: 'SaaS + Pro Perk',
    prompt:
      'Launch a usability beta for our B2B SaaS workflow dashboard. Required skills: UI/UX Feedback, QA Testing, React. Perks: Free 1-year Pro subscription license + Early Adopter badge. Target 25 intermediate testers on Web Browser for 2 weeks.',
  },
  {
    label: 'Fintech + Cash Bounty',
    prompt:
      'Test our new UPI expense tracker and automated invoice reconciliation flow. Required skills: Fintech Testing, QA Testing, Security Audit. Reward: ₹500 per verified tester. Need 20 testers in India on Android and Web Browser.',
  },
  {
    label: 'Mobile App + Gift Voucher',
    prompt:
      'Beta test our iOS & Android fitness habit tracker onboarding, daily workout logging, and push notifications. Required skills: Mobile App Testing, UI/UX Feedback. Perks: 6 months free Premium + ₹1000 Amazon gift voucher for top bug reports. Max 30 beginner-friendly testers.',
  },
  {
    label: 'Developer API + Credits',
    prompt:
      'Audit our REST API key portal, quickstart curl examples, and webhook error handling. Required skills: API Testing, Python, JavaScript/TypeScript. Perks: $100 platform API credits + founder shoutout. Need 15 advanced developers on Mac or Linux.',
  },
];

const PROMPT_SNIPPETS = [
  { label: '+ Required Skills', text: ' Required skills: UI/UX Feedback, QA Testing, Security Audit.' },
  { label: '+ Perk Reward', text: ' Perks: 1-year free Pro subscription & Early Adopter badge.' },
  { label: '+ Cash Bounty', text: ' Reward: $25 bounty per verified tester.' },
  { label: '+ Tester Capacity', text: ' Looking for 25 intermediate testers.' },
  { label: '+ Mobile & Web', text: ' Devices: Web Browser, iOS, Android.' },
];

export const AiCampaignOnboardingPanel: React.FC<AiCampaignOnboardingPanelProps> = ({
  startups,
  defaultStartupId,
  defaultStartupName,
  onSwitchToManual,
}) => {
  const [selectedStartupId, setSelectedStartupId] = useState<string>(
    () => defaultStartupId || startups[0]?.id || ''
  );
  const [customStartupName, setCustomStartupName] = useState<string>(defaultStartupName || '');
  const [prompt, setPrompt] = useState<string>('');
  const [productUrl, setProductUrl] = useState<string>('');
  const [rewardPreference, setRewardPreference] = useState<'auto' | 'monetary' | 'perk' | 'unpaid'>('auto');
  const [autoPublish, setAutoPublish] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiCampaignOnboardingResponse | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  const aiOnboardMutation = useAiOnboardCampaign();
  const publishMutation = usePublishCampaign();

  const effectiveStartupId = selectedStartupId || startups[0]?.id || '';
  const activeStartup = startups.find((s) => s.id === effectiveStartupId);

  const handleAppendSnippet = (snippet: string) => {
    setPrompt((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return snippet.trim();
      return `${trimmed}${snippet}`;
    });
  };

  const handleCreateWithAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setPublishNotice(null);

    if (prompt.trim().length < 10) {
      setErrorMsg('Please describe your campaign, required skills, and perks in at least 10 characters.');
      return;
    }

    try {
      const res = await aiOnboardMutation.mutateAsync({
        prompt: prompt.trim(),
        startup_id: effectiveStartupId || null,
        startup_name: !effectiveStartupId && customStartupName.trim() ? customStartupName.trim() : null,
        product_url: productUrl.trim() || null,
        reward_preference: rewardPreference,
        auto_publish: autoPublish,
      });
      setResult(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create campaign with AI.';
      setErrorMsg(msg);
    }
  };

  const handlePublishCreatedDraft = async () => {
    if (!result) return;
    setErrorMsg(null);
    setPublishNotice(null);
    try {
      const updated = await publishMutation.mutateAsync(result.campaign.id);
      setResult({
        ...result,
        campaign: updated,
        published: true,
        auto_publish_notice: null,
      });
      setPublishNotice('Campaign is now live and open for beta tester discovery!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to publish campaign.';
      setErrorMsg(msg);
    }
  };

  const handleReset = () => {
    setResult(null);
    setErrorMsg(null);
    setPublishNotice(null);
    setPrompt('');
  };

  if (result) {
    const camp = result.campaign;
    const skills = camp.target_audience?.skills || [];
    const devices = camp.target_audience?.devices || [];

    return (
      <div className="space-y-6 animate-in fade-in duration-300" id="ai-onboarding-success-view">
        {/* Celebration Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-[#07545A] via-[#0F353E] to-[#102A35] text-white p-6 sm:p-8 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-200 border border-emerald-400/30">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Campaign Created in Your Account</span>
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                    camp.status === 'published'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                  }`}
                >
                  {camp.status}
                </span>
                <span className="text-[11px] text-teal-200">{result.engine_used}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{camp.title}</h2>
              <p className="text-xs sm:text-sm text-teal-100">{camp.summary}</p>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="shrink-0 inline-flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Onboard Another</span>
            </button>
          </div>

          {result.startup_created && (
            <div className="p-3 rounded-2xl bg-white/10 border border-white/15 text-xs text-teal-50 flex items-center space-x-2">
              <Building2 className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>
                We also set up your startup workspace <strong className="text-white">{result.startup_name}</strong>{' '}
                automatically so your campaign is ready right away.
              </span>
            </div>
          )}

          {result.auto_publish_notice && (
            <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-300/40 text-xs text-amber-100 flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{result.auto_publish_notice}</span>
            </div>
          )}

          {publishNotice && (
            <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-300/40 text-xs text-emerald-100 flex items-center space-x-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>{publishNotice}</span>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* AI Configuration Breakdown */}
        <div className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-7 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE7E3]">
            <div>
              <h3 className="text-base font-bold text-[#102A35]">What TryLo AI Configured For You</h3>
              <p className="text-xs text-[#52656B]">
                Saved under <span className="font-semibold text-[#102A35]">{result.startup_name}</span> &bull; slug:{' '}
                <span className="font-mono">{camp.slug}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {camp.reward_type === 'monetary' && (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#E6F7F0] text-[#0E7C57] border border-[#B6EDD5]">
                  <Coins className="h-3.5 w-3.5" />
                  <span>
                    {camp.reward_currency || 'USD'} {camp.reward_amount} / tester
                  </span>
                </span>
              )}
              {camp.reward_type === 'perk' && (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                  <Gift className="h-3.5 w-3.5" />
                  <span>Perk: {camp.reward_description}</span>
                </span>
              )}
              {camp.reward_type === 'unpaid' && (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EFEFE5] text-[#52656B] border border-[#DCE7E3]">
                  <span>Early-Access Volunteer Beta</span>
                </span>
              )}
            </div>
          </div>

          {/* Summary notes */}
          {result.ai_summary_notes.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {result.ai_summary_notes.map((note, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] text-xs text-[#102A35] flex items-start space-x-2"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#087C80] shrink-0 mt-0.5" />
                  <span>{note}</span>
                </div>
              ))}
            </div>
          )}

          {/* Skills & Devices */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#102A35] uppercase tracking-wider flex items-center space-x-1.5">
                <Cpu className="h-3.5 w-3.5 text-[#087C80]" />
                <span>Required Tester Skills</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[#102A35] uppercase tracking-wider flex items-center space-x-1.5">
                <Users className="h-3.5 w-3.5 text-[#087C80]" />
                <span>Target Devices &amp; Capacity</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#52656B]">
                {devices.map((d) => (
                  <span
                    key={d}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#EFEFE5] text-[#102A35] border border-[#DCE7E3]"
                  >
                    {d}
                  </span>
                ))}
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white text-[#102A35] border border-[#DCE7E3]">
                  Max {camp.max_testers || 25} testers &bull; {camp.target_audience?.experience_level || 'Intermediate'}
                </span>
              </div>
            </div>
          </div>

          {/* Testing Tasks */}
          <div className="space-y-2 pt-3 border-t border-[#DCE7E3]">
            <h4 className="text-xs font-bold text-[#102A35] uppercase tracking-wider">
              Generated Testing Tasks ({camp.testing_tasks?.length || 0})
            </h4>
            <div className="space-y-2">
              {(camp.testing_tasks || []).map((t, idx) => (
                <div
                  key={t.id || idx}
                  className="p-3.5 rounded-2xl bg-[#F6F5ED] border border-[#DCE7E3] flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-semibold text-[#102A35]">
                      {idx + 1}. {t.title}
                    </div>
                    {t.description && <p className="text-xs text-[#52656B]">{t.description}</p>}
                  </div>
                  {t.is_required && (
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      Required
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Private Access Notice */}
          <div className="p-3.5 rounded-2xl bg-[#E6F7F0] border border-[#B6EDD5] text-xs text-[#0E7C57] flex items-start space-x-2">
            <Lock className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              <strong>Protected Access Instructions generated:</strong> Only testers you accept will see your sandbox
              access details. You can customize them anytime before or after publishing.
            </span>
          </div>

          {/* Next Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#DCE7E3]">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/founder/campaigns/${camp.id}`}
                id="ai-onboard-view-campaign-btn"
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-[#07545A] hover:bg-[#087C80] text-white shadow-xs transition-all"
              >
                <span>Open Campaign Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to={`/founder/campaigns/${camp.id}/edit`}
                id="ai-onboard-edit-campaign-btn"
                className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-white hover:bg-[#F6F5ED] text-[#102A35] border border-[#DCE7E3] transition-colors"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#087C80]" />
                <span>Fine-Tune in Wizard</span>
              </Link>
            </div>

            <div className="flex items-center gap-2">
              {camp.status === 'draft' && (
                <button
                  type="button"
                  id="ai-onboard-publish-now-btn"
                  onClick={handlePublishCreatedDraft}
                  disabled={publishMutation.isPending}
                  className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-[#0E7C57] hover:bg-[#07545A] text-white shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {publishMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{publishMutation.isPending ? 'Publishing...' : 'Publish Live Now'}</span>
                </button>
              )}

              {camp.status === 'published' && (
                <Link
                  to={`/campaigns/p/${camp.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-[#E6F7F0] hover:bg-[#d0f3e3] text-[#0E7C57] border border-[#B6EDD5] transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View Public Page</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleCreateWithAi} className="space-y-6 animate-in fade-in duration-300">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#07545A] via-[#0F353E] to-[#102A35] text-white p-6 sm:p-7 shadow-md space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
            <Sparkles className="h-3 w-3" />
            <span>AI-Based Campaign Onboarding</span>
          </span>
          {onSwitchToManual && (
            <button
              type="button"
              onClick={onSwitchToManual}
              className="text-xs font-semibold text-teal-200 hover:text-white underline cursor-pointer"
            >
              Switch to Manual 5-Step Wizard
            </button>
          )}
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
          Describe your campaign in plain English — AI builds &amp; saves it to your account.
        </h2>
        <p className="text-xs sm:text-sm text-teal-100 max-w-2xl">
          Mention what your product does, the tester skills you need, perks or bounties, and target devices. TryLo AI
          automatically configures tasks, screening questions, audience targeting, and saves the campaign directly into
          your founder workspace.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start justify-between gap-3">
          <div className="flex items-start space-x-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-bold text-rose-700 hover:text-rose-900"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-8 space-y-6 shadow-sm">
        {/* Startup Selector or Auto-Create */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {startups.length > 0 ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#102A35] uppercase tracking-wider">
                Create Campaign Under Startup
              </label>
              <select
                value={effectiveStartupId}
                onChange={(e) => setSelectedStartupId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE7E3] text-[#102A35] text-xs sm:text-sm focus:outline-none focus:border-[#087C80] focus:ring-2 focus:ring-[#087C80]/15"
              >
                {startups.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.slug})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#102A35] uppercase tracking-wider">
                Startup / Product Name <span className="text-[#52656B] font-normal">(Auto-created if new)</span>
              </label>
              <input
                type="text"
                value={customStartupName}
                onChange={(e) => setCustomStartupName(e.target.value)}
                placeholder="e.g. FlowPay, NutriBox (or leave blank to infer)"
                maxLength={150}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE7E3] text-[#102A35] text-xs sm:text-sm focus:outline-none focus:border-[#087C80] focus:ring-2 focus:ring-[#087C80]/15"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#102A35] uppercase tracking-wider">
              Product / Staging URL <span className="text-[#52656B] font-normal">(Optional)</span>
            </label>
            <input
              type="url"
              value={productUrl}
              onChange={(e) => setProductUrl(e.target.value)}
              placeholder={activeStartup?.website_url || 'https://app.yourstartup.com'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE7E3] text-[#102A35] text-xs sm:text-sm focus:outline-none focus:border-[#087C80] focus:ring-2 focus:ring-[#087C80]/15"
            />
          </div>
        </div>

        {/* Main Prompt Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="ai-onboard-prompt" className="block text-xs font-semibold text-[#102A35] uppercase tracking-wider">
              Campaign Onboarding Prompt <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] text-[#52656B]">Include goals, skills, perks/bounty &amp; devices</span>
          </div>
          <textarea
            id="ai-onboard-prompt"
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Example: We are launching a SaaS analytics web app and want 25 testers to test onboarding, dashboard filtering, and CSV exports. Required skills: UI/UX Feedback, QA Testing, React. Perks: 1 year free Pro plan + Early Adopter badge. Target Web Browser and Mac testers."
            className="w-full px-4 py-3 rounded-2xl bg-white border border-[#DCE7E3] text-[#102A35] text-xs sm:text-sm leading-relaxed focus:outline-none focus:border-[#087C80] focus:ring-2 focus:ring-[#087C80]/15"
          />

          {/* Quick Add Snippets */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-semibold text-[#52656B] mr-1">Quick append:</span>
            {PROMPT_SNIPPETS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => handleAppendSnippet(s.text)}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F6F5ED] hover:bg-[#D7EFEB] text-[#07545A] border border-[#DCE7E3] transition-colors cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Starter Templates */}
        <div className="space-y-2 pt-2 border-t border-[#DCE7E3]">
          <span className="text-[11px] font-bold text-[#52656B] uppercase tracking-wider block">
            Or try a 1-click prompt example:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PROMPT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => setPrompt(tpl.prompt)}
                className="p-3 rounded-2xl bg-[#F6F5ED] hover:bg-[#D7EFEB]/60 border border-[#DCE7E3] text-left transition-colors cursor-pointer space-y-1"
              >
                <span className="text-xs font-bold text-[#07545A] flex items-center space-x-1.5">
                  <Wand2 className="h-3 w-3" />
                  <span>{tpl.label}</span>
                </span>
                <p className="text-[11px] text-[#52656B] line-clamp-2">{tpl.prompt}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Reward Preference & Publish Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#DCE7E3]">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#102A35] uppercase tracking-wider">
              Reward / Perk Preference
            </label>
            <select
              value={rewardPreference}
              onChange={(e) => setRewardPreference(e.target.value as 'auto' | 'monetary' | 'perk' | 'unpaid')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE7E3] text-[#102A35] text-xs sm:text-sm focus:outline-none focus:border-[#087C80]"
            >
              <option value="auto">Auto-detect from prompt (Recommended)</option>
              <option value="perk">Perk / Pro License / Swag</option>
              <option value="monetary">Monetary Cash Bounty</option>
              <option value="unpaid">Unpaid / Volunteer Early Access</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#102A35] uppercase tracking-wider">
              After AI Creates Campaign
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAutoPublish(false)}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  !autoPublish
                    ? 'bg-[#D7EFEB] text-[#07545A] border-[#087C80]'
                    : 'bg-[#F6F5ED] text-[#52656B] border-[#DCE7E3]'
                }`}
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => setAutoPublish(true)}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  autoPublish
                    ? 'bg-[#E6F7F0] text-[#0E7C57] border-[#0E7C57]'
                    : 'bg-[#F6F5ED] text-[#52656B] border-[#DCE7E3]'
                }`}
              >
                Create &amp; Publish
              </button>
            </div>
          </div>
        </div>

        {/* Submit CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#DCE7E3]">
          <p className="text-[11px] text-[#52656B]">
            AI creates the full campaign in your account immediately — you can still edit any field afterward.
          </p>
          <button
            type="submit"
            id="ai-onboard-submit-btn"
            disabled={aiOnboardMutation.isPending || prompt.trim().length < 10}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-full text-xs sm:text-sm font-bold bg-[#07545A] hover:bg-[#087C80] text-white shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {aiOnboardMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-teal-200" />
                <span>Creating Campaign in Your Account...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-emerald-300" />
                <span>{autoPublish ? 'Create & Publish Campaign' : 'Create Campaign with AI'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};
