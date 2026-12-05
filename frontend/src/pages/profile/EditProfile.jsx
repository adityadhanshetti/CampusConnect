import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Avatar from '../../components/common/Avatar'
import { Input, Select, Textarea } from '../../components/forms/Field'
import TagInput from '../../components/forms/TagInput'
import FileUpload from '../../components/forms/FileUpload'
import { AsyncView, SkeletonRows } from '../../components/common/States'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useSkills } from '../../hooks/useSkills'
import { useTitle } from '../../hooks/useTitle'
import { studentsApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { ACADEMIC_YEARS, AVAILABILITY, EXPERIENCE_LEVELS, SKILL_SUGGESTIONS, label } from '../../utils/constants'

function Section({ title, children }) {
  return (
    <section className="card space-y-4 p-6">
      <h2 className="text-base font-medium text-ink">{title}</h2>
      {children}
    </section>
  )
}

function Form({ initial }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { patchUser } = useAuth()
  const { interests: interestOptions } = useSkills()
  const c = initial.card
  const [f, setF] = useState({
    fullName: c.fullName, college: c.college, department: c.department, academicYear: c.academicYear,
    photoUrl: c.photoUrl || '', bio: c.bio || '', skills: c.skills, interests: c.interests,
    technologies: initial.technologies || [], experienceLevel: c.experienceLevel || 'BEGINNER',
    availability: c.availability || 'AVAILABLE', GitBranch: initial.GitBranch || '', Briefcase: initial.Briefcase || '',
    portfolio: initial.portfolio || '', projects: initial.projects || [], achievements: initial.achievements || [],
  })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setVal = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const setProject = (i, patch) => setF((x) => ({ ...x, projects: x.projects.map((p, j) => (j === i ? { ...p, ...patch } : p)) }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      const saved = await studentsApi.update({ ...f, projects: f.projects.filter((p) => p.title?.trim()) })
      patchUser({ fullName: saved.card.fullName, photoUrl: saved.card.photoUrl, department: saved.card.department, academicYear: saved.card.academicYear })
      toast.success('Profile saved')
      navigate('/profile')
    } catch (err) {
      const fe = fieldErrors(err)
      if (Object.keys(fe).length) setErrors(fe)
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
      <Section title="Basics">
        <div className="flex items-center gap-4">
          <Avatar name={f.fullName} src={f.photoUrl} size="xl" />
          <FileUpload imageOnly label="Upload a photo" onUploaded={(file) => setF((x) => ({ ...x, photoUrl: file.url }))} />
        </div>
        <Input label="Full name" value={f.fullName} onChange={set('fullName')} error={errors.fullName} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="College" value={f.college} onChange={set('college')} error={errors.college} />
          <Input label="Department" value={f.department} onChange={set('department')} error={errors.department} />
          <Select label="Year" options={ACADEMIC_YEARS} value={f.academicYear} onChange={set('academicYear')} />
          <Select label="Availability" options={AVAILABILITY.map((a) => [a, label(a)])} value={f.availability} onChange={set('availability')} />
          <Select label="Experience level" options={EXPERIENCE_LEVELS.map((a) => [a, label(a)])} value={f.experienceLevel} onChange={set('experienceLevel')} />
        </div>
        <Textarea label="Bio" rows={3} value={f.bio} onChange={set('bio')} error={errors.bio} hint={`${f.bio.length}/600`} maxLength={600} />
      </Section>

      <Section title="Skills and interests">
        <TagInput label="Skills" value={f.skills} onChange={setVal('skills')} suggestions={SKILL_SUGGESTIONS} hint="What you can help others with" />
        <TagInput label="Technologies" value={f.technologies} onChange={setVal('technologies')} suggestions={SKILL_SUGGESTIONS} />
        <TagInput label="Interests" value={f.interests} onChange={setVal('interests')} suggestions={interestOptions} />
      </Section>

      <Section title="Links">
        <Input label="GitBranch" type="url" placeholder="https://GitBranch.com/you" value={f.GitBranch} onChange={set('GitBranch')} error={errors.GitBranch} />
        <Input label="Briefcase" type="url" value={f.Briefcase} onChange={set('Briefcase')} error={errors.Briefcase} />
        <Input label="Portfolio" type="url" value={f.portfolio} onChange={set('portfolio')} error={errors.portfolio} />
      </Section>

      <Section title="Projects">
        {f.projects.map((p, i) => (
          <div key={i} className="space-y-3 rounded-control border hairline p-4">
            <div className="flex gap-3">
              <Input wrapperClass="flex-1" label="Title" value={p.title || ''} onChange={(e) => setProject(i, { title: e.target.value })} />
              <Button variant="ghost" size="sm" className="mt-7" aria-label="Remove project" onClick={() => setF((x) => ({ ...x, projects: x.projects.filter((_, j) => j !== i) }))}>
                <Trash2 size={16} strokeWidth={1.5} />
              </Button>
            </div>
            <Textarea label="Description" rows={2} value={p.description || ''} onChange={(e) => setProject(i, { description: e.target.value })} />
            <Input label="Link" type="url" value={p.url || ''} onChange={(e) => setProject(i, { url: e.target.value })} />
            <TagInput label="Technologies" value={p.technologies || []} onChange={(v) => setProject(i, { technologies: v })} suggestions={SKILL_SUGGESTIONS} />
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={() => setF((x) => ({ ...x, projects: [...x.projects, { title: '', description: '', url: '', technologies: [] }] }))}>
          <Plus size={16} strokeWidth={1.5} /> Add project
        </Button>
      </Section>

      <Section title="Achievements">
        <TagInput value={f.achievements} onChange={setVal('achievements')} placeholder="Add an achievement and press Enter" />
      </Section>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t hairline bg-canvas/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:rounded-card sm:border">
        <Button variant="secondary" to="/profile">Cancel</Button>
        <Button type="submit" loading={busy}>Save profile</Button>
      </div>
    </form>
  )
}

export default function EditProfile() {
  useTitle('Edit profile')
  const state = useAsync(() => studentsApi.me(), [])
  return (
    <>
      <PageHeader title="Edit profile" description="Better profiles get better matches." />
      <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-48" />}>{(p) => <Form initial={p} />}</AsyncView>
    </>
  )
}
