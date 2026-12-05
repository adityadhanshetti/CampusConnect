import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FolderKanban } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Tabs from '../../components/common/Tabs'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Avatar from '../../components/common/Avatar'
import Button from '../../components/common/Button'
import ProgressBar from '../../components/common/ProgressBar'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { collabApi } from '../../services/endpoints'
import { label } from '../../utils/constants'
import { deadlineLabel, formatDate } from '../../utils/format'

export default function MyCollaborations() {
  useTitle('My collaborations')
  const [tab, setTab] = useState('ACTIVE')
  const state = useAsync(() => collabApi.list(), [])
  const count = (s) => state.data?.filter((c) => c.status === s).length
  const list = state.data?.filter((c) => c.status === tab)

  return (
    <>
      <PageHeader title="My collaborations" description="Each accepted request becomes a private workspace." />
      <Tabs items={[{ id: 'ACTIVE', label: 'Active', count: count('ACTIVE') }, { id: 'COMPLETED', label: 'Completed', count: count('COMPLETED') }]} active={tab} onChange={setTab} className="mb-5" />
      <AsyncView
        state={{ ...state, data: state.data && list }}
        skeleton={<SkeletonRows rows={3} height="h-36" />}
        isEmpty={(d) => d.length === 0}
        empty={<EmptyState icon={FolderKanban} title={tab === 'ACTIVE' ? 'No active collaborations' : 'Nothing completed yet'} message={tab === 'ACTIVE' ? 'Accept a request or have yours accepted to start one.' : undefined} action={tab === 'ACTIVE' && <Button to="/help-requests" variant="secondary">Browse help requests</Button>} />}
      >
        {(items) => (
          <div className="grid gap-4 lg:grid-cols-2">
            {items.map((c) => (
              <Link key={c.id} to={`/collaborations/${c.id}`} className="card block p-5 transition-shadow duration-150 hover:shadow-float">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 truncate text-base font-medium text-ink">{c.title}</h2>
                  <Badge tone={STATUS_TONE[c.status]} dot>{label(c.status)}</Badge>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {c.members.slice(0, 5).map((m) => (
                      <Avatar key={m.id} name={m.fullName} src={m.photoUrl} size="xs" className="ring-2 ring-surface" />
                    ))}
                  </div>
                  <span className="text-[13px] text-ink-3">{c.members.length} of {c.memberLimit} members</span>
                </div>
                <ProgressBar value={c.progress} label="Progress" className="mt-4" />
                <p className="mt-3 text-[13px] text-ink-3">
                  {c.status === 'COMPLETED' ? `Completed ${formatDate(c.completedAt)}` : c.deadline ? `${deadlineLabel(c.deadline)} · ${formatDate(c.deadline)}` : 'No deadline set'}
                </p>
              </Link>
            ))}
          </div>
        )}
      </AsyncView>
    </>
  )
}
