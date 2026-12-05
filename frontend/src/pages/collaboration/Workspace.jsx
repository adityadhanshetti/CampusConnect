import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CalendarDays, CheckCircle2, GitBranch, Pencil } from 'lucide-react'
import Avatar from '../../components/common/Avatar'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import Modal from '../../components/common/Modal'
import ProgressBar from '../../components/common/ProgressBar'
import SkillChips from '../../components/common/SkillChips'
import Tabs from '../../components/common/Tabs'
import { AsyncView, SkeletonRows } from '../../components/common/States'
import { Input, Textarea } from '../../components/forms/Field'
import TaskBoard from '../../components/collaboration/TaskBoard'
import ChatPanel from '../../components/collaboration/ChatPanel'
import ResourcesPanel from '../../components/collaboration/ResourcesPanel'
import MilestonesPanel from '../../components/collaboration/MilestonesPanel'
import FeedbackPanel from '../../components/collaboration/FeedbackPanel'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { collabApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { label } from '../../utils/constants'
import { deadlineLabel, formatDate } from '../../utils/format'

function EditModal({ collab, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ title: collab.title, description: collab.description || '', deadline: collab.deadline || '', repoUrl: collab.repoUrl || '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      onSaved(await collabApi.update(collab.id, { ...f, deadline: f.deadline || null }))
      toast.success('Workspace updated')
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Workspace details" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="ws-form" loading={busy}>Save</Button></>}>
      <form id="ws-form" onSubmit={submit} className="space-y-4">
        <Input label="Title" value={f.title} onChange={set('title')} required maxLength={150} />
        <Textarea label="Description" rows={4} value={f.description} onChange={set('description')} maxLength={3000} />
        <Input label="Deadline" type="date" value={f.deadline} onChange={set('deadline')} />
        <Input label="Repository link" type="url" value={f.repoUrl} onChange={set('repoUrl')} placeholder="https://GitBranch.com/..." />
      </form>
    </Modal>
  )
}

export default function Workspace() {
  const { id } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('tasks')
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const state = useAsync(() => collabApi.get(id), [id])
  const tasks = useAsync(() => collabApi.tasks(id), [id])
  const given = useAsync(() => collabApi.feedback(id), [id])
  useTitle(state.data?.title || 'Workspace')

  const setCollab = useCallback((c) => state.setData(c), [state])
  // task changes alter progress, so refresh the workspace summary quietly
  const refreshSummary = useCallback(() => collabApi.get(id).then(state.setData).catch(() => {}), [id, state.setData])

  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-40" />}>
      {(c) => {
        const done = c.status === 'COMPLETED'
        const isOwner = c.ownerId === user.id
        const taskList = tasks.data || []
        return (
          <>
            <header className="mb-6">
              <Link to="/collaborations" className="text-[13px] text-ink-3 hover:text-ink hover:underline">My collaborations</Link>
              <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-[28px] leading-tight text-ink">{c.title}</h1>
                    <Badge tone={STATUS_TONE[c.status]} dot>{label(c.status)}</Badge>
                  </div>
                  {c.description && <p className="mt-2 max-w-3xl text-[15px] text-ink-2">{c.description}</p>}
                </div>
                {!done && (
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setEditing(true)}><Pencil size={16} strokeWidth={1.5} /> Details</Button>
                    {isOwner && <Button onClick={() => setConfirm(true)}><CheckCircle2 size={16} strokeWidth={1.5} /> Mark completed</Button>}
                  </div>
                )}
              </div>
            </header>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0">
                <Tabs
                  className="mb-5"
                  active={tab}
                  onChange={setTab}
                  items={[
                    { id: 'tasks', label: 'Tasks', count: taskList.filter((t) => t.status !== 'COMPLETED').length },
                    { id: 'chat', label: 'Chat' },
                    { id: 'milestones', label: 'Milestones' },
                    { id: 'resources', label: 'Resources' },
                    ...(done ? [{ id: 'feedback', label: 'Feedback' }] : []),
                  ]}
                />
                {tab === 'tasks' && (
                  <AsyncView state={tasks} skeleton={<SkeletonRows rows={2} height="h-40" />}>
                    {() => <TaskBoard collab={c} tasks={taskList} setTasks={tasks.setData} onChanged={refreshSummary} readOnly={done} />}
                  </AsyncView>
                )}
                {tab === 'chat' && <ChatPanel collabId={c.id} readOnly={done} />}
                {tab === 'milestones' && <MilestonesPanel collab={c} onChange={setCollab} readOnly={done} />}
                {tab === 'resources' && <ResourcesPanel collab={c} onChange={setCollab} readOnly={done} />}
                {tab === 'feedback' && done && <FeedbackPanel collab={c} meId={user.id} given={given.data || []} onGiven={(f) => given.setData((cur) => [...(cur || []), f])} />}
              </div>

              <aside className="space-y-6">
                <section className="card space-y-4 p-5">
                  <ProgressBar value={c.progress} label="Progress" />
                  <dl className="grid grid-cols-3 gap-2 text-center">
                    {[['To do', c.taskCounts?.TODO], ['In progress', c.taskCounts?.IN_PROGRESS], ['Done', c.taskCounts?.COMPLETED]].map(([k, v]) => (
                      <div key={k} className="rounded-control bg-raised py-2">
                        <dd className="tabular text-xl text-ink">{v || 0}</dd>
                        <dt className="text-[11px] text-ink-3">{k}</dt>
                      </div>
                    ))}
                  </dl>
                  <div className="space-y-2 text-sm text-ink-2">
                    {c.deadline && <p className="flex items-center gap-2"><CalendarDays size={16} strokeWidth={1.5} className="text-ink-3" /> {done ? `Due ${formatDate(c.deadline)}` : `${deadlineLabel(c.deadline)} · ${formatDate(c.deadline)}`}</p>}
                    {c.repoUrl && <a href={c.repoUrl} target="_blank" rel="noreferrer noopener" className="flex items-center gap-2 hover:text-accent hover:underline"><GitBranch size={16} strokeWidth={1.5} className="text-ink-3" /> Repository</a>}
                    {done && <p>Completed {formatDate(c.completedAt)}</p>}
                  </div>
                </section>
                <section className="card p-5">
                  <h2 className="mb-3 text-base font-medium text-ink">Members</h2>
                  <ul className="space-y-3">
                    {c.members.map((m) => (
                      <li key={m.id} className="flex items-center gap-3">
                        <Avatar name={m.fullName} src={m.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <Link to={`/profile/${m.id}`} className="block truncate text-sm font-medium text-ink hover:underline">{m.fullName}{m.id === user.id && ' (you)'}</Link>
                          <p className="truncate text-xs text-ink-3">{m.id === c.ownerId ? 'Owner' : m.department}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
                {c.requiredSkills?.length > 0 && (
                  <section className="card p-5">
                    <h2 className="mb-3 text-base font-medium text-ink">Skills in play</h2>
                    <SkillChips skills={c.requiredSkills} max={12} />
                  </section>
                )}
              </aside>
            </div>

            {editing && <EditModal collab={c} onClose={() => setEditing(false)} onSaved={setCollab} />}
            <ConfirmDialog
              open={confirm}
              onClose={() => setConfirm(false)}
              title="Mark as completed"
              message="The workspace becomes read only and every member can leave feedback. This cannot be undone."
              confirmLabel="Mark completed"
              onConfirm={async () => {
                try {
                  setCollab(await collabApi.complete(c.id))
                  toast.success('Collaboration completed. Feedback is open.')
                  setTab('feedback')
                } catch (e) {
                  toast.error(errorMessage(e))
                  throw e
                }
              }}
            />
          </>
        )
      }}
    </AsyncView>
  )
}
