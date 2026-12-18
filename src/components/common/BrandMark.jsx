/**
 * Original InkSpace SVG icon mark combining a digital page silhouette with an ink stroke.
 */
export function InkSpaceIcon({
  size = 32,
  variant = 'auto',
  className = '',
}) {
  const isLight = variant === 'light'
  const isDark = variant === 'dark'

  const bgFill = isLight
    ? '#FFFFFF'
    : isDark
      ? '#15171B'
      : 'var(--color-bg-elevated)'
  const borderStroke = isLight
    ? '#D6DCE5'
    : isDark
      ? '#30343C'
      : 'var(--color-border-default)'
  const pageStroke = isLight
    ? '#1F242B'
    : isDark
      ? '#F5F5F5'
      : 'var(--color-text-primary)'
  const accentFill = isLight
    ? '#1E8E5A'
    : isDark
      ? '#71D6A3'
      : 'var(--color-accent-primary)'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={['shrink-0', className].filter(Boolean).join(' ')}
    >
      <rect width="32" height="32" rx="8" fill={bgFill} />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="7.25"
        stroke={borderStroke}
        strokeWidth="1.5"
      />
      <path
        d="M9.5 7.5H18.5L22.5 11.5V23.5C22.5 24.3284 21.8284 25 21 25H9.5C8.67157 25 8 24.3284 8 23.5V9C8 8.17157 8.67157 7.5 9.5 7.5Z"
        stroke={pageStroke}
        strokeOpacity="0.32"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M11 20.5C12.8 18.2 14.5 15.2 16.4 13.5C18.1 12 20.3 11.5 22 10.5C21.2 12.7 20.6 14.8 18.8 16.6C17.2 18.2 14.5 19.6 11 20.5Z"
        fill={accentFill}
      />
      <circle cx="11.2" cy="20.6" r="1.5" fill={pageStroke} />
    </svg>
  )
}

/**
 * Displays the InkSpace logo mark and application wordmark.
 */
export function BrandMark({ compact = false, variant = 'auto' }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <InkSpaceIcon size={compact ? 28 : 32} variant={variant} />
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-[var(--color-text-primary)]">
          InkSpace
        </span>
      )}
    </div>
  )
}
