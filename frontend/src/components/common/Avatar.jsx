import { fileUrl, initials } from '../../utils/format'

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-lg',
  xl: 'size-24 text-3xl',
}

// Ink-toned backgrounds picked from the name, so the same person always gets the same tint
const TINTS = ['bg-[#e4e7f7] text-[#2f3a8a]', 'bg-[#e0efec] text-[#0f5f58]', 'bg-[#f3e9dc] text-[#7a4a12]', 'bg-[#ece6f2] text-[#53366e]', 'bg-[#e3ebf3] text-[#2b4a6b]']

export default function Avatar({ name, src, size = 'md', className = '' }) {
  const tint = TINTS[[...(name || '?')].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length]
  const url = fileUrl(src)
  return url ? (
    <img src={url} alt="" className={`${SIZES[size]} shrink-0 rounded-full object-cover ${className}`} loading="lazy" />
  ) : (
    <span
      aria-hidden
      className={`${SIZES[size]} ${tint} inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium ${className}`}
    >
      {initials(name)}
    </span>
  )
}
