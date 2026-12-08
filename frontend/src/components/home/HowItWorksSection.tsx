import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Container } from '../ui/Container';
import { Button } from '../ui/Button';
import {
  WorkflowIllustration,
  type WorkflowIllustrationId,
} from './HowItWorksIllustrations';

interface WorkflowStep {
  step: string;
  title: string;
  description: string;
  highlight: string;
  illustration: WorkflowIllustrationId;
}

interface HowItWorksSectionProps {
  activeJourney?: 'founders' | 'testers';
  onJourneyChange?: (journey: 'founders' | 'testers') => void;
}

const FOUNDER_STEPS: WorkflowStep[] = [
  {
    step: '01',
    title: 'Create Your Startup',
    description:
      'Set up your company profile, choose your geographic hub across India, and define your company stage and target audience.',
    highlight: 'Venture Setup',
    illustration: 'founder-setup',
  },
  {
    step: '02',
    title: 'Launch a Testing Campaign',
    description:
      'Define step-by-step test scenarios, acceptance criteria, application deadlines, screening questions, and any rewards or perks.',
    highlight: 'Task Architecture',
    illustration: 'founder-campaign',
  },
  {
    step: '03',
    title: 'Review Applications',
    description:
      'Screen applicant profiles, hardware configurations, and questionnaire responses to accept verified testers matched to your product.',
    highlight: 'Tester Screening',
    illustration: 'founder-screening',
  },
  {
    step: '04',
    title: 'Resolve Issues With Real Feedback',
    description:
      'Triage standardized bug reports with reproduction steps, communicate directly with testers, verify fixes, and ship with certainty.',
    highlight: 'Closed-Loop Verification',
    illustration: 'founder-resolve',
  },
];

