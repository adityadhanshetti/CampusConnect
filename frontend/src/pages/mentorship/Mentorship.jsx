import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap, Search } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Avatar from '../../components/common/Avatar'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import Pagination from '../../components/common/Pagination'
import Tabs from '../../components/common/Tabs'
import { RatingInput, Stars } from '../../components/common/Rating'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { Input, Textarea, controlClass } from '../../components/forms/Field'
import StudentCard from '../../components/profile/StudentCard'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { useTitle } from '../../hooks/useTitle'
import { mentorApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { label } from '../../utils/constants'
import { timeAgo } from '../../utils/format'

function RequestModal({ mentor, onClose }) {
  const toast = useToast()
  const [topic, setTopic] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await mentorApi.request({ mentorId: mentor.id, topic, message })
      toast.success(`Request sent to ${mentor.fullName}`)
      onClose(true)
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onClose={() => onClose(false)}
      title={`Ask ${mentor.fullName} for mentoring`}
      footer={<><Button variant="secondary" onClick={() => onClose(false)}>Cancel</Button><Button type="submit" form="mentor-form" loading={busy}>Send request</Button></>}
    >
      <form id="mentor-form" onSubmit={submit} className="space-y-4">
        <Input label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} error={errors.topic} maxLength={150} placeholder="What you want guidance on" required />
        <Textarea label="Message" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} error={errors.message} maxLength={1000} required />
      </form>
    </Modal>
  )
}

function FeedbackModal({ item, onClose, onDone }) {
  const toast = useToast()
  const [rating, setRating] = useState(0)
  const [review, setReview] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      onDone(await mentorApi.feedback(item.id, { rating, review }))
      toast.success('Thanks for the feedback')
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={`Rate ${item.mentor.fullName}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="mfb-form" loading={busy} disabled={!rating}>Send</Button></>}>
      <form id="mfb-form" onSubmit={submit} className="space-y-4">
        <RatingInput label="How helpful was it" value={rating} onChange={setRating} />
        <Textarea label="Review" rows={3} value={review} onChange={(e) => setReview(e.target.value)} maxLength={1000} hint="Optional" />
      </form>
    </Modal>
  )
}

function Find() {
  const [q, setQ] = useState('')
  const [skills, setSkills] = useState('')
  const [page, setPage] = useState(0)
  const [target, setTarget] = useState(null)
  const dq = useDebounce(q)
  const ds = useDebounce(skills)
  const state = useAsync(() => mentorApi.mentors({ q: dq, skills: ds, page }), [dq, ds, page])
  const reset = (fn) => (e) => {
    setPage(0)
    fn(e.target.value)
  }
  return (
    <>
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2">
        <div className="relative">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="Search mentors" placeholder="Search by name" value={q} onChange={reset(setQ)} className={`${controlClass} h-10 pl-9`} />
        </div>
        <input aria-label="Skills" placeholder="Skills, comma separated" value={skills} onChange={reset(setSkills)} className={`${controlClass} h-10`} />
      </div>
      <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-52" />} isEmpty={(d) => d.items.length === 0} empty={<EmptyState icon={GraduationCap} title="No mentors found" message="Mentors are students who opted in under Settings." />}>
        {(d) => (
          <div className={state.loading ? 'opacity-60 transition-opacity' : ''}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {d.items.map((m) => (
                <StudentCard key={m.id} student={m} onRequest={setTarget} requestLabel="Ask for mentoring" />
              ))}
            </div>
            <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
          </div>
        )}
      </AsyncView>
      {target && <RequestModal mentor={target} onClose={() => setTarget(null)} />}
    </>
  )
}

function Requests({ kind }) {
  const toast = useToast()
  const state = useAsync(() => (kind === 'received' ? mentorApi.received() : mentorApi.sent()), [kind])
  const [rating, setRating] = useState(null)
  const [busy, setBusy] = useState(null)
  const replace = (u) => state.setData((l) => l.map((x) => (x.id === u.id ? u : x)))
  const act = async (item, action) => {
    setBusy(item.id)
    try {
      replace(await mentorApi[action](item.id))
      toast.success({ accept: 'Accepted', reject: 'Declined', complete: 'Marked as completed' }[action])
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }
  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-28" />} isEmpty={(l) => l.length === 0} empty={<EmptyState icon={GraduationCap} title={kind === 'received' ? 'No mentoring requests' : 'You have not asked a mentor yet'} message={kind === 'received' ? 'Turn on mentoring in Settings to receive requests.' : undefined} />}>
      {(list) => (
        <ul className="space-y-3">
          {list.map((r) => {
            const other = kind === 'received' ? r.mentee : r.mentor
            return (
              <li key={r.id} className="card p-5">
                <div className="flex flex-wrap items-start gap-4">
                  <Avatar name={other.fullName} src={other.photoUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/profile/${other.id}`} className="text-[15px] font-medium text-ink hover:underline">{other.fullName}</Link>
                      <Badge tone={STATUS_TONE[r.status] || 'neutral'}>{label(r.status)}</Badge>
                      <span className="text-[13px] text-ink-3">{timeAgo(r.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-ink">{r.topic}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{r.message}</p>
                    {r.responseNote && <p className="mt-2 rounded-control bg-raised px-3 py-2 text-sm text-ink-2">Reply: {r.responseNote}</p>}
                    {r.rating && <p className="mt-2 flex items-center gap-2 text-[13px] text-ink-3"><Stars value={r.rating} size={12} /> {r.review}</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {kind === 'received' && r.status === 'PENDING' && (
                      <>
                        <Button size="sm" loading={busy === r.id} onClick={() => act(r, 'accept')}>Accept</Button>
                        <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => act(r, 'reject')}>Decline</Button>
                      </>
                    )}
                    {r.status === 'ACCEPTED' && <Button size="sm" variant="secondary" loading={busy === r.id} onClick={() => act(r, 'complete')}>Mark completed</Button>}
                    {kind === 'sent' && r.status === 'COMPLETED' && !r.rating && <Button size="sm" onClick={() => setRating(r)}>Rate mentor</Button>}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {rating && <FeedbackModal item={rating} onClose={() => setRating(null)} onDone={replace} />}
    </AsyncView>
  )
}

export default function Mentorship() {
  useTitle('Mentorship')
  const { isAdmin } = useAuth()
  const [tab, setTab] = useState('find')
  return (
    <>
      <PageHeader title="Mentorship" description="Ask an experienced student for guidance, or offer yours." />
      <Tabs className="mb-5" active={tab} onChange={setTab} items={[{ id: 'find', label: 'Find a mentor' }, ...(isAdmin ? [] : [{ id: 'sent', label: 'My requests' }, { id: 'received', label: 'Requests to me' }])]} />
      {tab === 'find' && <Find />}
      {tab === 'sent' && <Requests kind="sent" />}
      {tab === 'received' && <Requests kind="received" />}
    </>
  )
}
