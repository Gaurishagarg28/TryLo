import React from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { useMyStartups } from '../context/useStartups';
import { useProfile } from '../context/useProfile';
import type { FounderProfile } from '../api/profile';
import { AiCampaignOnboardingPanel } from '../components/campaigns/AiCampaignOnboardingPanel';

export const AiCampaignOnboardingPage: React.FC = () => {
  const { startupId } = useParams<{ startupId?: string }>();
  const navigate = useNavigate();
  const { data: startups, isLoading } = useMyStartups();
  const { profileData } = useProfile();

  const founderProfile =
    profileData?.role === 'founder' ? (profileData.profile as FounderProfile | null) : null;

  const targetStartupId = startupId || startups?.[0]?.id;

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F6F5ED] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
        {/* Top Breadcrumb & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DCE7E3]">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2 text-xs text-[#52656B]">
              <Link
                to={startupId ? `/founder/startups/${startupId}/campaigns` : '/founder'}
                className="inline-flex items-center space-x-1 text-[#52656B] hover:text-[#102A35] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{startupId ? 'Back to Campaigns' : 'Back to Workspace'}</span>
              </Link>
              <span>/</span>
              <span className="text-[#102A35] font-semibold">Guided Campaign Onboarding</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A35] tracking-tight">
              Quick Campaign Onboarding
            </h1>
            <p className="text-xs sm:text-sm text-[#52656B]">
              Launch your beta campaign from a concise product brief — no manual multi-step form required.
            </p>
          </div>

          {targetStartupId && (
            <button
              type="button"
              onClick={() => navigate(`/founder/startups/${targetStartupId}/campaigns/new?mode=manual`)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white hover:bg-[#F6F5ED] text-[#102A35] border border-[#DCE7E3] transition-colors shadow-xs cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-[#087C80]" />
              <span>Manual 5-Step Wizard</span>
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="h-72 rounded-3xl bg-white border border-[#DCE7E3] animate-pulse" />
        ) : (
          <AiCampaignOnboardingPanel
            startups={startups || []}
            defaultStartupId={startupId}
            defaultStartupName={founderProfile?.startup_name || ''}
            onSwitchToManual={
              targetStartupId
                ? () => navigate(`/founder/startups/${targetStartupId}/campaigns/new?mode=manual`)
                : undefined
            }
          />
        )}
      </div>
    </div>
  );
};
