import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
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
    image: '/images/service-bars.jpg',
    link: '/register?role=founder',
    linkText: 'Recruit Testers',
  },
  {
    id: 'actionable-insights',
    title: 'Actionable Insights',
    description:
      'Receive structured feedback and actionable reports to improve your product faster.',
    image: '/images/service-waves.jpg',
    link: '/register?role=founder',
    linkText: 'Explore Insights',
  },
  {
    id: 'build-community',
    title: 'Build Your Community',
    description:
      'Create a loyal user base and turn early testers into long-term advocates.',
    image: '/images/service-community.jpg',
    link: '/register?role=founder',
    linkText: 'Grow Advocates',
  },
  {
    id: 'showcase-startup',
    title: 'Showcase Your Startup',
    description:
      'Get featured, gain visibility and connect with investors and industry experts.',
    image: '/images/service-star.jpg',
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
    image: '/images/service-laptop.jpg',
    link: '/tester/discover',
    linkText: 'Browse Campaigns',
  },
  {
    id: 'seamless-apply',
    title: 'Seamless Applications',
    description:
      'Apply with your testing profile, hardware configurations, and answers tailored to founders.',
    image: '/images/service-bars.jpg',
    link: '/register?role=tester',
    linkText: 'Join as Tester',
  },
  {
    id: 'guided-tasks',
    title: 'Guided Testing Tasks',
    description:
      'Follow clear, task-oriented test objectives to exercise key product features and usability flows.',
    image: '/images/service-waves.jpg',
    link: '/tester/discover',
    linkText: 'View Tasks',
  },
  {
    id: 'build-reputation',
    title: 'Build Your Reputation',
    description:
      'Earn recognition for high-impact bug reports, unlock exclusive rewards, and become a trusted beta specialist.',
    image: '/images/service-star.jpg',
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
            INTERACTIVE SPOTLIGHT CAROUSEL
            ===================================================================== */}
        <div
          className={`space-y-5 transition-all duration-700 ease-out ${
            hasEnteredView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Main Carousel Track Frame */}
          <div className="relative rounded-3xl bg-white border border-[#DCE7E3] shadow-sm overflow-hidden">
            {/* Top Teal Accent Bar */}
            <div className="h-1 w-full bg-gradient-to-r from-[#07545A] via-[#087C80] to-[#BCE1DA]" />

            {/* Left / Right Arrows Positioned Directly on Carousel */}
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label="Previous feature"
              className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-white/95 backdrop-blur-xs border border-[#DCE7E3] hover:border-[#087C80] hover:bg-[#D7EFEB] text-[#102A35] flex items-center justify-center transition-all cursor-pointer shadow-sm"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <button
              type="button"
              onClick={handleNextSlide}
              aria-label="Next feature"
              className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-white/95 backdrop-blur-xs border border-[#DCE7E3] hover:border-[#087C80] hover:bg-[#D7EFEB] text-[#102A35] flex items-center justify-center transition-all cursor-pointer shadow-sm"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            {/* Sliding Viewport */}
            <div className="overflow-hidden">
              <div
                className="flex transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${currentSlide * 100}%)` }}
              >
                {services.map((item) => (
                  <div
                    key={`${activeTab}-${item.id}`}
                    className="w-full shrink-0 px-14 sm:px-16 lg:px-20 py-7 sm:py-9 lg:py-10"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
                      {/* Left: Content & Action */}
                      <div className="lg:col-span-6 space-y-5 relative">
                        <div className="space-y-3">
                          <h3 className="text-2xl sm:text-3xl font-extrabold text-[#102A35] tracking-tight leading-tight">
                            {item.title}
                          </h3>
                          <p className="text-sm sm:text-base text-[#52656B] leading-relaxed max-w-xl">
                            {item.description}
                          </p>
                        </div>

                        <div className="pt-1 flex flex-wrap items-center gap-4">
                          <Link
                            to={item.link}
                            className="group inline-flex items-center space-x-2.5 px-5 py-2.5 rounded-full bg-[#07545A] hover:bg-[#087C80] text-white text-xs sm:text-sm font-bold shadow-xs transition-all"
                          >
                            <span>{item.linkText}</span>
                            <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                          </Link>
                        </div>
                      </div>

                      {/* Right: 3D Artwork Frame */}
                      <div className="lg:col-span-6 flex justify-center lg:justify-end">
                        <div className="relative w-full max-w-[340px] sm:max-w-[380px] aspect-square rounded-2xl overflow-hidden bg-white border border-[#DCE7E3] shadow-xs">
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Clickable Pagination Dots */}
          <div className="flex items-center justify-center gap-2">
            {services.map((item, idx) => (
              <button
                key={`dot-${activeTab}-${item.id}`}
                type="button"
                onClick={() => handleGoToSlide(idx)}
                aria-label={`Go to slide ${idx + 1}: ${item.title}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  idx === currentSlide
                    ? 'w-7 bg-[#087C80]'
                    : 'w-2.5 bg-[#DCE7E3] hover:bg-[#BCE1DA]'
                }`}
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
};
