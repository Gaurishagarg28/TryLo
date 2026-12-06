import React, { useState } from 'react';
import {
  Lightbulb,
  Search,
  Award,
  MessageSquare,
  Check,
  Loader2,
} from 'lucide-react';
import {
  useFounderSuggestions,
  useReviewTesterSuggestion,
} from '../../context/useSuggestions';
import type {
  SuggestionCategory,
  SuggestionStatus,
  TesterSuggestionItem,
} from '../../api/suggestions';

interface FounderSuggestionsPanelProps {
  campaignId?: string;
}

const CATEGORY_LABELS: Record<SuggestionCategory, string> = {
  product_feature: 'Feature Idea',
  ux_improvement: 'UX & Flow',
  onboarding: 'Onboarding',
  performance: 'Performance',
  pricing_growth: 'Pricing & Growth',
  other: 'Other',
};

const STATUS_META: Record<SuggestionStatus, { label: string; dot: string }> = {
  submitted: { label: 'Submitted', dot: 'bg-[#087C80]' },
  under_review: { label: 'Under Review', dot: 'bg-[#9A4200]' },
  planned: { label: 'Planned', dot: 'bg-[#07545A]' },
  implemented: { label: 'Implemented', dot: 'bg-[#0E7C57]' },
  declined: { label: 'Declined', dot: 'bg-[#52656B]' },
};

