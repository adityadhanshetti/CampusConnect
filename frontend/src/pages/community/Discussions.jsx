import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, MessageCircle, MessagesSquare, Plus, Search } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Avatar from '../../components/common/Avatar'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import Pagination from '../../components/common/Pagination'
import Tabs from '../../components/common/Tabs'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { Select, controlClass } from '../../components/forms/Field'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { useSkills } from '../../hooks/useSkills'
import { useTitle } from '../../hooks/useTitle'
import { discussionApi } from '../../services/endpoints'
import { timeAgo } from '../../utils/format'

function DiscussionRow({ d }) {
  return (
    <li>
      <Link to={`/community/${d.id}`} className="card block p-5 transition-shadow duration-150 hover:shadow-float">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
          <Badge tone="accent">{d.category}</Badge>
          <span className="inline-flex items-center gap-1.5">
            <Avatar name={d.author.fullName} src={d.author.photoUrl} size="xs" /> {d.author.fullName}
          </span>
          <span>{timeAgo(d.createdAt)}</span>
        </div>
        <h2 className="mt-2 text-lg leading-snug text-ink">{d.title}</h2>
        <p className="mt-1 line-clamp-2 text-sm text-ink-2">{d.content}</p>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] text-ink-3">
          <span className="tabular inline-flex items-center gap-1.5">
            <Heart size={14} strokeWidth={1.5} className={d.liked ? 'fill-current text-danger' : ''} /> {d.likeCount}
          </span>
          <span className="tabular inline-flex items-center gap-1.5">
            <MessageCircle size={14} strokeWidth={1.5} /> {d.commentCount}
          </span>
          {d.tags?.slice(0, 4).map((t) => (
            <span key={t} className="font-mono text-xs">
              #{t}
            </span>
          ))}
        </div>
      </Link>
    </li>
  )
}

export default function Discussions() {
  useTitle('Community')
  const { isAdmin } = useAuth()
  const { discussion } = useSkills()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(0)
  const dq = useDebounce(q)
  const reset = (fn) => (e) => {
    setPage(0)
    fn(e.target.value)
  }
  const state = useAsync(
    () => discussionApi.list({ q: dq, category, sort, mine: tab === 'mine' || undefined, page }),
    [dq, category, sort, tab, page],
  )

  return (
    <>
      <PageHeader
        title="Community"
        description="Questions, resources and ideas from across campus."
        actions={!isAdmin && <Button to="/community/new"><Plus size={16} strokeWidth={1.5} /> Start a discussion</Button>}
      />
      {!isAdmin && (
        <Tabs
          items={[{ id: 'all', label: 'All discussions' }, { id: 'mine', label: 'Mine' }]}
          active={tab}
          onChange={(t) => {
            setPage(0)
            setTab(t)
          }}
          className="mb-5"
        />
      )}
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="relative">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="Search" placeholder="Search discussions" value={q} onChange={reset(setQ)} className={`${controlClass} h-10 pl-9`} />
        </div>
        <Select aria-label="Category" placeholder="All categories" options={discussion} value={category} onChange={reset(setCategory)} />
        <Select aria-label="Sort" options={[['newest', 'Newest'], ['popular', 'Most liked'], ['active', 'Most discussed']]} value={sort} onChange={reset(setSort)} />
      </div>
      <AsyncView
        state={state}
        skeleton={<SkeletonRows rows={4} height="h-32" />}
        isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState icon={MessagesSquare} title="No discussions found" message="Start the first one." action={!isAdmin && <Button to="/community/new">Start a discussion</Button>} />}
      >
        {(d) => (
          <div className={state.loading ? 'opacity-60 transition-opacity' : ''}>
            <ul className="space-y-3">
              {d.items.map((x) => (
                <DiscussionRow key={x.id} d={x} />
              ))}
            </ul>
            <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
          </div>
        )}
      </AsyncView>
    </>
  )
}
