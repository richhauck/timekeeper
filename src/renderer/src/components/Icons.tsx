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
  <svg width={size} height={size} viewBox="0 0 500 500" fill="#fff" aria-hidden="true">
    <rect width="500" height="500" rx="90" fill="#2457c5" />
    <path d="M345.45,191.61l-5.42-5.42c-3.65-3.65-9.62-3.65-13.27,0l-42.23,42.23c-2.53-.77-5.22-1.19-8.01-1.19s-5.73.46-8.37,1.3l-29.53-29.52c-3.31-3.31-8.72-3.31-12.03,0l-6.66,6.66c-3.31,3.31-3.31,8.72,0,12.03l29.98,29.98c-.6,2.26-.93,4.64-.93,7.09,0,15.2,12.33,27.53,27.54,27.53s27.53-12.33,27.53-27.53c0-2.59-.36-5.09-1.03-7.46l42.43-42.43C349.1,201.23,349.1,195.26,345.45,191.61Z" />
    <path d="M169.41,284.55c-3.65-11.08-5.64-22.91-5.64-35.2,0-62.06,50.49-112.55,112.54-112.55s112.55,50.49,112.55,112.55c0,19.42-4.95,37.72-13.65,53.68l34.22-34.22c4.13-4.13,9-7.26,14.32-9.3.23-3.36.35-6.75.35-10.16,0-74.14-54.58-135.52-125.76-146.16v-17.82h27.4c6.13,0,11.15-5.02,11.15-11.16v-10.73c0-6.14-5.02-11.16-11.15-11.16h-98.85c-6.13,0-11.15,5.02-11.15,11.16v10.73c0,6.14,5.02,11.16,11.15,11.16h27.4v17.82c-71.18,10.64-125.77,72.02-125.77,146.16,0,12.34,1.53,24.32,4.38,35.78,3.41-.37,6.96-.58,10.66-.58H169.41Z" />
    <path d="M458.06,282.35H458.06c-5.02-5.03-11.59-7.88-18.5-8.03-6.76-.14-13.03,2.32-17.67,6.95l-43.44,43.43-49.61,45.72h-85.04s-28.69-1.03-28.69-1.03l15.96-14.55c1.07-.97,2.05-1.97,2.94-2.99.03-.04.06-.07.09-.11.39-.45.77-.9,1.12-1.36l2.65-3.41h65.78c11.57,0,20.98-10.05,20.98-22.4s-9.41-22.4-20.98-22.4h-160.09c-1.79,0-3.53.06-5.24.17,0,0,0,0,0,0-.25.02-.49.05-.74.07l32.39,124.22,164.21.9c2.85-.01,10.56-2.93,12.62-4.97l87.09-78.84h.02s25.22-25.2,25.22-25.2c4.64-4.64,7.11-10.91,6.96-17.67C465.94,293.94,463.09,287.37,458.06,282.35Z" />
    <polygon points="111.65 281.25 33.9 281.25 77.21 447.33 154.95 447.33 111.65 281.25" />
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
