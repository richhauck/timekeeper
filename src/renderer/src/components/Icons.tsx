import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 18, ...rest }: P) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    ...rest
  }
}

export const TimerIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2.5M9 2h6" />
  </svg>
)
export const ReportsIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 20V11M12 20V5M19 20v-6M3 20h18" />
  </svg>
)
export const ProjectsIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </svg>
)
export const SettingsIcon = (p: P) => (
  <svg {...base({ size: 20, ...p })}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
)
export const SearchIcon = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
)
export const TrashIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
)
export const ChevronDown = (p: P) => (
  <svg {...base({ size: 14, strokeWidth: 2, ...p })}>
    <path d="M6 9l6 6 6-6" />
  </svg>
)
export const ChevronLeft = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <path d="M15 6l-6 6 6 6" />
  </svg>
)
export const ChevronRight = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <path d="M9 6l6 6-6 6" />
  </svg>
)
export const DownloadIcon = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </svg>
)
export const CloseIcon = (p: P) => (
  <svg {...base({ size: 14, strokeWidth: 2, ...p })}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)
export const PencilIcon = (p: P) => (
  <svg {...base({ size: 12, strokeWidth: 2.2, ...p })}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </svg>
)
export const InfoIcon = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
)
export const GripIcon = () => (
  <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" aria-hidden="true" style={{ color: 'var(--faint)' }}>
    {[3, 7, 11].map((y) => (
      <g key={y}>
        <circle cx="3" cy={y} r="1.3" />
        <circle cx="7" cy={y} r="1.3" />
      </g>
    ))}
  </svg>
)
export const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M2 1l11 6-11 6z" fill="currentColor" />
  </svg>
)
export const PauseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z" fill="currentColor" />
  </svg>
)
export const StopIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <rect width="14" height="14" rx="2" fill="currentColor" />
  </svg>
)
export const Logo = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
    <rect width="28" height="28" rx="8" fill="#2457C5" />
    <circle cx="14" cy="15" r="7" fill="none" stroke="#FFFFFF" strokeWidth="2" />
    <path d="M14 11v4l2.5 2M11 5h6" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
export const MonitorIcon = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
)
export const SunIcon = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
)
export const MoonIcon = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
)
export const ArchiveIcon = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <rect x="3" y="4" width="18" height="4" rx="1" />
    <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />
  </svg>
)
export const RestoreIcon = (p: P) => (
  <svg {...base({ size: 16, strokeWidth: 2, ...p })}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
  </svg>
)
