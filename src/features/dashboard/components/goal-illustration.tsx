import { useTranslations } from 'next-intl'

/**
 * The empty goal card's illustration (presentation
 * `StudioGoalVectorIllustration` @ af4966f): a monitor showing a goal bar,
 * a target, a microphone, coins and a donation chip. Decorative. Its
 * colours are palette tokens (gradient stops take `currentColor` from a
 * `text-*` class): the prototype's slate, blue, indigo, sky, emerald,
 * yellow and pink are mapped to the nearest `ink`, `brand`, `violet`,
 * `money`, `amber` and `red` steps (presentation-mapping, FQ-8). The chip's
 * sample amount is the design's own copy, in the message files.
 */
export function GoalIllustration({ className }: { className?: string }) {
  const t = useTranslations('panel.dashboard.goal.empty')
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="dash-goal-glow" cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor="currentColor"
            stopOpacity="0.22"
            className="text-brand-500"
          />
          <stop
            offset="60%"
            stopColor="currentColor"
            stopOpacity="0.1"
            className="text-violet-600"
          />
          <stop
            offset="100%"
            stopColor="currentColor"
            stopOpacity="0"
            className="text-brand-500"
          />
        </radialGradient>
        <linearGradient
          id="dash-goal-monitor"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="currentColor" className="text-ink-800" />
          <stop
            offset="100%"
            stopColor="currentColor"
            className="text-ink-900"
          />
        </linearGradient>
        <linearGradient id="dash-goal-screen" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="currentColor" className="text-ink-900" />
          <stop
            offset="100%"
            stopColor="currentColor"
            className="text-ink-950"
          />
        </linearGradient>
        <linearGradient
          id="dash-goal-progress"
          x1="100%"
          y1="0%"
          x2="0%"
          y2="0%"
        >
          <stop
            offset="0%"
            stopColor="currentColor"
            className="text-brand-600"
          />
          <stop
            offset="50%"
            stopColor="currentColor"
            className="text-violet-600"
          />
          <stop
            offset="100%"
            stopColor="currentColor"
            className="text-money-500"
          />
        </linearGradient>
        <linearGradient id="dash-goal-coin" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop
            offset="0%"
            stopColor="currentColor"
            className="text-brand-500"
          />
          <stop
            offset="100%"
            stopColor="currentColor"
            className="text-brand-700"
          />
        </linearGradient>
        <linearGradient id="dash-goal-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop
            offset="0%"
            stopColor="currentColor"
            className="text-amber-300"
          />
          <stop
            offset="100%"
            stopColor="currentColor"
            className="text-amber-600"
          />
        </linearGradient>
        <linearGradient id="dash-goal-mic" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" className="text-ink-700" />
          <stop
            offset="100%"
            stopColor="currentColor"
            className="text-ink-900"
          />
        </linearGradient>
        <filter
          id="dash-goal-shadow"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodOpacity="0.18" />
        </filter>
        <filter
          id="dash-goal-coin-glow"
          x="-30%"
          y="-30%"
          width="160%"
          height="160%"
        >
          <feDropShadow
            dx="0"
            dy="4"
            stdDeviation="4"
            floodColor="currentColor"
            floodOpacity="0.3"
            className="text-money-500"
          />
        </filter>
        <filter
          id="dash-goal-chip-shadow"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feDropShadow dx="0" dy="4" stdDeviation="5" floodOpacity="0.14" />
        </filter>
      </defs>

      {/* Glow and desk. */}
      <circle cx="180" cy="110" r="105" fill="url(#dash-goal-glow)" />
      <ellipse
        cx="180"
        cy="186"
        rx="145"
        ry="14"
        fillOpacity="0.06"
        className="dark:fill-opacity-[0.04] fill-ink-900 dark:fill-white"
      />
      <path
        d="M60 186 C 110 196, 250 196, 300 186"
        strokeOpacity="0.2"
        strokeWidth="1.5"
        strokeDasharray="4 4"
        className="stroke-brand-500"
      />

      {/* Monitor with a goal card on screen. */}
      <g filter="url(#dash-goal-shadow)">
        <path
          d="M158 178 L202 178 L194 152 L166 152 Z"
          className="fill-ink-650"
        />
        <ellipse cx="180" cy="178" rx="24" ry="4" className="fill-ink-800" />
        <rect
          x="110"
          y="58"
          width="140"
          height="92"
          rx="8"
          fill="url(#dash-goal-monitor)"
          strokeWidth="1.5"
          className="stroke-ink-600"
        />
        <rect
          x="115"
          y="63"
          width="130"
          height="82"
          rx="5"
          fill="url(#dash-goal-screen)"
        />
        <rect
          x="123"
          y="71"
          width="34"
          height="4"
          rx="2"
          fillOpacity="0.7"
          className="fill-ink-500"
        />
        <circle cx="235" cy="73" r="2.5" className="fill-money-500" />
        <rect
          x="123"
          y="80"
          width="114"
          height="34"
          rx="4"
          fillOpacity="0.6"
          strokeWidth="0.8"
          className="fill-ink-800 stroke-ink-650"
        />
        <rect
          x="129"
          y="86"
          width="46"
          height="3.5"
          rx="1.5"
          fillOpacity="0.85"
          className="fill-ink-200"
        />
        <rect
          x="207"
          y="86"
          width="24"
          height="3.5"
          rx="1.5"
          className="fill-brand-400"
        />
        <rect
          x="129"
          y="94"
          width="102"
          height="5"
          rx="2.5"
          className="fill-ink-900"
        />
        <rect
          x="129"
          y="94"
          width="76"
          height="5"
          rx="2.5"
          fill="url(#dash-goal-progress)"
        />
        <rect
          x="129"
          y="103"
          width="30"
          height="3"
          rx="1.5"
          fillOpacity="0.6"
          className="fill-ink-400"
        />
        <rect
          x="211"
          y="103"
          width="20"
          height="3"
          rx="1.5"
          fillOpacity="0.6"
          className="fill-ink-400"
        />
        <circle cx="180" cy="147" r="1.5" className="fill-brand-400" />
      </g>

      {/* Target with an arrow. */}
      <g filter="url(#dash-goal-shadow)">
        <circle
          cx="76"
          cy="98"
          r="32"
          strokeWidth="1.5"
          className="fill-white stroke-ink-200 dark:fill-ink-800 dark:stroke-ink-650"
        />
        <circle
          cx="76"
          cy="98"
          r="24"
          strokeWidth="1.2"
          className="fill-brand-50 stroke-violet-400 dark:fill-ink-800"
        />
        <circle cx="76" cy="98" r="16" className="fill-violet-600" />
        <circle cx="76" cy="98" r="8" className="fill-white" />
        <circle cx="76" cy="98" r="3.5" className="fill-red-500" />
        <path
          d="M42 66 L74 96"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="stroke-red-500"
        />
        <path d="M38 62 L46 63 L43 71 Z" className="fill-red-600" />
        <path d="M41 59 L49 60 L46 68 Z" className="fill-red-500" />
      </g>

      {/* Microphone. */}
      <g filter="url(#dash-goal-shadow)">
        <ellipse cx="282" cy="180" rx="18" ry="4.5" className="fill-ink-800" />
        <path
          d="M282 180 L282 128"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-ink-600"
        />
        <circle
          cx="282"
          cy="116"
          r="14"
          fill="none"
          strokeWidth="1.5"
          className="stroke-ink-500"
        />
        <rect
          x="276"
          y="98"
          width="12"
          height="26"
          rx="6"
          fill="url(#dash-goal-mic)"
          strokeWidth="1"
          className="stroke-ink-500"
        />
        <rect
          x="277.5"
          y="100"
          width="9"
          height="11"
          rx="4.5"
          fillOpacity="0.4"
          className="fill-ink-400"
        />
        <line
          x1="277"
          y1="105"
          x2="287"
          y2="105"
          strokeWidth="0.8"
          className="stroke-ink-800"
        />
        <line
          x1="277"
          y1="108"
          x2="287"
          y2="108"
          strokeWidth="0.8"
          className="stroke-ink-800"
        />
        <path
          d="M260 106 C 255 112, 255 120, 260 126"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.8"
          className="stroke-brand-500"
        />
        <path
          d="M254 100 C 246 110, 246 126, 254 132"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="2 2"
          fill="none"
          opacity="0.5"
          className="stroke-brand-500"
        />
      </g>

      {/* Support coin with a heart. */}
      <g filter="url(#dash-goal-coin-glow)">
        <circle
          cx="106"
          cy="46"
          r="13"
          fill="url(#dash-goal-coin)"
          strokeWidth="1.2"
          className="stroke-white"
        />
        <path
          d="M106 51.2 C105.6 51.2 100.5 47.7 100.5 44.3 C100.5 42.6 101.8 41.3 103.4 41.3 C104.5 41.3 105.4 41.9 106 42.8 C106.6 41.9 107.5 41.3 108.6 41.3 C110.2 41.3 111.5 42.6 111.5 44.3 C111.5 47.7 106.4 51.2 106 51.2 Z"
          className="fill-white"
        />
      </g>

      {/* Gold coin. */}
      <g filter="url(#dash-goal-shadow)">
        <circle
          cx="56"
          cy="148"
          r="9"
          fill="url(#dash-goal-gold)"
          strokeWidth="0.8"
          className="stroke-amber-100"
        />
        <circle
          cx="56"
          cy="148"
          r="6.5"
          fill="none"
          strokeWidth="0.7"
          strokeDasharray="1.5 1.5"
          className="stroke-amber-600"
        />
        <text
          x="56"
          y="151.5"
          textAnchor="middle"
          fontSize="7"
          fontWeight="bold"
          className="fill-amber-700"
        >
          T
        </text>
      </g>

      {/* Donation chip. */}
      <g filter="url(#dash-goal-chip-shadow)">
        <rect
          x="210"
          y="32"
          width="94"
          height="22"
          rx="11"
          strokeWidth="1"
          className="fill-white stroke-ink-200 dark:fill-ink-800 dark:stroke-ink-650"
        />
        <circle cx="221" cy="43" r="6" className="fill-red-100" />
        <path
          d="M221 45.2 L218.8 43 C218 42.2 218 41 218.8 40.2 C219.6 39.4 220.8 39.4 221.6 40.2 L221 40.8 L220.4 40.2 C219.6 39.4 218.4 39.4 217.6 40.2"
          transform="translate(1.5, 0.5) scale(0.85)"
          className="fill-red-500"
        />
        <text
          x="232"
          y="46.5"
          fontSize="8"
          fontWeight="bold"
          className="fill-ink-900 font-sans dark:fill-white"
        >
          {t('illustrationDonation')}
        </text>
      </g>

      {/* Sparkles and dots. */}
      <path
        d="M178 30 L180 37 L187 39 L180 41 L178 48 L176 41 L169 39 L176 37 Z"
        opacity="0.9"
        className="fill-amber-400"
      />
      <path
        d="M312 76 L313.5 81 L318.5 82.5 L313.5 84 L312 89 L310.5 84 L305.5 82.5 L310.5 81 Z"
        opacity="0.85"
        className="fill-violet-400"
      />
      <path
        d="M128 162 L129.5 166 L133.5 167 L129.5 168 L128 172 L126.5 168 L122.5 167 L126.5 166 Z"
        opacity="0.85"
        className="fill-money-400"
      />
      <circle
        cx="140"
        cy="42"
        r="1.5"
        opacity="0.7"
        className="fill-brand-400"
      />
      <circle cx="268" cy="62" r="1.5" opacity="0.7" className="fill-red-400" />
      <circle
        cx="92"
        cy="132"
        r="1.2"
        opacity="0.7"
        className="fill-amber-400"
      />
      <circle
        cx="320"
        cy="146"
        r="1.5"
        opacity="0.6"
        className="fill-brand-400"
      />
    </svg>
  )
}
