import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Container } from '../ui/Container';

interface ServiceCardData {
  id: string;
  title: string;
  description: string;
  image: string;
  link: string;
  linkText: string;
}

export interface ServicesSectionProps {
  activeTab?: 'startups' | 'testers';
  onTabChange?: (tab: 'startups' | 'testers') => void;
}

const STARTUP_SERVICES: ServiceCardData[] = [
  {
    id: 'reach-users',
    title: 'Reach Real Users',
    description:
      'Get your product in front of genuine beta testers who are eager to try and give feedback.',
    image: '/images/startup-reach-users.jpg',
    link: '/register?role=founder',
    linkText: 'Recruit Testers',
  },
  {
    id: 'actionable-insights',
    title: 'Actionable Insights',
    description:
      'Receive structured feedback and actionable reports to improve your product faster.',
    image: '/images/startup-actionable-insights.jpg',
    link: '/register?role=founder',
    linkText: 'Explore Insights',
  },
  {
    id: 'build-community',
    title: 'Build Your Community',
    description:
      'Create a loyal user base and turn early testers into long-term advocates.',
    image: '/images/startup-build-community.jpg',
    link: '/register?role=founder',
    linkText: 'Grow Advocates',
  },
  {
    id: 'showcase-startup',
    title: 'Showcase Your Startup',
    description:
      'Get featured, gain visibility and connect with investors and industry experts.',
    image: '/images/startup-showcase.jpg',
    link: '/register?role=founder',
    linkText: 'Get Featured',
  },
];

