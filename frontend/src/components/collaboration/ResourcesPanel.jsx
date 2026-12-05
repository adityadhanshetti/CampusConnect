import { useState } from 'react'
import { ExternalLink, FileText, GitBranch, Link2, Megaphone, Plus, Trash2 } from 'lucide-react'
import Button from '../common/Button'
import Modal from '../common/Modal'
import { EmptyState } from '../common/States'
import { Input, Select, Textarea } from '../forms/Field'
import FileUpload from '../forms/FileUpload'
import { collabApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { RESOURCE_TYPES } from '../../utils/constants'
import { fileUrl, timeAgo } from '../../utils/format'

const ICONS = { LINK: Link2, GitBranch: GitBranch, DOCUMENT: FileText, FILE: FileText, UPDATE: Megaphone }

export default function ResourcesPanel({ collab, onChange, readOnly }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ type: 'LINK', title: '', url: '', note: '' })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      onChange(await collabApi.addResource(collab.id, f))
      setOpen(false)
      setF({ type: 'LINK', title: '', url: '', note: '' })
      toast.success('Added to resources')
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  const remove = async (r) => {
    try {
      onChange(await collabApi.deleteResource(collab.id, r.id))
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div>
      {!readOnly && <div className="mb-4 flex justify-end"><Button size="sm" onClick={() => setOpen(true)}><Plus size={16} strokeWidth={1.5} /> Add resource</Button></div>}
      {collab.resources.length === 0 ? (
        <EmptyState icon={Link2} title="No resources yet" message="Share links, documents and progress updates with the team." />
      ) : (
        <ul className="card divide-y hairline">
          {[...collab.resources].reverse().map((r) => {
            const Icon = ICONS[r.type] || Link2
            const href = r.url ? fileUrl(r.url) : null
            return (
              <li key={r.id} className="flex items-start gap-3 p-4">
                <Icon size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-ink-3" />
                <div className="min-w-0 flex-1">
                  {href ? <a href={href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-accent hover:underline">{r.title} <ExternalLink size={12} strokeWidth={1.5} /></a> : <p className="text-sm font-medium text-ink">{r.title}</p>}
                  {r.note && <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{r.note}</p>}
                  <p className="mt-1 text-xs text-ink-3">{r.addedByName} · {timeAgo(r.addedAt)}</p>
                </div>
                {!readOnly && <button onClick={() => remove(r)} aria-label={`Remove ${r.title}`} className="rounded-md p-1.5 text-ink-3 transition-colors duration-150 hover:bg-danger-soft hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /></button>}
              </li>
            )
          })}
        </ul>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Add resource" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="resource-form" loading={busy}>Add</Button></>}>
        <form id="resource-form" onSubmit={add} className="space-y-4">
          <Select label="Type" options={RESOURCE_TYPES} value={f.type} onChange={set('type')} />
          <Input label="Title" value={f.title} onChange={set('title')} error={errors.title} required maxLength={150} />
          {f.type === 'FILE' ? (
            <div>
              <FileUpload label={f.url ? 'Replace file' : 'Upload file'} onUploaded={(file) => setF((x) => ({ ...x, url: file.url, title: x.title || file.name }))} />
              {f.url && <p className="mt-2 text-[13px] text-ink-3">Uploaded: {f.url.split('/').pop()}</p>}
            </div>
          ) : (
            f.type !== 'UPDATE' && <Input label="Link" type="url" value={f.url} onChange={set('url')} error={errors.url} placeholder="https://" />
          )}
          <Textarea label="Note" rows={3} value={f.note} onChange={set('note')} maxLength={1500} hint="Optional" />
        </form>
      </Modal>
    </div>
  )
}
