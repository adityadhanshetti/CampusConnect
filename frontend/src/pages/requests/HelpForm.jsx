import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import { AsyncView, SkeletonRows } from '../../components/common/States'
import { Input, Select, Textarea } from '../../components/forms/Field'
import TagInput from '../../components/forms/TagInput'
import FileUpload from '../../components/forms/FileUpload'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useSkills } from '../../hooks/useSkills'
import { useTitle } from '../../hooks/useTitle'
import { helpApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { ASSISTANCE_TYPES, COLLAB_TYPES, DIFFICULTIES, SKILL_SUGGESTIONS, label } from '../../utils/constants'
import { fileUrl } from '../../utils/format'

const blank = {
  title: '', description: '', category: '', requiredSkills: [], difficulty: 'BEGINNER', assistanceType: 'TECHNICAL_GUIDANCE',
  projectDescription: '', expectedCompletionDate: '', links: [], attachments: [], collaborationType: 'INDIVIDUAL', collaboratorsNeeded: 1,
}

function Form({ initial, id }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { technical, nonTechnical } = useSkills()
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setVal = (k) => (v) => setF((x) => ({ ...x, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    const body = { ...f, collaboratorsNeeded: f.collaborationType === 'GROUP' ? Number(f.collaboratorsNeeded) : 1, expectedCompletionDate: f.expectedCompletionDate || null }
    try {
      const saved = id ? await helpApi.update(id, body) : await helpApi.create(body)
      toast.success(id ? 'Request updated' : 'Request posted')
      navigate(`/help-requests/${saved.id}`)
    } catch (err) {
      const fe = fieldErrors(err)
      setErrors(fe)
      toast.error(Object.keys(fe).length ? 'Check the highlighted fields' : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const categories = [...technical, ...nonTechnical]
  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
      <section className="card space-y-4 p-6">
        <Input label="Title" value={f.title} onChange={set('title')} error={errors.title} placeholder="What do you need help with" maxLength={150} required />
        <Textarea label="Describe the problem" rows={6} value={f.description} onChange={set('description')} error={errors.description} hint="What you tried, what you expected, what happened" maxLength={5000} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Category" placeholder="Choose one" options={categories} value={f.category} onChange={set('category')} error={errors.category} />
          <Select label="Difficulty" options={DIFFICULTIES.map((d) => [d, label(d)])} value={f.difficulty} onChange={set('difficulty')} />
          <Select label="Type of help" options={ASSISTANCE_TYPES} value={f.assistanceType} onChange={set('assistanceType')} />
          <Input label="Needed by" type="date" value={f.expectedCompletionDate || ''} onChange={set('expectedCompletionDate')} error={errors.expectedCompletionDate} />
        </div>
        <TagInput label="Required skills" value={f.requiredSkills} onChange={setVal('requiredSkills')} suggestions={SKILL_SUGGESTIONS} error={errors.requiredSkills} hint="1 to 15 skills. These drive who is recommended." max={15} />
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-base font-medium text-ink">Collaboration</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Who can help" options={COLLAB_TYPES.map((d) => [d, d === 'GROUP' ? 'A group' : 'One person'])} value={f.collaborationType} onChange={set('collaborationType')} />
          {f.collaborationType === 'GROUP' && <Input label="People needed" type="number" min={2} max={10} value={f.collaboratorsNeeded} onChange={set('collaboratorsNeeded')} error={errors.collaboratorsNeeded} />}
        </div>
        <Textarea label="Project background" rows={3} value={f.projectDescription || ''} onChange={set('projectDescription')} hint="Optional" maxLength={3000} />
        <TagInput label="Links" value={f.links} onChange={setVal('links')} placeholder="Paste a link and press Enter" hint="Repositories, documents, designs" />
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink">Attachments</p>
          <FileUpload label="Attach a file" onUploaded={(file) => setF((x) => ({ ...x, attachments: [...x.attachments, file.url] }))} />
          {f.attachments.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {f.attachments.map((a) => (
                <li key={a} className="flex items-center justify-between rounded-control bg-raised px-3 py-1.5 text-[13px]">
                  <a href={fileUrl(a)} target="_blank" rel="noreferrer noopener" className="truncate text-ink-2 hover:underline">{a.split('/').pop()}</a>
                  <button type="button" onClick={() => setF((x) => ({ ...x, attachments: x.attachments.filter((y) => y !== a) }))} className="text-ink-3 hover:text-danger">Remove</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
        <Button type="submit" loading={busy}>{id ? 'Save changes' : 'Post request'}</Button>
      </div>
    </form>
  )
}

export default function HelpForm() {
  const { id } = useParams()
  useTitle(id ? 'Edit request' : 'New help request')
  const state = useAsync(() => (id ? helpApi.get(id) : Promise.resolve(blank)), [id])
  return (
    <>
      <PageHeader title={id ? 'Edit help request' : 'New help request'} description="The clearer the request, the better the matches." />
      <AsyncView state={state} skeleton={<SkeletonRows rows={2} height="h-64" />}>
        {(d) => <Form key={id || 'new'} id={id} initial={id ? { ...blank, ...d, expectedCompletionDate: d.expectedCompletionDate || '', links: d.links || [], attachments: d.attachments || [], projectDescription: d.projectDescription || '' } : blank} />}
      </AsyncView>
    </>
  )
}
