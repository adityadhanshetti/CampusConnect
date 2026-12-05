import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Inbox, Send, X } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Tabs from '../../components/common/Tabs'
import Avatar from '../../components/common/Avatar'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import SkillChips from '../../components/common/SkillChips'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { Select } from '../../components/forms/Field'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { requestsApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { label } from '../../utils/constants'
import { timeAgo } from '../../utils/format'

function RequestRow({ r, received, onAct, busyId }) {
  const person = received ? r.sender : r.receiver
  const busy = busyId === r.id
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start gap-4">
        <Avatar name={person.fullName} src={person.photoUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/profile/${person.id}`} className="text-[15px] font-medium text-ink hover:underline">{person.fullName}</Link>
            <Badge tone={STATUS_TONE[r.status]}>{label(r.status)}</Badge>
            <span className="text-[13px] text-ink-3">{timeAgo(r.createdAt)}</span>
          </div>
          <p className="mt-0.5 text-[13px] text-ink-3">{person.department} · {person.academicYear}</p>
          {r.helpRequest && (
            <p className="mt-2 text-sm text-ink-2">
              For <Link to={`/help-requests/${r.helpRequest.id}`} className="font-medium text-ink hover:underline">{r.helpRequest.title}</Link>
            </p>
          )}
          <p className="mt-2 whitespace-pre-line text-sm text-ink-2">{r.message}</p>
          {r.skills?.length > 0 && <div className="mt-3"><SkillChips skills={r.skills} /></div>}
        </div>
        <div className="flex shrink-0 gap-2">
          {r.status === 'PENDING' && received && (
            <>
              <Button size="sm" loading={busy} onClick={() => onAct(r, 'accept')}><Check size={14} strokeWidth={1.5} /> Accept</Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => onAct(r, 'reject')}><X size={14} strokeWidth={1.5} /> Decline</Button>
            </>
          )}
          {r.status === 'PENDING' && !received && (
            <Button size="sm" variant="secondary" loading={busy} onClick={() => onAct(r, 'cancel')}>Cancel request</Button>
          )}
          {r.status === 'ACCEPTED' && r.collaborationId && <Button size="sm" variant="secondary" to={`/collaborations/${r.collaborationId}`}>Open workspace</Button>}
        </div>
      </div>
    </li>
  )
}

export default function CollabRequests() {
  useTitle('Requests')
  const toast = useToast()
  const [tab, setTab] = useState('received')
  const [status, setStatus] = useState('')
  const [busyId, setBusyId] = useState(null)
  const state = useAsync(() => (tab === 'received' ? requestsApi.received(status) : requestsApi.sent(status)), [tab, status])

  const act = async (r, action) => {
    setBusyId(r.id)
    try {
      const fn = { accept: requestsApi.accept, reject: requestsApi.reject, cancel: requestsApi.cancel }[action]
      const updated = await fn(r.id)
      toast.success({ accept: 'Accepted. A workspace was created.', reject: 'Request declined', cancel: 'Request cancelled' }[action])
      state.setData((list) => list.map((x) => (x.id === r.id ? updated : x)))
    } catch (e) {
      toast.error(errorMessage(e))
      state.reload()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader title="Requests" description="Offers to help you received, and offers you sent." />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <Tabs items={[{ id: 'received', label: 'Received' }, { id: 'sent', label: 'Sent' }]} active={tab} onChange={setTab} className="min-w-[220px]" />
        <div className="w-44">
          <Select aria-label="Status" placeholder="Any status" options={['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED'].map((s) => [s, label(s)])} value={status} onChange={(e) => setStatus(e.target.value)} />
        </div>
      </div>
      <AsyncView
        state={state}
        skeleton={<SkeletonRows rows={3} height="h-32" />}
        isEmpty={(d) => d.length === 0}
        empty={<EmptyState icon={tab === 'received' ? Inbox : Send} title={tab === 'received' ? 'No requests received' : 'You have not sent any requests'} message={tab === 'received' ? 'When someone offers to help or asks to team up, it shows here.' : 'Find a student on Explore, or offer help on a request.'} action={tab === 'sent' && <Button to="/explore" variant="secondary">Explore students</Button>} />}
      >
        {(list) => <ul className="space-y-3">{list.map((r) => <RequestRow key={r.id} r={r} received={tab === 'received'} onAct={act} busyId={busyId} />)}</ul>}
      </AsyncView>
    </>
  )
}
