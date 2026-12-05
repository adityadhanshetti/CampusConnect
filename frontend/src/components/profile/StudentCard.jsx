import { Link } from 'react-router-dom'
import { Send } from 'lucide-react'
import Avatar from '../common/Avatar'
import Badge, { STATUS_TONE } from '../common/Badge'
import Button from '../common/Button'
import MatchMeter from '../common/MatchMeter'
import { RatingSummary } from '../common/Rating'
import SkillChips from '../common/SkillChips'
import { label } from '../../utils/constants'

/** One student, used on Explore, mentors and recommendation lists. Pass `match` to show why they were suggested. */
export default function StudentCard({ student, match, onRequest, requestLabel = 'Send request', extra }) {
  return (
    <article className="card flex flex-col gap-4 p-5 transition-shadow duration-150 hover:shadow-float">
      <div className="flex items-start gap-3">
        <Link to={`/profile/${student.id}`} aria-label={`Open ${student.fullName}'s profile`}>
          <Avatar name={student.fullName} src={student.photoUrl} size="lg" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/profile/${student.id}`} className="block truncate text-[15px] font-medium text-ink hover:underline">
            {student.fullName}
          </Link>
          <p className="truncate text-[13px] text-ink-2">
            {student.department}
            {student.academicYear && ` · ${student.academicYear}`}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <RatingSummary avg={student.avgRating} count={student.ratingCount} />
          </div>
        </div>
        {student.availability && (
          <Badge tone={STATUS_TONE[student.availability]} dot>
            {label(student.availability)}
          </Badge>
        )}
      </div>

      {match && <MatchMeter score={match.score} breakdown={match.breakdown} />}

      {student.bio && !match && <p className="line-clamp-2 text-sm text-ink-2">{student.bio}</p>}

      <div className="space-y-2">
        <SkillChips skills={student.skills} highlight={match?.matchingSkills || []} />
        {match?.commonInterests?.length > 0 && (
          <p className="text-[13px] text-ink-2">
            <span className="text-ink-3">Shared interests: </span>
            {match.commonInterests.join(', ')}
          </p>
        )}
        {match?.experienceNote && <p className="text-[13px] text-ink-3">{match.experienceNote}</p>}
      </div>

      {extra}

      {onRequest && (
        <div className="mt-auto flex gap-2 pt-1">
          <Button size="sm" onClick={() => onRequest(student)} className="flex-1">
            <Send size={14} strokeWidth={1.5} /> {requestLabel}
          </Button>
          <Button size="sm" variant="secondary" to={`/profile/${student.id}`}>
            View profile
          </Button>
        </div>
      )}
    </article>
  )
}
