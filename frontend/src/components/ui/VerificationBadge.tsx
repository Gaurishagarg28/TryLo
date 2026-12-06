import React from 'react';
import { ShieldAlert, Award, Star, CheckCircle2, Clock } from 'lucide-react';

interface StartupVerificationBadgeProps {
  status?: string | null;
  isVerified?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showDetails?: boolean;
}

export const StartupVerificationBadge: React.FC<StartupVerificationBadgeProps> = ({
  status,
  isVerified,
  size = 'sm',
  showDetails = false,
}) => {
  const verified = isVerified || status === 'verified';

  if (verified) {
    const dim =
      size === 'lg' ? 'w-6 h-6' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

    return (
      <span
        className="inline-flex items-center gap-1.5 shrink-0 align-middle"
        title="Verified Startup — Legal Entity & Domain Validated"
        aria-label="Verified Startup"
      >
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0 drop-shadow-2xs`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* TryLo scalloped verified seal in primary teal (#087C80) with crisp white tick */}
          <path
            d="M12 2L14.47 4.02L17.63 3.75L18.59 6.8L21.37 8.39L20.46 11.44L22 14.23L19.67 16.4L19.35 19.55L16.21 19.91L14.11 22.3L11.25 20.89L8.39 22.3L6.29 19.91L3.15 19.55L2.83 16.4L0.5 14.23L2.04 11.44L1.13 8.39L3.91 6.8L4.87 3.75L8.03 4.02L12 2Z"
            fill="#087C80"
          />
          <path
            d="M8.5 12.2L10.8 14.5L15.8 9.5"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {showDetails && (
          <span className="text-[11px] font-semibold text-[#07545A] tracking-tight">
            Anti-Shell Validated
          </span>
        )}
      </span>
    );
  }

  if (status === 'pending') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold rounded-full border border-[#DCE7E3] bg-[#FAF9F5] text-[#9A4200] ${
          size === 'sm' ? 'text-[11px] px-2 py-0.5' : size === 'md' ? 'text-xs px-2.5 py-1' : 'text-sm px-3.5 py-1.5'
        }`}
        title="Verification Proof Pending Review"
      >
        <Clock className={size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>Verification Pending</span>
      </span>
    );
  }

  if (status === 'rejected') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold rounded-full border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] ${
          size === 'sm' ? 'text-[11px] px-2 py-0.5' : size === 'md' ? 'text-xs px-2.5 py-1' : 'text-sm px-3.5 py-1.5'
        }`}
        title="Business Verification Rejected"
      >
        <ShieldAlert className={size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>Verification Rejected</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border border-[#DCE7E3] bg-[#EFEFE5] text-[#52656B] ${
        size === 'sm' ? 'text-[11px] px-2 py-0.5' : size === 'md' ? 'text-xs px-2.5 py-1' : 'text-sm px-3.5 py-1.5'
      }`}
      title="Unverified Entity"
    >
      <Clock className={size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      <span>Unverified</span>
    </span>
  );
};

interface TesterTierBadgeProps {
  tier?: number | string;
  rating?: number | null;
  reviewsCount?: number | null;
  size?: 'sm' | 'md';
}

export const TesterTierBadge: React.FC<TesterTierBadgeProps> = ({
  tier = 1,
  rating,
  reviewsCount,
  size = 'sm',
}) => {
  const isTopTier =
    tier === 3 ||
    tier === 'platinum' ||
    tier === 'gold' ||
    (typeof tier === 'number' && tier >= 3);

  const isCertified = tier === 2 || tier === 'silver';

  if (isTopTier) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 font-bold rounded-full border border-[#087C80]/30 bg-[#D7EFEB] text-[#07545A] ${
            size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'
          }`}
          title="Top-Rated Vetted Tester: Multiple ratings and verified experience"
        >
          <Award className="w-3 h-3 text-[#087C80]" />
          <span>Tier 3: Top-Rated Vetted</span>
        </span>
        {rating !== undefined && rating !== null && rating > 0 && (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#102A35]">
            <Star className="w-3 h-3 fill-[#087C80] text-[#087C80]" />
            <span>{rating.toFixed(1)}</span>
            {reviewsCount !== undefined && reviewsCount !== null && (
              <span className="text-[#52656B] font-normal">({reviewsCount})</span>
            )}
          </span>
        )}
      </div>
    );
  }

  if (isCertified) {
    return (
      <span
        className={`inline-flex items-center gap-1 font-semibold rounded-full border border-[#B6EDD5] bg-[#E6F7F0] text-[#0E7C57] ${
          size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'
        }`}
        title="Certified Tester: Verified QA certification or verified resume portfolio"
      >
        <CheckCircle2 className="w-3 h-3 text-[#0E7C57]" />
        <span>Tier 2: Certified Tester</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium rounded-full border border-[#DCE7E3] bg-[#EFEFE5] text-[#52656B] ${
        size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'
      }`}
      title="Basic Profile Completed"
    >
      <span>Tier 1: Basic Profile</span>
    </span>
  );
};

