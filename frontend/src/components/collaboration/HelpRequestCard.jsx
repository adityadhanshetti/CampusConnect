import { Link } from 'react-router-dom'
import { Bookmark, CalendarDays, Users } from 'lucide-react'
import Avatar from '../common/Avatar'
import Badge, { STATUS_TONE } from '../common/Badge'
import SkillChips from '../common/SkillChips'
import { assistanceLabel, label } from '../../utils/constants'
import { formatDate, timeAgo } from '../../utils/format'

export default function HelpRequestCard({ item, onToggleSave, compact = false }) {
  const owner = item.owner
  return (
    <article className="card relative p-5 transition-shadow duration-150 hover:shadow-float">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={owner?.fullName} src={owner?.photoUrl} size="sm" />
          <div className="min-w-0 text-[13px]">
            <Link to={`/profile/${owner?.id}`} className="relative z-10 block truncate font-medium text-ink hover:underline">
              {owner?.fullName}
            </Link>
            <p className="truncate text-ink-3">
              {owner?.department} · {timeAgo(item.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {item.status !== 'OPEN' && <Badge tone={STATUS_TONE[item.status]}>{label(item.status)}</Badge>}
          {onToggleSave && (
            <button
              onClick={() => onToggleSave(item)}
              aria-label={item.saved ? 'Remove bookmark' : 'Bookmark this request'}
              aria-pressed={item.saved}
              className="relative z-10 rounded-md p-1.5 text-ink-3 transition-colors duration-150 hover:bg-raised hover:text-ink"
            >
              <Bookmark size={18} strokeWidth={1.5} className={item.saved ? 'fill-accent text-accent' : ''} />
            </button>
          )}
        </div>
      </div>

      <Link to={`/help-requests/${item.id}`} className="mt-3 block after:absolute after:inset-0 after:content-['']">
        <h3 className="text-[17px] leading-snug text-ink">{item.title}</h3>
      </Link>
      {!compact && <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{item.description}</p>}

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="accent">{item.category}</Badge>
        <Badge>{label(item.difficulty)}</Badge>
        <Badge>{assistanceLabel(item.assistanceType)}</Badge>
      </div>

      <SkillChips skills={item.requiredSkills} className="mt-3" max={compact ? 4 : 8} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] text-ink-3">
        <span className="inline-flex items-center gap-1.5">
          <Users size={14} strokeWidth={1.5} />
          {item.collaborationType === 'GROUP' ? `Group, ${item.collaboratorsNeeded} collaborators` : 'One collaborator'}
        </span>
        {item.expectedCompletionDate && (
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={14} strokeWidth={1.5} /> By {formatDate(item.expectedCompletionDate)}
          </span>
        )}
        {item.relevance > 0 && <span className="font-medium text-match">You have {item.relevance}% of the skills</span>}
        {item.myRequestStatus && (
          <Badge tone={STATUS_TONE[item.myRequestStatus]} className="relative z-10">
            You: {label(item.myRequestStatus)}
          </Badge>
        )}
      </div>
    </article>
  )
}
