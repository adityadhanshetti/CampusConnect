import { ChevronLeft, ChevronRight } from 'lucide-react'
import Button from './Button'

export default function Pagination({ page, totalPages, totalItems, onChange }) {
  if (!totalPages || totalPages <= 1) return null
  return (
    <nav className="flex items-center justify-between gap-3 pt-2" aria-label="Pagination">
      <p className="tabular text-[13px] text-ink-3">
        Page {page + 1} of {totalPages}
        {totalItems !== undefined && ` · ${totalItems} results`}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={16} strokeWidth={1.5} /> Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page + 1 >= totalPages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight size={16} strokeWidth={1.5} />
        </Button>
      </div>
    </nav>
  )
}