const TESTER_SERVICES: ServiceCardData[] = [
  {
    id: 'discover-early',
    title: 'Discover Early Tech',
    description:
      'Get hands-on access to emerging developer tools, SaaS apps, and products before public release.',
    image: '/images/tester-discover-tech.jpg',
    link: '/tester/discover',
    linkText: 'Browse Campaigns',
  },
  {
    id: 'seamless-apply',
    title: 'Seamless Applications',
    description:
      'Apply with your testing profile, hardware configurations, and answers tailored to founders.',
    image: '/images/tester-seamless-applications.jpg',
    link: '/register?role=tester',
    linkText: 'Join as Tester',
  },
  {
    id: 'guided-tasks',
    title: 'Guided Testing Tasks',
    description:
      'Follow clear, task-oriented test objectives to exercise key product features and usability flows.',
    image: '/images/tester-guided-tasks.jpg',
    link: '/tester/discover',
    linkText: 'View Tasks',
  },
  {
    id: 'build-reputation',
    title: 'Build Your Reputation',
    description:
      'Earn recognition for high-impact bug reports, unlock exclusive rewards, and become a trusted beta specialist.',
    image: '/images/tester-build-reputation.jpg',
    link: '/register?role=tester',
    linkText: 'Start Testing',
  },
];

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  activeTab: controlledTab,
  onTabChange,
}) => {
  const [internalTab, setInternalTab] = useState<'startups' | 'testers'>('startups');
  const activeTab = controlledTab !== undefined ? controlledTab : internalTab;
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [slideByTab, setSlideByTab] = useState<{ startups: number; testers: number }>({
    startups: 0,
    testers: 0,
  });
  const [isPaused, setIsPaused] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setHasEnteredView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setHasEnteredView(true);
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleSelectTab = (tab: 'startups' | 'testers') => {
    setInternalTab(tab);
    setSlideByTab((prev) => ({ ...prev, [tab]: 0 }));
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  const services = activeTab === 'startups' ? STARTUP_SERVICES : TESTER_SERVICES;
  const currentSlide = (slideByTab[activeTab] ?? 0) % services.length;

  useEffect(() => {
    if (services.length <= 1 || isPaused) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const timer = setInterval(() => {
      setSlideByTab((prev) => ({
        ...prev,
        [activeTab]: ((prev[activeTab] ?? 0) + 1) % services.length,
      }));
    }, 5500);

    return () => clearInterval(timer);
  }, [activeTab, isPaused, services.length]);

  const handlePrevSlide = () => {
    setSlideByTab((prev) => ({
      ...prev,
      [activeTab]: ((prev[activeTab] ?? 0) - 1 + services.length) % services.length,
    }));
  };

  const handleNextSlide = () => {
    setSlideByTab((prev) => ({
      ...prev,
      [activeTab]: ((prev[activeTab] ?? 0) + 1) % services.length,
    }));
  };

  const handleGoToSlide = (idx: number) => {
    setSlideByTab((prev) => ({
      ...prev,
      [activeTab]: idx,
    }));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 45) handleNextSlide();
    if (diff < -45) handlePrevSlide();
    touchStartX.current = null;
  };

  return (
    <section ref={sectionRef} className="relative overflow-hidden py-3 sm:py-6" id="our-services">
      <Container size="xl" className="space-y-12">
        {/* =====================================================================
            HEADER: BADGE, HEADLINE & DESCRIPTION (2-column layout matching reference)
            ===================================================================== */}
        <div
          className={`grid grid-cols-1 lg:grid-cols-12 gap-6 items-end transition-all duration-700 ease-out ${
            hasEnteredView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
        >
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-[#102A35] tracking-tight leading-[1.15]">
              Built for <span className="text-[#087C80]">Builders</span> and{' '}
              <span className="text-[#087C80]">Believers</span>
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#52656B] leading-relaxed">
              Whether you're a startup looking for real users or a tester excited to try new
              products, TryLo gives you the right tools, opportunities and support.
            </p>
          </div>
        </div>

        {/* =====================================================================
            PILL TOGGLE SWITCHER (Sliding Animated Indicator)
            ===================================================================== */}
        <div className="flex justify-center">
          <div className="relative inline-grid grid-cols-2 p-1.5 bg-[#EFEFE5] rounded-full border border-[#DCE7E3] shadow-inner w-72 sm:w-80 select-none">
            {/* Sliding Animated Indicator */}
            <div
              className="absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] rounded-full bg-[#087C80] shadow-sm transition-all duration-300 ease-out"
              style={{
                left: activeTab === 'startups' ? '6px' : 'calc(50%)',
              }}
            />

            <button
              type="button"
              onClick={() => handleSelectTab('startups')}
              className={`relative z-10 flex items-center justify-center py-2.5 rounded-full text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer ${
                activeTab === 'startups'
                  ? 'text-white'
                  : 'text-[#52656B] hover:text-[#102A35]'
              }`}
            >
              <span>For Startups</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('testers')}
              className={`relative z-10 flex items-center justify-center py-2.5 rounded-full text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer ${
                activeTab === 'testers'
                  ? 'text-white'
                  : 'text-[#52656B] hover:text-[#102A35]'
              }`}
            >
              <span>For Testers</span>
            </button>
          </div>
        </div>

        {/* =====================================================================
            INTERACTIVE SPOTLIGHT CAROUSEL (UNIFIED FULL-CARD IMAGE SLIDES)
            ===================================================================== */}
        <div
          key={activeTab}
          className={`space-y-5 animate-panel-swap max-w-[1080px] mx-auto w-full transition-all duration-700 ease-out ${
            hasEnteredView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') handlePrevSlide();
            if (e.key === 'ArrowRight') handleNextSlide();
          }}
        >
          {/* Main Carousel Track Frame */}
          <div className="relative rounded-3xl bg-[#F6F5ED] border border-[#DCE7E3] shadow-sm overflow-hidden">
            {/* Top Teal Accent Bar */}
            <div className="relative z-20 h-1 w-full bg-gradient-to-r from-[#07545A] via-[#087C80] to-[#BCE1DA]" />

            {/* Left / Right Arrows Positioned Directly on Carousel (sm+ to avoid overlapping mobile image text) */}
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label="Previous feature"
              className="hidden sm:flex absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-white/90 backdrop-blur-xs border border-[#DCE7E3] hover:border-[#087C80] hover:bg-[#D7EFEB] text-[#102A35] items-center justify-center transition-all duration-300 cursor-pointer shadow-sm hover:scale-105"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <button
              type="button"
              onClick={handleNextSlide}
              aria-label="Next feature"
              className="hidden sm:flex absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-white/90 backdrop-blur-xs border border-[#DCE7E3] hover:border-[#087C80] hover:bg-[#D7EFEB] text-[#102A35] items-center justify-center transition-all duration-300 cursor-pointer shadow-sm hover:scale-105"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            {/* Full-Card Image Carousel with Silky Crossfade + Micro-Scale Transition */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#F6F5ED]">
              {services.map((item, idx) => {
                const isActive = idx === currentSlide;
                return (
                  <Link
                    key={`${activeTab}-slide-${item.id}`}
                    to={item.link}
                    aria-label={`${item.title} — ${item.linkText}`}
                    aria-hidden={!isActive}
                    tabIndex={isActive ? 0 : -1}
                    className={`group/card absolute inset-0 block w-full h-full transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform] focus:outline-none ${
                      isActive
                        ? 'opacity-100 scale-100 z-10 pointer-events-auto'
                        : 'opacity-0 scale-[1.018] z-0 pointer-events-none'
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={`${item.title} — ${item.description}`}
                      loading="eager"
                      decoding="async"
                      className="w-full h-full object-cover scale-[1.028] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-[1.038]"
                    />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Clickable Pagination Dots + Mobile Prev/Next */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label="Previous feature"
              className="sm:hidden h-8 w-8 rounded-full bg-white border border-[#DCE7E3] hover:border-[#087C80] text-[#102A35] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center justify-center gap-2">
              {services.map((item, idx) => (
                <button
                  key={`dot-${activeTab}-${item.id}`}
                  type="button"
                  onClick={() => handleGoToSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${item.title}`}
                  className={`h-2.5 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                    idx === currentSlide
                      ? 'w-8 bg-[#087C80]'
                      : 'w-2.5 bg-[#DCE7E3] hover:bg-[#BCE1DA]'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleNextSlide}
              aria-label="Next feature"
              className="sm:hidden h-8 w-8 rounded-full bg-white border border-[#DCE7E3] hover:border-[#087C80] text-[#102A35] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Container>
    </section>
  );
};
