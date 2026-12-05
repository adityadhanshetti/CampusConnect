import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HandHelping, Plus, Search } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Tabs from '../../components/common/Tabs'
import Pagination from '../../components/common/Pagination'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { Select, controlClass } from '../../components/forms/Field'
import HelpRequestCard from '../../components/collaboration/HelpRequestCard'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { useSkills } from '../../hooks/useSkills'
import { useTitle } from '../../hooks/useTitle'
import { helpApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'

const TABS = [
  { id: 'all', label: 'All requests' },
  { id: 'mine', label: 'My requests' },
  { id: 'saved', label: 'Saved' },
]

export default function HelpFeed() {
  useTitle('Help requests')
  const { isAdmin } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const { technical, nonTechnical } = useSkills()
  const tab = params.get('mine') === 'true' ? 'mine' : params.get('saved') === 'true' ? 'saved' : 'all'
  const [q, setQ] = useState(params.get('q') || '')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [skills, setSkills] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(0)
  const dq = useDebounce(q)
  const ds = useDebounce(skills)
  const reset = (fn) => (e) => {
    setPage(0)
    fn(e.target.value)
  }
  const state = useAsync(
    () => helpApi.list({ q: dq, category, status, skills: ds, sort, mine: tab === 'mine' || undefined, saved: tab === 'saved' || undefined, page }),
    [dq, category, status, ds, sort, tab, page],
  )
  const setTab = (id) => {
    setPage(0)
    setParams(id === 'all' ? {} : { [id]: 'true' })
  }
  const toggleSave = async (item) => {
    try {
      const { data, message } = await helpApi.toggleSave(item.id)
      toast.success(message)
      state.setData((d) => ({ ...d, items: d.items.map((x) => (x.id === item.id ? { ...x, saved: data.saved } : x)) }))
      if (tab === 'saved' && !data.saved) state.reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="Help requests"
        description="Find a problem you can help with, or post your own."
        actions={!isAdmin && <Button to="/help-requests/new"><Plus size={16} strokeWidth={1.5} /> New request</Button>}
      />
      {!isAdmin && <Tabs items={TABS} active={tab} onChange={setTab} className="mb-5" />}
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1.5fr_1fr_1fr]">
        <div className="relative">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="Search" placeholder="Search title or description" value={q} onChange={reset(setQ)} className={`${controlClass} h-10 pl-9`} />
        </div>
        <input aria-label="Skills" placeholder="Skills, comma separated" value={skills} onChange={reset(setSkills)} className={`${controlClass} h-10`} />
        <Select aria-label="Category" placeholder="All categories" options={[...technical, ...nonTechnical]} value={category} onChange={reset(setCategory)} />
        <Select aria-label="Status" placeholder="Any status" options={[['OPEN', 'Open'], ['IN_PROGRESS', 'In progress'], ['CLOSED', 'Closed']]} value={status} onChange={reset(setStatus)} />
        <Select aria-label="Sort" options={[['newest', 'Newest'], ['relevance', 'Best match'], ['deadline', 'Deadline']]} value={sort} onChange={reset(setSort)} />
      </div>
      <AsyncView
        state={state}
        skeleton={<SkeletonRows rows={4} />}
        isEmpty={(d) => d.items.length === 0}
        empty={
          <EmptyState
            icon={HandHelping}
            title={tab === 'saved' ? 'Nothing saved' : tab === 'mine' ? 'You have not posted a request' : 'No requests match'}
            message={tab === 'all' ? 'Try different filters.' : undefined}
            action={tab === 'mine' && <Button to="/help-requests/new">Post a request</Button>}
          />
        }
      >
        {(d) => (
          <div className={state.loading ? 'opacity-60 transition-opacity' : ''}>
            <div className="grid gap-4 xl:grid-cols-2">
              {d.items.map((h) => (
                <HelpRequestCard key={h.id} item={h} onToggleSave={isAdmin ? undefined : toggleSave} />
              ))}
            </div>
            <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
          </div>
        )}
      </AsyncView>
    </>
  )
}
