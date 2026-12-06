import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  Check,
} from 'lucide-react';
import { Container } from '../ui/Container';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';

interface WorkflowStep {
  step: string;
  title: string;
  description: string;
  highlight: string;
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
  },
  {
    step: '02',
    title: 'Launch a Testing Campaign',
    description:
      'Define step-by-step test scenarios, acceptance criteria, application deadlines, screening questions, and any rewards or perks.',
    highlight: 'Task Architecture',
  },
  {
    step: '03',
    title: 'Review Applications',
    description:
      'Screen applicant profiles, hardware configurations, and question responses to accept verified testers matched to your product.',
    highlight: 'Tester Screening',
  },
  {
    step: '04',
    title: 'Resolve Issues With Real Feedback',
    description:
      'Triage standardized bug reports with reproduction steps, communicate directly with testers, verify retests, and ship with certainty.',
    highlight: 'Closed-Loop Verification',
  },
];

const TESTER_STEPS: WorkflowStep[] = [
  {
    step: '01',
    title: 'Explore Open Campaigns',
    description:
      'Browse live testing campaigns filtered by category, operating system, and reward type to find software you are eager to test.',
    highlight: 'Venture Discovery',
  },
  {
    step: '02',
    title: 'Apply to Test Products',
    description:
      'Submit your application highlighting your device setups, testing background, and answers to the founder’s screening questions.',
    highlight: 'One-Click Apply',
  },
  {
    step: '03',
    title: 'Complete Guided Tasks',
    description:
      'Execute the structured testing journey, explore new workflows, and test real-world scenarios on your own devices.',
    highlight: 'Hands-On Testing',
  },
  {
    step: '04',
    title: 'Submit Feedback & Retest',
    description:
      'File structured bug reports with reproducible steps, share UX insights, and re-verify fixes when founders update their product.',
    highlight: 'Actionable Signal',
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
      { threshold: 0.18 }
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
    }, 3400);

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

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden scroll-mt-24 sm:scroll-mt-28 py-6 sm:py-10"
      id="how-it-works"
    >
      <Container size="xl" className="space-y-10">
        {/* Header & Toggle */}
        <div
          className={`text-center space-y-4 max-w-2xl mx-auto transition-all duration-700 ease-out ${
            hasEnteredView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#102A35] tracking-tight">
            How TryLo Works
          </h2>

          <p className="text-sm sm:text-base text-[#52656B] leading-relaxed">
            A transparent, collaborative testing cycle built for product precision and high-signal feedback.
          </p>

          {/* Dual Journey Pill Switcher (Sliding Animated Indicator) */}
          <div className="relative inline-grid grid-cols-2 p-1.5 bg-[#EFEFE5] rounded-full border border-[#DCE7E3] shadow-inner w-72 sm:w-80 select-none">
            {/* Sliding Animated Indicator */}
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

        {/* Interactive Connected Flow Pipeline (Desktop & Tablet) */}
        <div
          className={`space-y-6 transition-all duration-700 delay-100 ease-out ${
            hasEnteredView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          onMouseEnter={() => setIsPausedByHover(true)}
          onMouseLeave={() => setIsPausedByHover(false)}
        >
          <div className="hidden lg:grid grid-cols-4 gap-6">
            {steps.map((item, idx) => {
              const isCompleted = idx < activeStepIdx;
              const isCurrent = idx === activeStepIdx;
              const hasNext = idx < steps.length - 1;

              return (
                <div
                  key={`${activeJourney}-node-${item.step}`}
                  className="relative flex flex-col items-center"
                >
                  {/* Segment Track connecting center of this circle to center of next circle */}
                  {hasNext && (
                    <div
                      aria-hidden="true"
                      className="absolute top-5 left-1/2 w-[calc(100%+1.5rem)] -translate-y-1/2 h-1 bg-[#DCE7E3] overflow-hidden z-0"
                    >
                      <div
                        className={`relative h-full bg-[#087C80] transition-all duration-500 ease-out overflow-hidden ${
                          isCompleted ? 'w-full' : 'w-0'
                        }`}
                      >
                        <div className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-flow-sheen" />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSelectStep(idx)}
                    className="relative z-10 group flex flex-col items-center gap-2.5 cursor-pointer focus:outline-none"
                    aria-label={`Jump to step ${item.step}: ${item.title}`}
                  >
                    <div
                      className={`h-10 w-10 rounded-full flex items-center justify-center text-xs font-extrabold font-mono border-2 transition-all duration-300 ${
                        isCurrent
                          ? 'bg-[#087C80] text-white border-[#087C80] scale-110 ring-4 ring-[#D7EFEB]'
                          : isCompleted
                          ? 'bg-[#087C80] text-white border-[#087C80]'
                          : 'bg-white text-[#52656B] border-[#DCE7E3] group-hover:border-[#087C80]/60 group-hover:text-[#087C80]'
                      }`}
                    >
                      {isCompleted ? <Check className="h-4 w-4 stroke-[2.5]" /> : item.step}
                    </div>
                    <span
                      className={`text-[11px] font-bold tracking-tight text-center transition-colors duration-200 ${
                        isCurrent
                          ? 'text-[#087C80]'
                          : isCompleted
                          ? 'text-[#102A35]'
                          : 'text-[#52656B] group-hover:text-[#102A35]'
                      }`}
                    >
                      {item.highlight}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* 4 Steps Grid with Staggered Entrance & Flow Connectors */}
          <div
            key={activeJourney}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10"
          >
            {steps.map((item, idx) => {
              const isCurrent = idx === activeStepIdx;
              const isCompleted = idx < activeStepIdx;
              const hasNext = idx < steps.length - 1;

              return (
                <div
                  key={`${activeJourney}-${item.step}`}
                  className={`relative flex flex-col ${hasEnteredView ? 'animate-stage-enter' : 'opacity-0'}`}
                  style={{ animationDelay: `${idx * 85}ms` }}
                >
                  <Card
                    variant="interactive"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectStep(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectStep(idx);
                      }
                    }}
                    className={`h-full p-6 relative flex flex-col justify-between space-y-6 group transition-all duration-400 ease-out overflow-hidden ${
                      isCurrent
                        ? 'border-[#087C80] ring-2 ring-[#087C80]/15 -translate-y-1.5 shadow-lg bg-white'
                        : isCompleted
                        ? 'border-[#BCE1DA] bg-white shadow-xs hover:-translate-y-1 hover:shadow-md'
                        : 'border-[#DCE7E3] bg-white shadow-xs hover:border-[#087C80]/50 hover:-translate-y-1 hover:shadow-md'
                    }`}
                  >
                    {/* Animated Top Progress Bar */}
                    <div
                      className={`absolute top-0 left-0 right-0 h-1 bg-[#087C80] origin-left transition-transform duration-500 ease-out ${
                        isCurrent || isCompleted ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                      }`}
                    />

                    <div className="space-y-4">
                      {/* Top Row: Step Number & Highlight Pill */}
                      <div className="flex items-center justify-between gap-2 min-h-[36px]">
                        <span
                          className={`text-3xl font-black tracking-tight font-mono leading-none transition-colors duration-300 shrink-0 ${
                            isCurrent ? 'text-[#087C80]' : isCompleted ? 'text-[#07545A]' : 'text-[#087C80]/75 group-hover:text-[#087C80]'
                          }`}
                        >
                          {item.step}
                        </span>

                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border whitespace-nowrap transition-colors duration-300 ${
                            isCurrent
                              ? 'bg-[#087C80] text-white border-[#087C80]'
                              : 'bg-[#D7EFEB] text-[#07545A] border-[#BCE1DA]'
                          }`}
                        >
                          {item.highlight}
                        </span>
                      </div>

                      {/* Step Title & Description */}
                      <div className="space-y-2">
                        <h3
                          className={`text-lg font-extrabold tracking-tight transition-colors duration-200 ${
                            isCurrent ? 'text-[#087C80]' : 'text-[#102A35] group-hover:text-[#087C80]'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#52656B] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {/* Card bottom indicator */}
                    <div className="pt-3 border-t border-[#DCE7E3]/70 flex items-center justify-between text-[11px] text-[#52656B]">
                      <span className="font-semibold">
                        {isCompleted ? `Completed · Step ${item.step}` : `Step ${item.step} of 04`}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full transition-all duration-300 ${
                          isCurrent
                            ? 'bg-[#087C80] scale-125 ring-4 ring-[#D7EFEB]'
                            : isCompleted
                            ? 'bg-[#087C80]'
                            : 'bg-[#087C80]/35 group-hover:bg-[#087C80] group-hover:scale-125'
                        }`}
                      />
                    </div>
                  </Card>

                  {/* Desktop Horizontal Flow Arrow Connector between cards */}
                  {hasNext && (
                    <div
                      aria-hidden="true"
                      className={`hidden lg:flex absolute top-1/2 -right-3 translate-x-1/2 -translate-y-1/2 z-20 h-7 w-7 rounded-full border items-center justify-center transition-all duration-300 shadow-xs ${
                        idx < activeStepIdx
                          ? 'bg-[#087C80] border-[#087C80] text-white'
                          : idx === activeStepIdx
                          ? 'bg-white border-[#087C80] text-[#087C80] scale-110'
                          : 'bg-[#F6F5ED] border-[#DCE7E3] text-[#52656B]'
                      }`}
                    >
                      <ArrowRight
                        className={`h-3.5 w-3.5 ${idx === activeStepIdx ? 'animate-arrow-nudge' : ''}`}
                      />
                    </div>
                  )}

                  {/* Mobile Vertical Flow Arrow Connector */}
                  {hasNext && (
                    <div
                      aria-hidden="true"
                      className="flex md:hidden justify-center pt-3 -mb-3"
                    >
                      <div
                        className={`h-7 w-7 rounded-full border flex items-center justify-center transition-colors duration-300 ${
                          idx <= activeStepIdx
                            ? 'bg-[#D7EFEB] border-[#087C80]/40 text-[#087C80]'
                            : 'bg-white border-[#DCE7E3] text-[#52656B]'
                        }`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Button matching journey */}
        <div
          key={`${activeJourney}-cta`}
          className="pt-1 text-center animate-panel-swap"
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
