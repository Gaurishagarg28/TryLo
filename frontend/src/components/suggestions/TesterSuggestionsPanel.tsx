import React, { useState } from 'react';
import {
  Lightbulb,
  Send,
  CheckCircle2,
  MessageSquare,
  Award,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  useCreateTesterSuggestion,
  useMyTesterSuggestions,
  useTesterSuggestionCampaigns,
} from '../../context/useSuggestions';
import type {
  SuggestionCategory,
  SuggestionImpact,
  SuggestionStatus,
} from '../../api/suggestions';

interface TesterSuggestionsPanelProps {
  initialCampaignId?: string;
}

const CATEGORY_OPTIONS: Array<{ value: SuggestionCategory; label: string }> = [
  { value: 'product_feature', label: 'Feature Idea' },
  { value: 'ux_improvement', label: 'UX & Flow' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'performance', label: 'Performance' },
  { value: 'pricing_growth', label: 'Pricing & Growth' },
  { value: 'other', label: 'Other' },
];

const IMPACT_OPTIONS: Array<{ value: SuggestionImpact; label: string }> = [
  { value: 'high', label: 'High Impact' },
  { value: 'medium', label: 'Medium Impact' },
  { value: 'nice_to_have', label: 'Nice to Have' },
];

const STATUS_LABELS: Record<SuggestionStatus, { label: string; dot: string }> = {
  submitted: { label: 'Submitted', dot: 'bg-[#087C80]' },
  under_review: { label: 'Under Review', dot: 'bg-[#9A4200]' },
  planned: { label: 'Planned', dot: 'bg-[#07545A]' },
  implemented: { label: 'Implemented', dot: 'bg-[#0E7C57]' },
  declined: { label: 'Declined', dot: 'bg-[#52656B]' },
};

