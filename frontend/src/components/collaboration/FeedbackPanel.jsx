import { useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../common/Avatar'
import Button from '../common/Button'
import Modal from '../common/Modal'
import { RatingInput, Stars } from '../common/Rating'
import { Textarea } from '../forms/Field'
import { collabApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'

function FeedbackModal({ collabId, person, onClose, onSent }) {
  const toast = useToast()
  const [r, setR] = useState({ overall: 0, technical: 0, communication: 0, teamwork: 0 })
  const [review, setReview] = useState('')
  const [busy, setBusy] = useState(false)
  const ready = Object.values(r).every((v) => v > 0)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const saved = await collabApi.submitFeedback({ collaborationId: collabId, revieweeId: person.id, ...r, review })
      toast.success(`Feedback sent to ${person.fullName}`)
      onSent(saved)
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={`Feedback for ${person.fullName}`} description="Be specific and fair. Feedback cannot be edited." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="fb-form" loading={busy} disabled={!ready}>Send feedback</Button></>}>
      <form id="fb-form" onSubmit={submit} className="space-y-4">
        <RatingInput label="Overall" value={r.overall} onChange={(v) => setR({ ...r, overall: v })} />
        <RatingInput label="Technical skill" value={r.technical} onChange={(v) => setR({ ...r, technical: v })} />
        <RatingInput label="Communication" value={r.communication} onChange={(v) => setR({ ...r, communication: v })} />
        <RatingInput label="Teamwork" value={r.teamwork} onChange={(v) => setR({ ...r, teamwork: v })} />
        <Textarea label="Review" rows={3} value={review} onChange={(e) => setReview(e.target.value)} maxLength={1000} hint="Optional" />
      </form>
    </Modal>
  )
}

export default function FeedbackPanel({ collab, meId, given, onGiven }) {
  const [target, setTarget] = useState(null)
  const mates = collab.members.filter((m) => m.id !== meId)
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">This workspace is complete. Rate the people you worked with.</p>
      <ul className="card divide-y hairline">
        {mates.map((m) => {
          const mine = given.find((f) => f.reviewer.id === meId && f.revieweeId === m.id)
          return (
            <li key={m.id} className="flex items-center gap-3 p-4">
              <Avatar name={m.fullName} src={m.photoUrl} />
              <Link to={`/profile/${m.id}`} className="min-w-0 flex-1 truncate text-sm font-medium text-ink hover:underline">{m.fullName}</Link>
              {mine ? <span className="inline-flex items-center gap-2 text-[13px] text-ink-3"><Stars value={mine.overall} size={12} /> Sent</span> : <Button size="sm" onClick={() => setTarget(m)}>Leave feedback</Button>}
            </li>
          )
        })}
        {mates.length === 0 && <li className="p-4 text-sm text-ink-3">No other members to review.</li>}
      </ul>
      {target && <FeedbackModal collabId={collab.id} person={target} onClose={() => setTarget(null)} onSent={(f) => onGiven({ ...f, revieweeId: target.id })} />}
    </div>
  )
}