const TESTER_STEPS: WorkflowStep[] = [
  {
    step: '01',
    title: 'Explore Open Campaigns',
    description:
      'Browse live testing campaigns filtered by category, operating system, and reward type to find software you are eager to test.',
    highlight: 'Venture Discovery',
    illustration: 'tester-discover',
  },
  {
    step: '02',
    title: 'Apply to Test Products',
    description:
      'Submit your application highlighting your device setups, testing background, and answers to the founder’s screening questions.',
    highlight: 'One-Click Apply',
    illustration: 'tester-apply',
  },
  {
    step: '03',
    title: 'Complete Guided Tasks',
    description:
      'Execute the structured testing journey, explore new workflows, and test real-world scenarios on your own devices.',
    highlight: 'Hands-On Testing',
    illustration: 'tester-tasks',
  },
  {
    step: '04',
    title: 'Submit Feedback & Retest',
    description:
      'File structured bug reports with reproducible steps, share UX insights, and re-verify fixes when founders update their product.',
    highlight: 'Actionable Signal',
    illustration: 'tester-feedback',
  },
];

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({
  activeJourney: controlledJourney,
  onJourneyChange,
}) => {
  const [internalJourney, setInternalJourney] = useState<'founders' | 'testers'>('founders');
  const activeJourney = controlledJourney !== undefined ? controlledJourney : internalJourney;

  const [stepSelection, setStepSelection] = useState<{ journey: 'founders' | 'testers'; idx: number }>({
    journey: activeJourney,
    idx: 0,
  });
  const activeStepIdx = stepSelection.journey === activeJourney ? stepSelection.idx : 0;
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [isInView, setIsInView] = useState(() => typeof IntersectionObserver === 'undefined');
  const [hasEnteredView, setHasEnteredView] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInView(entry.isIntersecting);
        if (entry.isIntersecting) {
          setHasEnteredView(true);
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isInView || isPausedByHover) return;

    const timer = window.setInterval(() => {
      setStepSelection((prev) => ({
        journey: activeJourney,
        idx: prev.journey === activeJourney ? (prev.idx + 1) % 4 : 1,
      }));
    }, 3600);

    return () => window.clearInterval(timer);
  }, [activeJourney, isInView, isPausedByHover]);

  const handleSelectJourney = (journey: 'founders' | 'testers') => {
    setInternalJourney(journey);
    setStepSelection({ journey, idx: 0 });
    if (onJourneyChange) {
      onJourneyChange(journey);
    }
  };

  const handleSelectStep = (idx: number) => {
    setStepSelection({ journey: activeJourney, idx });
  };

  const steps = activeJourney === 'founders' ? FOUNDER_STEPS : TESTER_STEPS;
  const spineProgressPct = (activeStepIdx / Math.max(steps.length - 1, 1)) * 100;

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden scroll-mt-24 sm:scroll-mt-28 py-8 sm:py-12"
      id="how-it-works"
    >
      {/* Subtle Ambient Mint Glow Behind Timeline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-28 bottom-12 flex justify-center overflow-hidden"
      >
        <div className="w-[720px] h-full rounded-full bg-[radial-gradient(ellipse_at_center,rgba(188,225,218,0.34)_0%,rgba(215,239,235,0.14)_48%,transparent_75%)] blur-2xl" />
      </div>

      <Container size="xl" className="relative z-10 space-y-12">
        {/* Header & Toggle */}
        <div
          className={`text-center space-y-4 max-w-2xl mx-auto transition-all duration-700 ease-out ${
            hasEnteredView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#102A35] tracking-tight">
            How <span className="text-[#087C80]">TryLo</span> Works
          </h2>

          <p className="text-sm sm:text-base text-[#52656B] leading-relaxed">
            A transparent, collaborative testing cycle built for product precision and high-signal feedback.
          </p>

          {/* Dual Journey Pill Switcher */}
          <div className="relative inline-grid grid-cols-2 p-1.5 bg-[#EFEFE5] rounded-full border border-[#DCE7E3] shadow-inner w-72 sm:w-80 select-none">
            <div
              className="absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] rounded-full bg-[#087C80] shadow-sm transition-all duration-300 ease-out"
              style={{
                left: activeJourney === 'founders' ? '6px' : 'calc(50%)',
              }}
            />

            <button
              type="button"
              onClick={() => handleSelectJourney('founders')}
              className={`relative z-10 flex items-center justify-center py-2.5 rounded-full text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer ${
                activeJourney === 'founders'
                  ? 'text-white'
                  : 'text-[#52656B] hover:text-[#102A35]'
              }`}
            >
              For Founders
            </button>
            <button
              type="button"
              onClick={() => handleSelectJourney('testers')}
              className={`relative z-10 flex items-center justify-center py-2.5 rounded-full text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer ${
                activeJourney === 'testers'
                  ? 'text-white'
                  : 'text-[#52656B] hover:text-[#102A35]'
              }`}
            >
              For Testers
            </button>
          </div>
        </div>

        {/* Alternating Vertical Timeline (Desktop) & Stacked Timeline (Mobile/Tablet) */}
        <div
          key={activeJourney}
          className={`relative max-w-[1100px] mx-auto animate-panel-swap transition-all duration-700 ease-out ${
            hasEnteredView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          onMouseEnter={() => setIsPausedByHover(true)}
          onMouseLeave={() => setIsPausedByHover(false)}
        >
          {/* Center Vertical Spine (Desktop lg+) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute left-1/2 -translate-x-1/2 top-16 bottom-16 w-[2px] bg-[#BCE1DA]/80 rounded-full overflow-hidden"
          >
            <div
              className="w-full bg-gradient-to-b from-[#087C80] to-[#17A9AD] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ height: `${spineProgressPct}%` }}
            />
          </div>

          {/* Left Vertical Spine (Mobile/Tablet < lg) */}
          <div
            aria-hidden="true"
            className="lg:hidden absolute left-[21px] top-10 bottom-10 w-[2px] bg-[#BCE1DA]/80 rounded-full overflow-hidden"
          >
            <div
              className="w-full bg-gradient-to-b from-[#087C80] to-[#17A9AD] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ height: `${spineProgressPct}%` }}
            />
          </div>

          <div className="space-y-6 lg:space-y-0">
            {steps.map((item, idx) => {
              const isLeft = idx % 2 === 0;
              const isCurrent = idx === activeStepIdx;
              const isCompleted = idx < activeStepIdx;

              const stepCard = (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectStep(idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectStep(idx);
                    }
                  }}
                  className={`group relative rounded-3xl bg-white/95 backdrop-blur-xs border p-5 sm:p-6 lg:p-7 cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none ${
                    isCurrent
                      ? 'border-[#087C80]/70 ring-2 ring-[#087C80]/15 shadow-lg -translate-y-0.5'
                      : isCompleted
                      ? 'border-[#BCE1DA] shadow-sm hover:border-[#087C80]/50 hover:shadow-md hover:-translate-y-0.5'
                      : 'border-[#DCE7E3] shadow-sm hover:border-[#087C80]/50 hover:shadow-md hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
                    {/* Text Content */}
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold tracking-wide transition-colors duration-300 ${
                          isCurrent
                            ? 'bg-[#087C80] text-white'
                            : 'bg-[#D7EFEB] text-[#07545A] group-hover:bg-[#BCE1DA]/70'
                        }`}
                      >
                        {item.highlight}
                      </span>

                      <h3
                        className={`text-lg sm:text-xl font-extrabold tracking-tight transition-colors duration-200 ${
                          isCurrent ? 'text-[#07545A]' : 'text-[#102A35] group-hover:text-[#087C80]'
                        }`}
                      >
                        {item.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#52656B] leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    {/* Bespoke Illustration */}
                    <div className="w-28 h-24 sm:w-32 sm:h-28 lg:w-36 lg:h-30 shrink-0 self-end sm:self-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]">
                      <WorkflowIllustration id={item.illustration} isActive={isCurrent} />
                    </div>
                  </div>
                </div>
              );

              return (
                <div
                  key={`${activeJourney}-${item.step}`}
                  className={`relative grid grid-cols-[44px_1fr] lg:grid-cols-[1fr_84px_1fr] items-center gap-4 lg:gap-0 ${
                    idx > 0 ? 'lg:-mt-12' : ''
                  } ${hasEnteredView ? 'animate-stage-enter' : 'opacity-0'}`}
                  style={{ animationDelay: `${idx * 90}ms` }}
                >
                  {/* Desktop Left Slot */}
                  <div className="hidden lg:block">
                    {isLeft && stepCard}
                  </div>

                  {/* Center / Mobile-Left Numbered Step Node + Horizontal Stem */}
                  <div className="relative flex items-center justify-center">
                    {/* Horizontal Connector Stem on Desktop */}
                    <span
                      aria-hidden="true"
                      className={`hidden lg:block absolute top-1/2 -translate-y-1/2 h-[2px] w-10 transition-colors duration-500 ${
                        isLeft ? 'left-0' : 'right-0'
                      } ${
                        isCurrent || isCompleted ? 'bg-[#087C80]' : 'bg-[#BCE1DA]'
                      }`}
                    />

                    {/* Mobile Horizontal Connector Stem */}
                    <span
                      aria-hidden="true"
                      className={`lg:hidden absolute top-1/2 -translate-y-1/2 right-[-16px] h-[2px] w-4 transition-colors duration-500 ${
                        isCurrent || isCompleted ? 'bg-[#087C80]' : 'bg-[#BCE1DA]'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => handleSelectStep(idx)}
                      aria-label={`Select step ${item.step}: ${item.title}`}
                      className={`relative z-10 h-11 w-11 rounded-full flex items-center justify-center text-xs sm:text-sm font-extrabold font-mono border-2 transition-all duration-300 cursor-pointer focus:outline-none ${
                        isCurrent
                          ? 'bg-[#087C80] text-white border-[#087C80] scale-110 ring-4 ring-[#D7EFEB] shadow-md'
                          : isCompleted
                          ? 'bg-[#087C80] text-white border-[#087C80] shadow-xs'
                          : 'bg-white text-[#07545A] border-[#8AC5B9] hover:border-[#087C80] hover:bg-[#EBF7F5]'
                      }`}
                    >
                      {isCompleted ? <Check className="h-4 w-4 stroke-[2.75]" /> : item.step}
                    </button>
                  </div>

                  {/* Desktop Right Slot */}
                  <div className="hidden lg:block">
                    {!isLeft && stepCard}
                  </div>

                  {/* Mobile / Tablet Card Slot */}
                  <div className="lg:hidden">
                    {stepCard}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Button matching journey */}
        <div
          key={`${activeJourney}-cta`}
          className="pt-2 text-center animate-panel-swap"
        >
          {activeJourney === 'founders' ? (
            <Link to="/register?role=founder">
              <Button size="md" variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Launch Your Campaign as Founder
              </Button>
            </Link>
          ) : (
            <Link to="/tester/discover">
              <Button size="md" variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Explore Live Testing Campaigns
              </Button>
            </Link>
          )}
        </div>
      </Container>
    </section>
  );
};
