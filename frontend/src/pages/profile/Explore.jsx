import { useState } from 'react'
import { Search, Users } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pagination from '../../components/common/Pagination'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { Select } from '../../components/forms/Field'
import { controlClass } from '../../components/forms/Field'
import StudentCard from '../../components/profile/StudentCard'
import SendRequestModal from '../../components/collaboration/SendRequestModal'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { useTitle } from '../../hooks/useTitle'
import { studentsApi } from '../../services/endpoints'
import { AVAILABILITY, EXPERIENCE_LEVELS, label } from '../../utils/constants'

export default function Explore() {
  useTitle('Explore students')
  const toast = useToast()
  const [f, setF] = useState({ q: '', skills: '', department: '', level: '', availability: '', mentorOnly: false })
  const [page, setPage] = useState(0)
  const [target, setTarget] = useState(null)
  const dq = useDebounce(f.q)
  const ds = useDebounce(f.skills)
  const dd = useDebounce(f.department)
  const set = (k) => (e) => {
    setPage(0)
    setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  }
  const state = useAsync(
    () => studentsApi.search({ q: dq, skills: ds, department: dd, level: f.level, availability: f.availability, mentorOnly: f.mentorOnly || undefined, page }),
    [dq, ds, dd, f.level, f.availability, f.mentorOnly, page],
  )
  const reset = () => {
    setPage(0)
    setF({ q: '', skills: '', department: '', level: '', availability: '', mentorOnly: false })
  }
  const filtered = f.q || f.skills || f.department || f.level || f.availability || f.mentorOnly

  return (
    <>
      <PageHeader title="Explore students" description="Search by name, skill or department." />
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_2fr_1.5fr_1fr_1fr]">
        <div className="relative">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="Search by name" placeholder="Name" value={f.q} onChange={set('q')} className={`${controlClass} h-10 pl-9`} />
        </div>
        <input aria-label="Skills" placeholder="Skills, comma separated" value={f.skills} onChange={set('skills')} className={`${controlClass} h-10`} />
        <input aria-label="Department" placeholder="Department" value={f.department} onChange={set('department')} className={`${controlClass} h-10`} />
        <Select aria-label="Experience" placeholder="Any level" options={EXPERIENCE_LEVELS.map((l) => [l, label(l)])} value={f.level} onChange={set('level')} />
        <Select aria-label="Availability" placeholder="Any availability" options={AVAILABILITY.map((l) => [l, label(l)])} value={f.availability} onChange={set('availability')} />
        <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-5">
          <label className="inline-flex items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={f.mentorOnly} onChange={set('mentorOnly')} className="size-4 accent-[#4338ca]" /> Mentors only
          </label>
          {filtered && <Button variant="ghost" size="sm" onClick={reset}>Clear filters</Button>}
        </div>
      </div>

      <AsyncView
        state={state}
        skeleton={<SkeletonRows rows={3} height="h-56" />}
        isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState icon={Users} title="No students found" message="Try fewer filters or a different spelling." action={filtered && <Button variant="secondary" onClick={reset}>Clear filters</Button>} />}
      >
        {(d) => (
          <div className={state.loading ? 'opacity-60 transition-opacity' : ''}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {d.items.map((s) => (
                <StudentCard key={s.id} student={s} onRequest={setTarget} />
              ))}
            </div>
            <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
          </div>
        )}
      </AsyncView>
      <SendRequestModal open={!!target} student={target} onClose={() => setTarget(null)} onSent={() => toast.success('Request sent')} />
    </>
  )
}
