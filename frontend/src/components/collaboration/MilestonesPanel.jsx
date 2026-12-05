import { useState } from 'react'
import { Check, Flag, Plus, Trash2 } from 'lucide-react'
import Button from '../common/Button'
import { Input } from '../forms/Field'
import { collabApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { deadlineLabel } from '../../utils/format'

export default function MilestonesPanel({ collab, onChange, readOnly }) {
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (fn) => {
    try {
      onChange(await fn())
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    await run(async () => {
      const c = await collabApi.addMilestone(collab.id, { title, dueDate: dueDate || null })
      setTitle('')
      setDueDate('')
      return c
    })
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      {!readOnly && (
        <form onSubmit={add} className="card flex flex-wrap items-end gap-3 p-4">
          <Input wrapperClass="min-w-[220px] flex-1" label="New milestone" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} required />
          <Input wrapperClass="w-44" label="Due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <Button type="submit" loading={busy}><Plus size={16} strokeWidth={1.5} /> Add</Button>
        </form>
      )}
      {collab.milestones.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-3">No milestones yet. Break the project into checkpoints.</p>
      ) : (
        <ol className="card divide-y hairline">
          {collab.milestones.map((m) => (
            <li key={m.id} className="flex items-center gap-3 p-4">
              <button
                onClick={() => !readOnly && run(() => collabApi.setMilestone(collab.id, m.id, !m.completed))}
                disabled={readOnly}
                role="checkbox"
                aria-checked={m.completed}
                aria-label={`Mark ${m.title} ${m.completed ? 'not done' : 'done'}`}
                className={`inline-flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ${m.completed ? 'border-accent bg-accent text-white' : 'border-ink/25 hover:border-accent'}`}
              >
                {m.completed && <Check size={14} strokeWidth={2} />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`text-sm ${m.completed ? 'text-ink-3 line-through' : 'text-ink'}`}>{m.title}</p>
                {m.dueDate && <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-3"><Flag size={12} strokeWidth={1.5} /> {m.completed ? m.dueDate : deadlineLabel(m.dueDate)}</p>}
              </div>
              {!readOnly && <button onClick={() => run(() => collabApi.deleteMilestone(collab.id, m.id))} aria-label={`Delete ${m.title}`} className="rounded-md p-1.5 text-ink-3 transition-colors duration-150 hover:bg-danger-soft hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /></button>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
