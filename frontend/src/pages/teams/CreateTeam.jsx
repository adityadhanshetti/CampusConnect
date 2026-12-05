import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import { Input, Textarea } from '../../components/forms/Field'
import TagInput from '../../components/forms/TagInput'
import { useToast } from '../../context/ToastContext'
import { useTitle } from '../../hooks/useTitle'
import { teamApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { SKILL_SUGGESTIONS } from '../../utils/constants'

export default function CreateTeam() {
  useTitle('Post a team')
  const navigate = useNavigate()
  const toast = useToast()
  const [f, setF] = useState({ projectName: '', description: '', eventName: '', deadline: '', requiredSkills: [], roles: [{ title: '', skills: [], count: 1 }] })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setRole = (i, patch) => setF((x) => ({ ...x, roles: x.roles.map((r, j) => (j === i ? { ...r, ...patch } : r)) }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      await teamApi.create({
        ...f,
        deadline: f.deadline || null,
        roles: f.roles.filter((r) => r.title.trim()).map((r) => ({ ...r, count: Number(r.count) || 1, filled: 0 })),
      })
      toast.success('Team posted')
      navigate('/teams')
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Post a team" description="List the roles you still need to fill." />
      <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
        <section className="card space-y-4 p-6">
          <Input label="Project name" value={f.projectName} onChange={set('projectName')} error={errors.projectName} maxLength={120} required />
          <Input label="Event or competition" value={f.eventName} onChange={set('eventName')} hint="Optional, for example a hackathon" maxLength={120} />
          <Textarea label="What are you building" rows={5} value={f.description} onChange={set('description')} error={errors.description} maxLength={3000} required />
          <Input label="Deadline" type="date" value={f.deadline} onChange={set('deadline')} wrapperClass="sm:max-w-xs" />
          <TagInput label="Skills the project uses" value={f.requiredSkills} onChange={(v) => setF({ ...f, requiredSkills: v })} suggestions={SKILL_SUGGESTIONS} />
        </section>
        <section className="card space-y-4 p-6">
          <h2 className="text-base font-medium text-ink">Roles needed</h2>
          {errors.roles && <p role="alert" className="text-[13px] text-danger">{errors.roles}</p>}
          {f.roles.map((r, i) => (
            <div key={i} className="space-y-3 rounded-control border hairline p-4">
              <div className="flex gap-3">
                <Input wrapperClass="flex-1" label="Role" placeholder="Backend developer" value={r.title} onChange={(e) => setRole(i, { title: e.target.value })} maxLength={80} />
                <Input wrapperClass="w-24" label="Spots" type="number" min={1} max={10} value={r.count} onChange={(e) => setRole(i, { count: e.target.value })} />
                {f.roles.length > 1 && (
                  <Button variant="ghost" size="sm" className="mt-7" aria-label="Remove role" onClick={() => setF((x) => ({ ...x, roles: x.roles.filter((_, j) => j !== i) }))}>
                    <Trash2 size={16} strokeWidth={1.5} />
                  </Button>
                )}
              </div>
              <TagInput label="Skills for this role" value={r.skills} onChange={(v) => setRole(i, { skills: v })} suggestions={SKILL_SUGGESTIONS} />
            </div>
          ))}
          {f.roles.length < 10 && (
            <Button variant="secondary" size="sm" onClick={() => setF((x) => ({ ...x, roles: [...x.roles, { title: '', skills: [], count: 1 }] }))}>
              <Plus size={16} strokeWidth={1.5} /> Add role
            </Button>
          )}
        </section>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={busy}>Post team</Button>
        </div>
      </form>
    </>
  )
}
