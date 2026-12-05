import { useState } from 'react'
import { CalendarDays, Plus, Trash2 } from 'lucide-react'
import Avatar from '../common/Avatar'
import Button from '../common/Button'
import Modal from '../common/Modal'
import { Input, Select, Textarea } from '../forms/Field'
import { collabApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { daysUntil, deadlineLabel } from '../../utils/format'

const COLUMNS = [
  ['TODO', 'To do'],
  ['IN_PROGRESS', 'In progress'],
  ['COMPLETED', 'Done'],
]

function TaskModal({ open, onClose, members, task, collabId, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ title: task?.title || '', description: task?.description || '', assigneeId: task?.assignee?.id || '', deadline: task?.deadline || '' })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    const body = { ...f, assigneeId: f.assigneeId || null, deadline: f.deadline || null }
    try {
      const saved = task ? await collabApi.updateTask(task.id, body) : await collabApi.createTask(collabId, body)
      onSaved(saved, !task)
      onClose()
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title={task ? 'Edit task' : 'New task'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="task-form" loading={busy}>{task ? 'Save' : 'Add task'}</Button></>}>
      <form id="task-form" onSubmit={submit} className="space-y-4">
        <Input label="Title" value={f.title} onChange={set('title')} error={errors.title} required maxLength={150} />
        <Textarea label="Details" rows={3} value={f.description} onChange={set('description')} maxLength={2000} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Assigned to" placeholder="Unassigned" options={members.map((m) => [m.id, m.fullName])} value={f.assigneeId} onChange={set('assigneeId')} />
          <Input label="Due" type="date" value={f.deadline} onChange={set('deadline')} />
        </div>
      </form>
    </Modal>
  )
}

export default function TaskBoard({ collab, tasks, setTasks, onChanged, readOnly }) {
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)

  const move = async (task, status) => {
    const before = tasks
    setTasks(tasks.map((t) => (t.id === task.id ? { ...t, status } : t)))
    try {
      const saved = await collabApi.updateTask(task.id, { status })
      setTasks((cur) => cur.map((t) => (t.id === saved.id ? saved : t)))
      onChanged()
    } catch (e) {
      setTasks(before)
      toast.error(errorMessage(e))
    }
  }
  const remove = async (task) => {
    try {
      await collabApi.deleteTask(task.id)
      setTasks((cur) => cur.filter((t) => t.id !== task.id))
      onChanged()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const saved = (task, isNew) => {
    setTasks((cur) => (isNew ? [task, ...cur] : cur.map((t) => (t.id === task.id ? task : t))))
    onChanged()
  }

  return (
    <div>
      {!readOnly && (
        <div className="mb-4 flex justify-end">
          <Button size="sm" onClick={() => setCreating(true)}><Plus size={16} strokeWidth={1.5} /> Add task</Button>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map(([status, name]) => {
          const items = tasks.filter((t) => t.status === status)
          return (
            <section key={status} className="rounded-card bg-raised/70 p-3" aria-label={name}>
              <h3 className="mb-3 flex items-center justify-between px-1 text-[13px] font-medium text-ink-2">
                {name} <span className="tabular font-mono text-ink-3">{items.length}</span>
              </h3>
              <ul className="space-y-2.5">
                {items.map((t) => {
                  const late = status !== 'COMPLETED' && t.deadline && daysUntil(t.deadline) < 0
                  return (
                    <li key={t.id} className="card p-3.5">
                      <button className="block w-full text-left" onClick={() => !readOnly && setEditing(t)} disabled={readOnly}>
                        <p className={`text-sm text-ink ${status === 'COMPLETED' ? 'line-through decoration-ink/30' : ''}`}>{t.title}</p>
                        {t.description && <p className="mt-1 line-clamp-2 text-[13px] text-ink-3">{t.description}</p>}
                      </button>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          {t.assignee ? <Avatar name={t.assignee.fullName} src={t.assignee.photoUrl} size="xs" /> : <span className="text-xs text-ink-3">Unassigned</span>}
                          {t.deadline && (
                            <span className={`inline-flex items-center gap-1 whitespace-nowrap text-xs ${late ? 'text-danger' : 'text-ink-3'}`}>
                              <CalendarDays size={12} strokeWidth={1.5} /> {deadlineLabel(t.deadline)}
                            </span>
                          )}
                        </div>
                        {!readOnly && (
                          <div className="ml-auto flex shrink-0 items-center gap-1">
                            <select aria-label={`Move ${t.title}`} value={t.status} onChange={(e) => move(t, e.target.value)} className="h-7 rounded-md border border-ink/10 bg-surface px-1.5 text-xs text-ink-2 focus:outline-none focus:ring-2 focus:ring-accent/20">
                              {COLUMNS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                            </select>
                            <button onClick={() => remove(t)} aria-label={`Delete ${t.title}`} className="rounded-md p-1.5 text-ink-3 transition-colors duration-150 hover:bg-danger-soft hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /></button>
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
                {items.length === 0 && <li className="px-1 py-4 text-center text-[13px] text-ink-3">Nothing here</li>}
              </ul>
            </section>
          )
        })}
      </div>
      {creating && <TaskModal open onClose={() => setCreating(false)} members={collab.members} collabId={collab.id} onSaved={saved} />}
      {editing && <TaskModal open onClose={() => setEditing(null)} members={collab.members} task={editing} collabId={collab.id} onSaved={saved} />}
    </div>
  )
}
