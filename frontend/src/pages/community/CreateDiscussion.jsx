import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import { Input, Select, Textarea } from '../../components/forms/Field'
import TagInput from '../../components/forms/TagInput'
import { useToast } from '../../context/ToastContext'
import { useSkills } from '../../hooks/useSkills'
import { useTitle } from '../../hooks/useTitle'
import { discussionApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'

export default function CreateDiscussion() {
  useTitle('Start a discussion')
  const navigate = useNavigate()
  const toast = useToast()
  const { discussion } = useSkills()
  const [f, setF] = useState({ title: '', content: '', category: '', tags: [], resourceLinks: [] })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      const d = await discussionApi.create(f)
      toast.success('Discussion posted')
      navigate(`/community/${d.id}`)
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Start a discussion" />
      <form onSubmit={submit} className="card mx-auto max-w-3xl space-y-4 p-6">
        <Input label="Title" value={f.title} onChange={set('title')} error={errors.title} maxLength={150} required />
        <Select label="Category" placeholder="Choose one" options={discussion} value={f.category} onChange={set('category')} error={errors.category} />
        <Textarea label="Details" rows={8} value={f.content} onChange={set('content')} error={errors.content} maxLength={5000} required />
        <TagInput label="Tags" value={f.tags} onChange={(v) => setF({ ...f, tags: v })} max={6} hint="Up to 6" />
        <TagInput label="Resource links" value={f.resourceLinks} onChange={(v) => setF({ ...f, resourceLinks: v })} placeholder="Paste a link and press Enter" max={5} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={busy}>Post discussion</Button>
        </div>
      </form>
    </>
  )
}
