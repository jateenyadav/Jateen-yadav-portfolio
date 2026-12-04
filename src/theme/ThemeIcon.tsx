/**
 * A small picture of each theme for the switcher menu, drawn in that theme's own colours:
 * `ink` and `accent` on the theme's background (the tile behind it).
 */
type Props = { id: string; ink: string; accent: string; bg: string }

export default function ThemeIcon({ id, ink, accent, bg }: Props) {
  const common = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true } as const
  switch (id) {
    case 'assembly': // a printed sheet: halftone dots + the orange print bar
      return (
        <svg {...common}>
          <rect x="4.5" y="2.5" width="15" height="19" stroke={ink} strokeWidth="1.5" />
          {[
            [8, 6.5, 1.3],
            [12, 6.5, 1.6],
            [16, 6.5, 1.1],
            [8, 10.5, 1.6],
            [12, 10.5, 1.9],
            [16, 10.5, 1.4],
            [8, 14.5, 1.1],
            [12, 14.5, 1.4],
            [16, 14.5, 0.9],
          ].map(([cx, cy, r]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={ink} />
          ))}
          <rect x="4.5" y="17.5" width="15" height="4" fill={accent} />
        </svg>
      )
    case 'levelup': // a pixel gamepad
      return (
        <svg {...common} shapeRendering="crispEdges">
          <path d="M5 7h14v2h2v8h-2v1h-4v-2H9v2H5v-1H3V9h2z" fill={ink} />
          <path d="M6 11h2V9h2v2h2v2h-2v2H8v-2H6z" fill={bg} />
          <rect x="15" y="10" width="2" height="2" fill={accent} />
          <rect x="17" y="12" width="2" height="2" fill={accent} />
        </svg>
      )
    case 'chess': // a rook
      return (
        <svg {...common}>
          <path d="M6 3h3v2h2V3h2v2h2V3h3v5l-2 2v7l2 2v2H6v-2l2-2v-7L6 8z" fill={ink} />
          <rect x="6" y="19" width="12" height="2" fill={accent} />
        </svg>
      )
    case 'mono': // black & white
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" stroke={ink} strokeWidth="1.5" />
          <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill={ink} />
          <circle cx="8.5" cy="11" r="1.4" fill={ink} />
          <circle cx="15.5" cy="11" r="1.4" fill={bg} />
        </svg>
      )
    case 'orbit': // a sun with a planet on its orbit
      return (
        <svg {...common}>
          <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-20 12 12)" stroke={ink} strokeWidth="1.3" />
          <circle cx="12" cy="12" r="4" fill={accent} />
          <circle cx="20.2" cy="8.6" r="1.8" fill={ink} />
        </svg>
      )
    case 'signal': // particles gathering into a ring
      return (
        <svg {...common}>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2
            return <circle key={i} cx={12 + Math.cos(a) * 7} cy={12 + Math.sin(a) * 7} r={i % 3 === 0 ? 1.5 : 1} fill={i % 3 === 0 ? accent : ink} />
          })}
          {[
            [3, 4],
            [21, 3.5],
            [20.5, 20],
            [3.5, 20.5],
          ].map(([cx, cy]) => (
            <circle key={`${cx}`} cx={cx} cy={cy} r="0.8" fill={ink} opacity="0.6" />
          ))}
          <circle cx="12" cy="12" r="2" fill={accent} />
        </svg>
      )
    case 'flow': // a liquid drop over a wave
      return (
        <svg {...common}>
          <path d="M12 2.5C9 7 7 9.6 7 12.5a5 5 0 0 0 10 0c0-2.9-2-5.5-5-10z" fill={accent} />
          <path d="M2.5 19.5c2.4-2 4.7-2 7 0s4.6 2 7 0 4.6-2 5 0" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )
    case 'prism': // a prism splitting a ray of light
      return (
        <svg {...common}>
          <path d="M1.5 13.5 8 12" stroke={ink} strokeWidth="1.3" />
          <path d="M12 4 19.5 18h-15z" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M14.5 11.5 22.5 9M15 13 22.5 13M15 14.5 22.5 17" stroke={accent} strokeWidth="1.3" />
        </svg>
      )
    case 'atlas': // a globe with a location pin
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" stroke={ink} strokeWidth="1.4" />
          <ellipse cx="12" cy="12" rx="3.6" ry="8.5" stroke={ink} strokeWidth="1.1" />
          <path d="M3.5 12h17M5 7.5h14M5 16.5h14" stroke={ink} strokeWidth="1.1" />
          <circle cx="16" cy="8" r="2.2" fill={accent} />
        </svg>
      )
    case 'blocks': // an isometric block
      return (
        <svg {...common}>
          <path d="M12 3 20.5 7.5 12 12 3.5 7.5z" fill={accent} />
          <path d="M3.5 7.5 12 12v9l-8.5-4.5z" fill={ink} />
          <path d="M20.5 7.5 12 12v9l8.5-4.5z" fill={ink} opacity="0.72" />
        </svg>
      )
    case 'retro': // an old computer screen with a prompt
      return (
        <svg {...common}>
          <rect x="2.5" y="3.5" width="19" height="13" rx="1.5" stroke={ink} strokeWidth="1.5" />
          <path d="m6 8 2.5 2L6 12" stroke={accent} strokeWidth="1.5" />
          <path d="M10.5 12.5h4" stroke={accent} strokeWidth="1.5" />
          <path d="M9 20.5h6M12 16.5v4" stroke={ink} strokeWidth="1.5" />
        </svg>
      )
    default:
      return null
  }
}