export const TesterSuggestionsPanel: React.FC<TesterSuggestionsPanelProps> = ({
  initialCampaignId,
}) => {
  const { data: campaignOptions = [], isLoading: isLoadingCampaigns } =
    useTesterSuggestionCampaigns();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const { data: suggestionsData, isLoading: isLoadingList } =
    useMyTesterSuggestions(statusFilter);
  const createMutation = useCreateTesterSuggestion();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(initialCampaignId || '');
  const [category, setCategory] = useState<SuggestionCategory>('product_feature');
  const [impactLevel, setImpactLevel] = useState<SuggestionImpact>('high');
  const [title, setTitle] = useState('');
  const [suggestionBody, setSuggestionBody] = useState('');
  const [expectedBenefit, setExpectedBenefit] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const effectiveCampaignId =
    selectedCampaignId ||
    (initialCampaignId && campaignOptions.some((c) => c.campaign_id === initialCampaignId)
      ? initialCampaignId
      : campaignOptions[0]?.campaign_id || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!effectiveCampaignId) {
      setFormError('Please select a campaign to send your suggestion to.');
      return;
    }
    if (title.trim().length < 4) {
      setFormError('Suggestion title must be at least 4 characters.');
      return;
    }
    if (suggestionBody.trim().length < 10) {
      setFormError('Please describe your suggestion in at least 10 characters.');
      return;
    }

    try {
      await createMutation.mutateAsync({
        campaign_id: effectiveCampaignId,
        category,
        impact_level: impactLevel,
        title: title.trim(),
        suggestion_body: suggestionBody.trim(),
        expected_benefit: expectedBenefit.trim() || null,
      });
      setTitle('');
      setSuggestionBody('');
      setExpectedBenefit('');
      setFormSuccess('Suggestion sent directly to the campaign founder.');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit suggestion.');
    }
  };

  const items = suggestionsData?.items || [];
  const stats = suggestionsData?.stats;

  return (
    <div className="space-y-6">
      {/* Compose Suggestion Form Card */}
      <div className="bg-white rounded-3xl border border-[#DCE7E3] p-6 sm:p-7 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE7E3]">
          <div className="flex items-start space-x-3">
            <div className="p-2.5 rounded-2xl bg-[#D7EFEB] border border-[#BCE1DA] text-[#07545A] shrink-0">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#102A35]">
                Send a Product Suggestion to Founder
              </h2>
              <p className="text-xs text-[#52656B]">
                Share feature ideas, UX polish, onboarding improvements, or growth suggestions beyond bug reports.
              </p>
            </div>
          </div>

          {stats && (
            <div className="flex items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-[#FAF9F5] border border-[#DCE7E3] font-semibold text-[#102A35]">
                {stats.total} Sent
              </span>
              <span className="px-3 py-1 rounded-full bg-[#D7EFEB] border border-[#BCE1DA] font-semibold text-[#07545A]">
                {stats.planned + stats.implemented} Adopted
              </span>
            </div>
          )}
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-white border border-[#DCE7E3] text-xs text-[#B91C1C] flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {formSuccess && (
          <div className="p-3 rounded-xl bg-[#EBF7F5] border border-[#BCE1DA] text-xs text-[#07545A] font-medium flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0E7C57]" />
            <span>{formSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Campaign Select */}
            <div className="md:col-span-1 space-y-1">
              <label className="block text-xs font-bold text-[#102A35]">
                Target Campaign &amp; Founder
              </label>
              <select
                value={effectiveCampaignId}
                onChange={(e) => setSelectedCampaignId(e.target.value)}
                disabled={isLoadingCampaigns || campaignOptions.length === 0}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] focus:outline-none focus:border-[#087C80]"
              >
                {campaignOptions.length === 0 ? (
                  <option value="">No active campaigns available</option>
                ) : (
                  campaignOptions.map((opt) => (
                    <option key={opt.campaign_id} value={opt.campaign_id}>
                      {opt.startup_name} — {opt.campaign_title}
                      {opt.is_enrolled ? ' (Enrolled)' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A35]">
                Suggestion Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SuggestionCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] focus:outline-none focus:border-[#087C80]"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Impact */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A35]">
                Expected User Impact
              </label>
              <select
                value={impactLevel}
                onChange={(e) => setImpactLevel(e.target.value as SuggestionImpact)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] focus:outline-none focus:border-[#087C80]"
              >
                {IMPACT_OPTIONS.map((imp) => (
                  <option key={imp.value} value={imp.value}>
                    {imp.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#102A35]">
              Suggestion Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Add keyboard shortcut Ctrl+K for quick product search"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] placeholder-[#52656B]/60 focus:outline-none focus:border-[#087C80]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A35]">
                What should change &amp; how?
              </label>
              <textarea
                rows={3}
                value={suggestionBody}
                onChange={(e) => setSuggestionBody(e.target.value)}
                placeholder="Describe the improvement idea clearly so the founder's product team can evaluate and build it..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] placeholder-[#52656B]/60 focus:outline-none focus:border-[#087C80]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#102A35]">
                Expected Benefit (Optional)
              </label>
              <textarea
                rows={3}
                value={expectedBenefit}
                onChange={(e) => setExpectedBenefit(e.target.value)}
                placeholder="How does this help new users convert faster, save time, or reduce confusion?"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] placeholder-[#52656B]/60 focus:outline-none focus:border-[#087C80]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending || campaignOptions.length === 0}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#07545A] hover:bg-[#087C80] text-white transition-all shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Suggestion to Founder</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Sent Suggestions History */}
      <div className="bg-white rounded-3xl border border-[#DCE7E3] p-6 sm:p-7 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE7E3]">
          <div>
            <h3 className="text-base font-extrabold text-[#102A35]">
              My Suggestions &amp; Founder Replies
            </h3>
            <p className="text-xs text-[#52656B]">
              Track whether founders put your ideas under review, planned them, or shipped them.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'submitted', 'under_review', 'planned', 'implemented', 'declined'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all border cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#07545A] text-white border-[#07545A]'
                      : 'bg-[#FAF9F5] text-[#52656B] border-[#DCE7E3] hover:text-[#102A35]'
                  }`}
                >
                  {st === 'all' ? 'All' : st.replace('_', ' ')}
                </button>
              )
            )}
          </div>
        </div>

        {isLoadingList ? (
          <div className="py-10 text-center text-xs text-[#52656B]">
            Loading your suggestions...
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center bg-[#FAF9F5] rounded-2xl border border-dashed border-[#DCE7E3] space-y-1.5">
            <p className="text-sm font-bold text-[#102A35]">No suggestions found</p>
            <p className="text-xs text-[#52656B]">
              Use the form above to share a product improvement directly with a startup founder.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const stInfo =
                STATUS_LABELS[item.status as SuggestionStatus] || STATUS_LABELS.submitted;
              const catLabel =
                CATEGORY_OPTIONS.find((c) => c.value === item.category)?.label || item.category;

              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-[#DCE7E3] text-[#07545A]">
                        {item.startup_name} &bull; {item.campaign_title}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#EFEFE5] border border-[#DCE7E3] text-[#102A35]">
                        {catLabel}
                      </span>
                      {item.is_endorsed_by_founder && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA]">
                          <Award className="h-3 w-3" />
                          <span>Endorsed by Founder</span>
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-[#DCE7E3] text-[#102A35]">
                      <span className={`h-1.5 w-1.5 rounded-full ${stInfo.dot}`} />
                      <span>{stInfo.label}</span>
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-sm font-extrabold text-[#102A35]">{item.title}</h4>
                    <p className="text-xs text-[#52656B] leading-relaxed whitespace-pre-wrap">
                      {item.suggestion_body}
                    </p>
                    {item.expected_benefit && (
                      <p className="text-[11px] text-[#07545A] pt-1">
                        <strong>Expected Benefit:</strong> {item.expected_benefit}
                      </p>
                    )}
                  </div>

                  {item.founder_reply && (
                    <div className="p-3.5 rounded-xl bg-[#EBF7F5] border border-[#BCE1DA] space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#07545A]">
                        <MessageSquare className="h-3 w-3" />
                        <span>Founder Response</span>
                      </div>
                      <p className="text-xs text-[#102A35] leading-relaxed">
                        {item.founder_reply}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
