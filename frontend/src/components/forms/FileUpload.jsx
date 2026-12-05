import { useRef, useState } from 'react'
import { Loader2, Paperclip } from 'lucide-react'
import { platformApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'

/** Uploads one file to the backend and hands back { url, name, size }. */
export default function FileUpload({ onUploaded, imageOnly = false, label = 'Attach a file', className = '', children }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      onUploaded(await platformApi.upload(file, imageOnly))
    } catch (err) {
      toast.error(errorMessage(err, 'The file could not be uploaded'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept={imageOnly ? '.png,.jpg,.jpeg,.gif,.webp' : '.png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.md,.docx,.pptx,.xlsx,.zip'}
        onChange={pick}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className={`inline-flex h-10 items-center gap-2 rounded-control border border-ink/10 bg-surface px-3.5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-raised disabled:text-ink-3 ${className}`}
      >
        {busy ? <Loader2 size={16} strokeWidth={1.5} className="animate-spin" /> : <Paperclip size={16} strokeWidth={1.5} />}
        {children || label}
      </button>
    </>
  )
}
