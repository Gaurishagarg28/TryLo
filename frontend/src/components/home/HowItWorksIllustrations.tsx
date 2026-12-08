import React from 'react';

export type WorkflowIllustrationId =
  | 'founder-setup'
  | 'founder-campaign'
  | 'founder-screening'
  | 'founder-resolve'
  | 'tester-discover'
  | 'tester-apply'
  | 'tester-tasks'
  | 'tester-feedback';

interface IllustrationProps {
  id: WorkflowIllustrationId;
  isActive?: boolean;
}

/**
 * Dimensional, brand-matched SVG illustrations for the "How TryLo Works" timeline cards.
 * Each graphic sits on a subtle circular mint pedestal to match TryLo's teal-and-ivory palette.
 */
export const WorkflowIllustration: React.FC<IllustrationProps> = ({ id, isActive = false }) => {
  const floatClass = isActive ? 'animate-float-slow' : '';

  switch (id) {
    case 'founder-setup':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="f1-screen" x1="50" y1="22" x2="128" y2="86" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#EBF7F5" />
            </linearGradient>
            <linearGradient id="f1-teal" x1="56" y1="24" x2="128" y2="106" gradientUnits="userSpaceOnUse">
              <stop stopColor="#0E9599" />
              <stop offset="1" stopColor="#07545A" />
            </linearGradient>
          </defs>
          {/* Pedestal shadow */}
          <ellipse cx="82" cy="112" rx="64" ry="15" fill="#E6F3F0" />
          <ellipse cx="82" cy="110" rx="54" ry="11" fill="#F2F9F7" />

          {/* Desk plant */}
          <g className={floatClass}>
            <path d="M31 87H49L46.5 103C46.2 104.7 44.7 106 43 106H37C35.3 106 33.8 104.7 33.5 103L31 87Z" fill="#CFEAE4" stroke="#8AC5B9" strokeWidth="1.5" />
            <ellipse cx="40" cy="87" rx="9" ry="2.5" fill="#EBF7F5" stroke="#8AC5B9" strokeWidth="1.2" />
            <path d="M40 86C40 78 36 72 30 71C31 78 35 83 40 86Z" fill="#0E9599" />
            <path d="M40 86C40 76 45 69 51 69C50 77 45 83 40 86Z" fill="#087C80" />
            <path d="M40 85C38 74 39 65 42 61C44 68 43 78 40 85Z" fill="#17A9AD" />
          </g>

          {/* Laptop */}
          <g className={floatClass}>
            {/* Screen frame */}
            <path d="M62 24C62 21.8 63.8 20 66 20L128 28C130 28.3 131.5 30 131.5 32V82C131.5 84.2 129.8 85.8 127.6 85.5L65.6 77.5C63.6 77.2 62 75.5 62 73.5V24Z" fill="#07545A" />
            <path d="M66 24.5L127 32.3V80.5L66 72.7V24.5Z" fill="url(#f1-screen)" />
            {/* Analytics bars on screen */}
            <rect x="74" y="34" width="22" height="4" rx="2" fill="#BCE1DA" />
            <rect x="74" y="42" width="14" height="3" rx="1.5" fill="#DCE7E3" />
            <rect x="74" y="54" width="8" height="14" rx="2" fill="#9ED6CB" />
            <rect x="86" y="47" width="8" height="22.5" rx="2" fill="#17A9AD" />
            <rect x="98" y="41" width="8" height="30" rx="2" fill="#087C80" />
            <rect x="110" y="36" width="8" height="36.5" rx="2" fill="#07545A" />

            {/* Keyboard base */}
            <path d="M63 76L129 84.5L103 108C101.2 109.6 98.7 110.2 96.4 109.7L41.5 98.2C39.2 97.7 38.6 94.8 40.4 93.2L63 76Z" fill="#CFEAE4" stroke="#8AC5B9" strokeWidth="1.5" />
            <path d="M66 81L114 88L101 99.5L53 91L66 81Z" fill="#8BC4B8" opacity="0.55" />
            <path d="M72 98.5L88 101.8L83 106L67 102.7L72 98.5Z" fill="#A8D8CE" />
          </g>
        </svg>
      );

    case 'founder-campaign':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="f2-board" x1="46" y1="16" x2="112" y2="104" gradientUnits="userSpaceOnUse">
              <stop stopColor="#149A9E" />
              <stop offset="1" stopColor="#07545A" />
            </linearGradient>
          </defs>
          {/* Pedestal */}
          <ellipse cx="82" cy="112" rx="60" ry="14" fill="#E6F3F0" />
          <ellipse cx="82" cy="110" rx="48" ry="10" fill="#F2F9F7" />

          {/* Clipboard */}
          <g transform="rotate(-6 78 62)" className={floatClass}>
            <rect x="44" y="20" width="66" height="84" rx="10" fill="url(#f2-board)" />
            <rect x="50" y="28" width="54" height="70" rx="6" fill="#FFFFFF" />
            {/* Clip */}
            <rect x="64" y="13" width="26" height="12" rx="5" fill="#07545A" stroke="#BCE1DA" strokeWidth="1.5" />
            <circle cx="77" cy="19" r="2.2" fill="#EBF7F5" />

            {/* Checklist items */}
            <rect x="57" y="40" width="11" height="11" rx="3" fill="#D7EFEB" stroke="#087C80" strokeWidth="1.3" />
            <path d="M59.8 45.5L61.8 47.5L65.5 43.2" stroke="#087C80" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="73" y="42" width="24" height="3.5" rx="1.75" fill="#102A35" opacity="0.2" />
            <rect x="73" y="48" width="16" height="2.5" rx="1.25" fill="#087C80" opacity="0.25" />

            <rect x="57" y="58" width="11" height="11" rx="3" fill="#D7EFEB" stroke="#087C80" strokeWidth="1.3" />
            <path d="M59.8 63.5L61.8 65.5L65.5 61.2" stroke="#087C80" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="73" y="60" width="24" height="3.5" rx="1.75" fill="#102A35" opacity="0.2" />
            <rect x="73" y="66" width="19" height="2.5" rx="1.25" fill="#087C80" opacity="0.25" />

            <rect x="57" y="76" width="11" height="11" rx="3" fill="#D7EFEB" stroke="#087C80" strokeWidth="1.3" />
            <path d="M59.8 81.5L61.8 83.5L65.5 79.2" stroke="#087C80" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="73" y="78" width="21" height="3.5" rx="1.75" fill="#102A35" opacity="0.2" />
            <rect x="73" y="84" width="14" height="2.5" rx="1.25" fill="#087C80" opacity="0.25" />
          </g>

          {/* Stopwatch */}
          <g className={floatClass}>
            <rect x="108" y="60" width="10" height="5" rx="2" fill="#07545A" />
            <circle cx="113" cy="87" r="22" fill="#087C80" stroke="#07545A" strokeWidth="2" />
            <circle cx="113" cy="87" r="16.5" fill="#FFFFFF" />
            <circle cx="113" cy="87" r="2.2" fill="#07545A" />
            <path d="M113 87V76.5" stroke="#07545A" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M113 87L120.5 91" stroke="#087C80" strokeWidth="2" strokeLinecap="round" />
            <circle cx="113" cy="73" r="1" fill="#8AC5B9" />
            <circle cx="127" cy="87" r="1" fill="#8AC5B9" />
            <circle cx="113" cy="101" r="1" fill="#8AC5B9" />
            <circle cx="99" cy="87" r="1" fill="#8AC5B9" />
          </g>
        </svg>
      );

    case 'founder-screening':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="f3-person" x1="56" y1="24" x2="100" y2="108" gradientUnits="userSpaceOnUse">
              <stop stopColor="#16A3A7" />
              <stop offset="1" stopColor="#07545A" />
            </linearGradient>
            <linearGradient id="f3-side" x1="30" y1="44" x2="56" y2="98" gradientUnits="userSpaceOnUse">
              <stop stopColor="#4BB6B2" />
              <stop offset="1" stopColor="#087C80" />
            </linearGradient>
          </defs>
          {/* Pedestal */}
          <ellipse cx="80" cy="112" rx="62" ry="15" fill="#E6F3F0" />
          <ellipse cx="80" cy="110" rx="50" ry="10.5" fill="#F2F9F7" />

          {/* Left person */}
          <circle cx="43" cy="54" r="11" fill="url(#f3-side)" />
          <path d="M24 92C24 79.5 32.5 71 43 71C53.5 71 62 79.5 62 92V98C62 100.2 60.2 102 58 102H28C25.8 102 24 100.2 24 98V92Z" fill="url(#f3-side)" />

          {/* Right person */}
          <circle cx="116" cy="56" r="10.5" fill="url(#f3-side)" />
          <path d="M98 92C98 80 106 72 116 72C126 72 134 80 134 92V98C134 100.2 132.2 102 130 102H102C99.8 102 98 100.2 98 98V92Z" fill="url(#f3-side)" />

          {/* Center highlighted person */}
          <g className={floatClass}>
            <circle cx="79" cy="41" r="15.5" fill="url(#f3-person)" stroke="#FFFFFF" strokeWidth="2.5" />
            <path d="M51 94C51 77.5 63.5 65 79 65C94.5 65 107 77.5 107 94V102C107 104.8 104.8 107 102 107H56C53.2 107 51 104.8 51 102V94Z" fill="url(#f3-person)" stroke="#FFFFFF" strokeWidth="2.5" />
          </g>

          {/* Verified checkmark badge */}
          <g className={floatClass}>
            <circle cx="114" cy="91" r="17" fill="#FFFFFF" stroke="#BCE1DA" strokeWidth="2" />
            <circle cx="114" cy="91" r="12" fill="#087C80" />
            <path d="M108.5 91.2L112.2 94.9L119.8 87.3" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      );

    case 'founder-resolve':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="f4-shield" x1="50" y1="22" x2="112" y2="106" gradientUnits="userSpaceOnUse">
              <stop stopColor="#16A3A7" />
              <stop offset="1" stopColor="#07545A" />
            </linearGradient>
          </defs>
          {/* Pedestal */}
          <ellipse cx="80" cy="113" rx="58" ry="14" fill="#E6F3F0" />
          <ellipse cx="80" cy="111" rx="46" ry="10" fill="#F2F9F7" />

          {/* Back orbital arc */}
          <path d="M37 78C33 65 51 54 78 52C105 50 126 57 125 69" stroke="#78C2B7" strokeWidth="2" strokeLinecap="round" opacity="0.65" />

          {/* Shield */}
          <g className={floatClass}>
            <path d="M80 22L112 34V63C112 83.5 98.2 99.5 80 106C61.8 99.5 48 83.5 48 63V34L80 22Z" fill="url(#f4-shield)" />
            <path d="M80 28L106 38V62.5C106 79.8 94.5 93.2 80 99C65.5 93.2 54 79.8 54 62.5V38L80 28Z" fill="#0B7D81" stroke="#6EC5BC" strokeWidth="1.2" />
            {/* Checkmark */}
            <path d="M68.5 64L76.5 72L92.5 55.5" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          {/* Front orbital arc */}
          <path d="M37 78C40 90 61 96 86 93C109 90.5 126 80 125 69" stroke="#087C80" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="122" cy="76" r="3.2" fill="#087C80" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      );

    case 'tester-discover':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <ellipse cx="80" cy="112" rx="60" ry="14" fill="#E6F3F0" />
          <g className={floatClass}>
            <rect x="34" y="28" width="70" height="50" rx="10" fill="#FFFFFF" stroke="#BCE1DA" strokeWidth="2" />
            <rect x="44" y="39" width="22" height="14" rx="4" fill="#D7EFEB" />
            <rect x="72" y="40" width="22" height="4" rx="2" fill="#087C80" opacity="0.35" />
            <rect x="72" y="48" width="14" height="3" rx="1.5" fill="#DCE7E3" />
            <rect x="44" y="61" width="50" height="6" rx="3" fill="#EBF7F5" />

            <circle cx="102" cy="70" r="24" fill="#FFFFFF" stroke="#087C80" strokeWidth="4.5" />
            <circle cx="102" cy="70" r="16" fill="#EBF7F5" />
            <path d="M95 70L100 75L110 64" stroke="#087C80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M120 88L133 101" stroke="#07545A" strokeWidth="6" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'tester-apply':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <ellipse cx="80" cy="112" rx="60" ry="14" fill="#E6F3F0" />
          <g className={floatClass}>
            <rect x="38" y="24" width="76" height="80" rx="12" fill="#FFFFFF" stroke="#BCE1DA" strokeWidth="2" />
            <circle cx="58" cy="46" r="10" fill="#087C80" />
            <rect x="74" y="40" width="28" height="4.5" rx="2.2" fill="#102A35" opacity="0.25" />
            <rect x="74" y="48" width="20" height="3.5" rx="1.75" fill="#087C80" opacity="0.3" />
            <rect x="48" y="65" width="24" height="10" rx="5" fill="#D7EFEB" />
            <rect x="76" y="65" width="26" height="10" rx="5" fill="#EBF7F5" />
            <rect x="48" y="83" width="56" height="12" rx="6" fill="#087C80" />
            <circle cx="116" cy="84" r="15" fill="#07545A" stroke="#FFFFFF" strokeWidth="2.5" />
            <path d="M110.5 84.2L114.2 87.9L121.8 80.3" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      );

    case 'tester-tasks':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <ellipse cx="80" cy="112" rx="60" ry="14" fill="#E6F3F0" />
          <g className={floatClass}>
            <rect x="34" y="26" width="92" height="76" rx="12" fill="#FFFFFF" stroke="#BCE1DA" strokeWidth="2" />
            <rect x="44" y="37" width="72" height="16" rx="6" fill="#EBF7F5" stroke="#BCE1DA" strokeWidth="1.2" />
            <circle cx="54" cy="45" r="5" fill="#087C80" />
            <path d="M51.8 45.2L53.3 46.7L56.5 43.4" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="64" y="43" width="34" height="4" rx="2" fill="#07545A" opacity="0.35" />

            <rect x="44" y="59" width="72" height="15" rx="6" fill="#F8FBFA" stroke="#DCE7E3" strokeWidth="1.2" />
            <circle cx="54" cy="66.5" r="5" fill="#087C80" />
            <rect x="64" y="64.5" width="40" height="4" rx="2" fill="#102A35" opacity="0.2" />

            <rect x="44" y="80" width="72" height="15" rx="6" fill="#F8FBFA" stroke="#DCE7E3" strokeWidth="1.2" />
            <circle cx="54" cy="87.5" r="5" fill="#D7EFEB" stroke="#087C80" strokeWidth="1.4" />
            <rect x="64" y="85.5" width="30" height="4" rx="2" fill="#102A35" opacity="0.18" />
          </g>
        </svg>
      );

    case 'tester-feedback':
      return (
        <svg viewBox="0 0 160 136" fill="none" className="w-full h-full overflow-visible" aria-hidden="true">
          <ellipse cx="80" cy="112" rx="60" ry="14" fill="#E6F3F0" />
          <g className={floatClass}>
            <path d="M80 22L106 35V62C106 80 94 94 80 100C66 94 54 80 54 62V35L80 22Z" fill="#087C80" />
            <path d="M80 35L85.5 47.5L99 49L89 58.2L91.8 71.5L80 64.8L68.2 71.5L71 58.2L61 49L74.5 47.5L80 35Z" fill="#FFFFFF" />
            <circle cx="114" cy="40" r="13" fill="#FFFFFF" stroke="#BCE1DA" strokeWidth="2" />
            <path d="M109 40L112.5 43.5L119.5 36.5" stroke="#087C80" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      );
  }
};