const SuggestionReviewCard: React.FC<{ item: TesterSuggestionItem }> = ({ item }) => {
  const reviewMutation = useReviewTesterSuggestion();
  const [replyText, setReplyText] = useState(item.founder_reply || '');
  const [selectedStatus, setSelectedStatus] = useState<SuggestionStatus>(item.status);
  const [isReplying, setIsReplying] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const stMeta = STATUS_META[item.status] || STATUS_META.submitted;
  const catLabel = CATEGORY_LABELS[item.category] || item.category;

  const handleSaveReview = async (
    nextStatus: SuggestionStatus = selectedStatus,
    nextEndorsed: boolean = item.is_endorsed_by_founder
  ) => {
    try {
      await reviewMutation.mutateAsync({
        suggestionId: item.id,
        payload: {
          status: nextStatus,
          founder_reply: replyText.trim() || null,
          is_endorsed_by_founder: nextEndorsed,
        },
      });
      setSelectedStatus(nextStatus);
      setIsReplying(false);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
    } catch {
      // Keep interactive on error
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#DCE7E3] space-y-3.5">
      {/* Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-[#DCE7E3] text-[#07545A]">
            {item.startup_name} &bull; {item.campaign_title}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#EFEFE5] border border-[#DCE7E3] text-[#102A35]">
            {catLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-white border border-[#DCE7E3] text-[#102A35]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                item.impact_level === 'high'
                  ? 'bg-[#B91C1C]'
                  : item.impact_level === 'medium'
                  ? 'bg-[#9A4200]'
                  : 'bg-[#087C80]'
              }`}
            />
            <span>{item.impact_level.replace(/_/g, ' ')} impact</span>
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-[#DCE7E3] text-[#102A35]">
          <span className={`h-1.5 w-1.5 rounded-full ${stMeta.dot}`} />
          <span>{stMeta.label}</span>
        </span>
      </div>

      {/* Body */}
      <div className="space-y-1.5">
        <h4 className="text-sm sm:text-base font-extrabold text-[#102A35]">{item.title}</h4>
        <p className="text-xs text-[#52656B] leading-relaxed whitespace-pre-wrap">
          {item.suggestion_body}
        </p>
        {item.expected_benefit && (
          <p className="text-xs text-[#07545A] pt-0.5">
            <strong>Expected Benefit:</strong> {item.expected_benefit}
          </p>
        )}
      </div>

      {/* Tester & Actions Bar */}
      <div className="pt-3 border-t border-[#DCE7E3] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#52656B]">
          <span>
            Suggested by <strong className="text-[#102A35]">{item.tester_name}</strong>
          </span>
          {item.tester_experience_level && (
            <span className="px-2 py-0.5 rounded-full bg-white border border-[#DCE7E3] text-[10px] text-[#07545A]">
              {item.tester_experience_level}
            </span>
          )}
          <span>&bull; {new Date(item.created_at).toLocaleDateString()}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={reviewMutation.isPending}
            onClick={() => handleSaveReview(selectedStatus, !item.is_endorsed_by_founder)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
              item.is_endorsed_by_founder
                ? 'bg-[#D7EFEB] text-[#07545A] border-[#BCE1DA]'
                : 'bg-white text-[#52656B] border-[#DCE7E3] hover:text-[#102A35]'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>{item.is_endorsed_by_founder ? 'Endorsed' : 'Endorse'}</span>
          </button>

          <select
            value={selectedStatus}
            disabled={reviewMutation.isPending}
            onChange={(e) => handleSaveReview(e.target.value as SuggestionStatus, item.is_endorsed_by_founder)}
            className="px-3 py-1.5 rounded-full bg-white border border-[#DCE7E3] text-[11px] font-semibold text-[#102A35] focus:outline-none focus:border-[#087C80] cursor-pointer"
          >
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="planned">Planned</option>
            <option value="implemented">Implemented</option>
            <option value="declined">Declined</option>
          </select>

          <button
            type="button"
            onClick={() => setIsReplying((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-[#07545A] hover:bg-[#087C80] text-white transition-colors cursor-pointer"
          >
            <MessageSquare className="h-3 w-3" />
            <span>{item.founder_reply ? 'Edit Reply' : 'Reply'}</span>
          </button>

          {savedToast && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C57]">
              <Check className="h-3.5 w-3.5" />
              <span>Saved</span>
            </span>
          )}
        </div>
      </div>

      {/* Existing Reply Preview */}
      {item.founder_reply && !isReplying && (
        <div className="p-3 rounded-xl bg-[#EBF7F5] border border-[#BCE1DA] text-xs text-[#102A35]">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#07545A] block mb-0.5">
            Your Reply to Tester
          </span>
          {item.founder_reply}
        </div>
      )}

      {/* Reply Composer */}
      {isReplying && (
        <div className="p-3.5 rounded-xl bg-white border border-[#DCE7E3] space-y-2.5">
          <textarea
            rows={2}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Share a note with the tester (e.g., Added to next week's sprint)..."
            className="w-full px-3 py-2 rounded-lg bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] focus:outline-none focus:border-[#087C80]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsReplying(false)}
              className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#EFEFE5] text-[#52656B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={reviewMutation.isPending}
              onClick={() => handleSaveReview(selectedStatus, item.is_endorsed_by_founder)}
              className="inline-flex items-center gap-1 px-4 py-1 rounded-full text-[11px] font-bold bg-[#07545A] hover:bg-[#087C80] text-white cursor-pointer"
            >
              {reviewMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>Save Reply</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const FounderSuggestionsPanel: React.FC<FounderSuggestionsPanelProps> = ({
  campaignId,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useFounderSuggestions({
    campaign_id: campaignId,
    status: statusFilter,
    category: categoryFilter,
    search,
  });

  const items = data?.items || [];
  const stats = data?.stats;

  return (
    <div className="rounded-3xl bg-white border border-[#DCE7E3] p-6 sm:p-8 space-y-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DCE7E3]">
        <div className="flex items-start space-x-3.5">
          <div className="p-3 rounded-2xl bg-[#D7EFEB] text-[#07545A] border border-[#BCE1DA] shrink-0 mt-0.5">
            <Lightbulb className="h-6 w-6 text-[#07545A]" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-extrabold text-[#102A35]">
              Tester Suggestions to Founder
            </h2>
            <p className="text-xs text-[#52656B] max-w-2xl leading-relaxed">
              Direct feature requests, UX polish ideas, and growth insights shared by beta testers across your campaigns.
            </p>
          </div>
        </div>

        {stats && (
          <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
            <span className="px-3 py-1 rounded-full bg-[#FAF9F5] border border-[#DCE7E3] font-semibold text-[#102A35]">
              <strong>{stats.total}</strong> Total
            </span>
            <span className="px-3 py-1 rounded-full bg-[#D7EFEB] border border-[#BCE1DA] font-semibold text-[#07545A]">
              <strong>{stats.planned}</strong> Planned
            </span>
            <span className="px-3 py-1 rounded-full bg-[#EBF7F5] border border-[#BCE1DA] font-semibold text-[#07545A]">
              <strong>{stats.implemented}</strong> Shipped
            </span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#52656B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suggestions by title, detail, or tester..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] placeholder-[#52656B]/60 focus:outline-none focus:border-[#087C80]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] focus:outline-none focus:border-[#087C80]"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="planned">Planned</option>
            <option value="implemented">Implemented</option>
            <option value="declined">Declined</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DCE7E3] text-xs text-[#102A35] focus:outline-none focus:border-[#087C80]"
          >
            <option value="all">All Categories</option>
            <option value="product_feature">Feature Idea</option>
            <option value="ux_improvement">UX &amp; Flow</option>
            <option value="onboarding">Onboarding</option>
            <option value="performance">Performance</option>
            <option value="pricing_growth">Pricing &amp; Growth</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      {/* Suggestions List */}
      {isLoading ? (
        <div className="py-10 text-center text-xs text-[#52656B]">
          Loading tester suggestions...
        </div>
      ) : items.length === 0 ? (
        <div className="py-10 text-center bg-[#FAF9F5] rounded-2xl border border-dashed border-[#DCE7E3] space-y-1.5">
          <p className="text-sm font-bold text-[#102A35]">No tester suggestions yet</p>
          <p className="text-xs text-[#52656B]">
            When testers submit product improvement ideas for your campaigns, they will appear here for review.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <SuggestionReviewCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
};
