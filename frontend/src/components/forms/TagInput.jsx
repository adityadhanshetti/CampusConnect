import { useId, useState } from 'react'
import { X } from 'lucide-react'
import { Field, controlClass } from './Field'

/**
 * Type a value and press Enter or comma to add it. Backspace on an empty box removes the last tag.
 * `suggestions` feed a native datalist, so students can pick a known spelling or type their own.
 */
export default function TagInput({ label, hint, error, value = [], onChange, suggestions = [], placeholder = 'Type and press Enter', max = 40 }) {
  const id = useId()
  const [draft, setDraft] = useState('')

  const add = (raw) => {
    const text = raw.trim().replace(/,$/, '').trim()
    if (!text) return
    if (value.some((v) => v.toLowerCase() === text.toLowerCase()) || value.length >= max) {
      setDraft('')
      return
    }
    onChange([...value, text])
    setDraft('')
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(draft)
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div className={`${controlClass} flex min-h-10 flex-wrap items-center gap-1.5 py-1.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20`}>
        {value.map((tag) => (
          <span key={tag} className="inline-flex h-7 items-center gap-1 rounded-md bg-raised pl-2.5 pr-1 text-[13px] text-ink">
            {tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((v) => v !== tag))}
              className="rounded p-0.5 text-ink-3 transition-colors duration-150 hover:bg-ink/10 hover:text-ink"
              aria-label={`Remove ${tag}`}
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          list={`${id}-list`}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => add(draft)}
          placeholder={value.length ? '' : placeholder}
          className="min-w-[8rem] flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-ink-3"
        />
        <datalist id={`${id}-list`}>
          {suggestions
            .filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()))
            .slice(0, 80)
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
      </div>
    </Field>
  )
}
