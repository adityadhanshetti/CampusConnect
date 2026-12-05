import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Trash2 } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import Modal from '../../components/common/Modal'
import Pagination from '../../components/common/Pagination'
import Tabs from '../../components/common/Tabs'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { Input, Select, Textarea, controlClass } from '../../components/forms/Field'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { useTitle } from '../../hooks/useTitle'
import { adminApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { clearSkillsCache } from '../../hooks/useSkills'
import { label } from '../../utils/constants'
import { formatDate, timeAgo } from '../../utils/format'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'students', label: 'Students' },
  { id: 'reports', label: 'Reports' },
  { id: 'categories', label: 'Categories' },
  { id: 'content', label: 'Content' },
]

function Stat({ name, value }) {
  return (
    <div className="card p-5">
      <p className="text-[13px] text-ink-3">{name}</p>
      <p className="tabular mt-2 text-[32px] leading-none text-ink">{value ?? 0}</p>
    </div>
  )
}

/** Smooth line for the one main chart. Axis labels stay muted and monospaced. */
function SignupChart({ points }) {
  const w = 720
  const h = 220
  const pad = { l: 32, r: 12, t: 12, b: 28 }
  const max = Math.max(4, ...points.map((p) => p.count))
  const x = (i) => pad.l + (i * (w - pad.l - pad.r)) / Math.max(points.length - 1, 1)
  const y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b)
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.count).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1)},${h - pad.b} L${x(0)},${h - pad.b} Z`
  const ticks = [0, Math.round(max / 2), max]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="New students per day over the last 14 days">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="#111827" strokeOpacity="0.08" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-3 font-mono" fontSize="11">{t}</text>
        </g>
      ))}
      <path d={area} fill="#4338ca" fillOpacity="0.08" />
      <path d={line} fill="none" stroke="#4338ca" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={p.date}>
          <circle cx={x(i)} cy={y(p.count)} r="3" fill="#4338ca"><title>{`${p.date}: ${p.count}`}</title></circle>
          {i % 2 === 0 && <text x={x(i)} y={h - 8} textAnchor="middle" className="fill-ink-3 font-mono" fontSize="10">{p.date.slice(5)}</text>}
        </g>
      ))}
    </svg>
  )
}

function Overview() {
  const state = useAsync(() => adminApi.dashboard(), [])
  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-32" />}>
      {(d) => {
        const t = d.totals
        const topMax = Math.max(1, ...d.topCategories.map((c) => c.count))
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat name="Students" value={t.students} />
              <Stat name="Open help requests" value={t.openHelpRequests} />
              <Stat name="Active projects" value={t.activeProjects} />
              <Stat name="Open reports" value={t.openReports} />
            </div>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <section className="card p-5">
                <h2 className="text-base font-medium text-ink">New students, last 14 days</h2>
                <div className="mt-4"><SignupChart points={d.signupsByDay} /></div>
              </section>
              <section className="card p-5">
                <h2 className="text-base font-medium text-ink">Most requested categories</h2>
                {d.topCategories.length === 0 ? (
                  <p className="mt-4 text-sm text-ink-3">No help requests yet.</p>
                ) : (
                  <ol className="mt-4 space-y-3">
                    {d.topCategories.map((c) => (
                      <li key={c.category}>
                        <div className="flex justify-between text-sm"><span className="text-ink">{c.category}</span><span className="tabular font-mono text-ink-3">{c.count}</span></div>
                        <div className="mt-1.5 h-1 rounded-full bg-raised"><div className="h-full rounded-full bg-ink/40" style={{ width: `${(c.count / topMax) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              {[['Completed projects', t.completedProjects], ['Mentors', t.mentors], ['Pending requests', t.pendingRequests], ['Discussions', t.discussions], ['Teams', t.teams], ['Total requests', t.totalRequests], ['Suspended accounts', t.suspended], ['All help requests', t.totalHelpRequests]].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b hairline pb-2"><dt className="text-ink-3">{k}</dt><dd className="tabular font-mono text-ink">{v}</dd></div>
              ))}
            </dl>
          </div>
        )
      }}
    </AsyncView>
  )
}

function Students() {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [target, setTarget] = useState(null)
  const dq = useDebounce(q)
  const state = useAsync(() => adminApi.students({ q: dq, status, page }), [dq, status, page])
  const toggle = async () => {
    try {
      const u = await (target.status === 'SUSPENDED' ? adminApi.activate(target.id) : adminApi.suspend(target.id))
      state.setData((d) => ({ ...d, items: d.items.map((x) => (x.id === u.id ? u : x)) }))
      toast.success(target.status === 'SUSPENDED' ? 'Account reactivated' : 'Account suspended')
    } catch (e) {
      toast.error(errorMessage(e))
      throw e
    }
  }
  return (
    <>
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[2fr_1fr]">
        <div className="relative">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="Search students" placeholder="Name or email" value={q} onChange={(e) => { setPage(0); setQ(e.target.value) }} className={`${controlClass} h-10 pl-9`} />
        </div>
        <Select aria-label="Status" placeholder="Any status" options={[['ACTIVE', 'Active'], ['SUSPENDED', 'Suspended']]} value={status} onChange={(e) => { setPage(0); setStatus(e.target.value) }} />
      </div>
      <AsyncView state={state} skeleton={<SkeletonRows rows={5} height="h-12" />} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No students match" />}>
        {(d) => (
          <div>
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b hairline text-[13px] text-ink-3">
                  <tr>{['Student', 'Department', 'Joined', 'Last sign in', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y hairline">
                  {d.items.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3"><Link to={`/profile/${s.id}`} className="font-medium text-ink hover:underline">{s.fullName}</Link><p className="text-[13px] text-ink-3">{s.email}</p></td>
                      <td className="px-4 py-3 text-ink-2">{s.department}<p className="text-[13px] text-ink-3">{s.academicYear}</p></td>
                      <td className="px-4 py-3 text-ink-2">{formatDate(s.createdAt)}</td>
                      <td className="px-4 py-3 text-ink-2">{s.lastLoginAt ? timeAgo(s.lastLoginAt) : 'Never'}</td>
                      <td className="px-4 py-3"><Badge tone={STATUS_TONE[s.status] || 'neutral'} dot>{label(s.status)}</Badge>{s.role === 'ADMIN' && <Badge className="ml-1.5">Admin</Badge>}</td>
                      <td className="px-4 py-3 text-right">{s.role !== 'ADMIN' && <Button size="sm" variant={s.status === 'SUSPENDED' ? 'secondary' : 'danger'} onClick={() => setTarget(s)}>{s.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
          </div>
        )}
      </AsyncView>
      <ConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        danger={target?.status !== 'SUSPENDED'}
        title={target?.status === 'SUSPENDED' ? 'Reactivate account' : 'Suspend account'}
        message={target?.status === 'SUSPENDED' ? `${target?.fullName} will be able to sign in again.` : `${target?.fullName} is signed out immediately and cannot sign in until reactivated.`}
        confirmLabel={target?.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
        onConfirm={toggle}
      />
    </>
  )
}

function ResolveModal({ report, onClose, onDone }) {
  const toast = useToast()
  const [status, setStatus] = useState('RESOLVED')
  const [removeContent, setRemove] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const canRemove = report.targetType !== 'USER'
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      onDone(await adminApi.resolveReport(report.id, { status, removeContent: canRemove && removeContent && status === 'RESOLVED', note }))
      toast.success('Report updated')
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="Review report" description={`${label(report.targetType)} reported for ${report.reason}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="resolve-form" loading={busy}>Save decision</Button></>}>
      <form id="resolve-form" onSubmit={submit} className="space-y-4">
        {report.targetPreview && <p className="rounded-control bg-raised px-3 py-2 text-sm text-ink-2">{report.targetPreview}</p>}
        {report.details && <p className="text-sm text-ink-2">Reporter said: {report.details}</p>}
        <Select label="Decision" options={[['RESOLVED', 'Resolve'], ['DISMISSED', 'Dismiss']]} value={status} onChange={(e) => setStatus(e.target.value)} />
        {canRemove && status === 'RESOLVED' && (
          <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" className="size-4 accent-[#4338ca]" checked={removeContent} onChange={(e) => setRemove(e.target.checked)} /> Also remove the reported content</label>
        )}
        <Textarea label="Note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} hint="Optional" />
      </form>
    </Modal>
  )
}

function Reports() {
  const [status, setStatus] = useState('OPEN')
  const [page, setPage] = useState(0)
  const [target, setTarget] = useState(null)
  const state = useAsync(() => adminApi.reports({ status, page }), [status, page])
  return (
    <>
      <div className="mb-4 w-48"><Select aria-label="Status" options={[['OPEN', 'Open'], ['RESOLVED', 'Resolved'], ['DISMISSED', 'Dismissed']]} value={status} onChange={(e) => { setPage(0); setStatus(e.target.value) }} /></div>
      <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-24" />} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title={`No ${status.toLowerCase()} reports`} />}>
        {(d) => (
          <div>
            <ul className="space-y-3">
              {d.items.map((r) => (
                <li key={r.id} className="card flex flex-wrap items-start justify-between gap-4 p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><Badge tone="warn">{label(r.targetType)}</Badge><span className="text-sm font-medium text-ink">{r.reason}</span><span className="text-[13px] text-ink-3">{timeAgo(r.createdAt)}</span></div>
                    {r.targetPreview && <p className="mt-2 line-clamp-2 text-sm text-ink-2">{r.targetPreview}</p>}
                    {r.details && <p className="mt-1 text-[13px] text-ink-3">“{r.details}”</p>}
                    <p className="mt-2 text-[13px] text-ink-3">Reported by {r.reporter?.fullName}</p>
                    {r.resolutionNote && <p className="mt-1 text-[13px] text-ink-3">Note: {r.resolutionNote}</p>}
                  </div>
                  {r.status === 'OPEN' ? <Button size="sm" onClick={() => setTarget(r)}>Review</Button> : <Badge tone={STATUS_TONE[r.status]}>{label(r.status)}</Badge>}
                </li>
              ))}
            </ul>
            <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
          </div>
        )}
      </AsyncView>
      {target && <ResolveModal report={target} onClose={() => setTarget(null)} onDone={() => state.reload()} />}
    </>
  )
}

function Categories() {
  const toast = useToast()
  const state = useAsync(() => adminApi.skills(), [])
  const [name, setName] = useState('')
  const [type, setType] = useState('TECHNICAL')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [del, setDel] = useState(null)
  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await adminApi.createSkill({ name, type })
      clearSkillsCache()
      setName('')
      state.reload()
      toast.success('Category added')
    } catch (e2) {
      setErr(fieldErrors(e2).name || errorMessage(e2))
    } finally {
      setBusy(false)
    }
  }
  const flip = async (s) => {
    try {
      await adminApi.setSkillActive(s.id, !s.active)
      clearSkillsCache()
      state.reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const groups = [['TECHNICAL', 'Technical'], ['NON_TECHNICAL', 'Non technical'], ['DISCUSSION_CATEGORY', 'Discussion categories']]
  return (
    <div className="space-y-6">
      <form onSubmit={add} className="card flex flex-wrap items-end gap-3 p-4">
        <Input wrapperClass="min-w-[220px] flex-1" label="New category" value={name} onChange={(e) => setName(e.target.value)} error={err} maxLength={60} required />
        <Select wrapperClass="w-56" label="Type" options={groups} value={type} onChange={(e) => setType(e.target.value)} />
        <Button type="submit" loading={busy}><Plus size={16} strokeWidth={1.5} /> Add</Button>
      </form>
      <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-24" />}>
        {(list) => (
          <div className="grid gap-6 lg:grid-cols-3">
            {groups.map(([key, title]) => (
              <section key={key} className="card p-5">
                <h2 className="mb-3 text-base font-medium text-ink">{title}</h2>
                <ul className="divide-y hairline">
                  {list.filter((s) => s.type === key).map((s) => (
                    <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
                      <span className={`min-w-0 flex-1 truncate ${s.active ? 'text-ink' : 'text-ink-3 line-through'}`}>{s.name}</span>
                      <button onClick={() => flip(s)} className="text-[13px] text-ink-3 hover:text-ink">{s.active ? 'Hide' : 'Show'}</button>
                      <button onClick={() => setDel(s)} aria-label={`Delete ${s.name}`} className="rounded-md p-1 text-ink-3 hover:bg-danger-soft hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /></button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </AsyncView>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} danger title="Delete category" message={`Remove "${del?.name}" from the lists students pick from? Existing posts keep their text.`} confirmLabel="Delete" onConfirm={async () => { try { await adminApi.deleteSkill(del.id); clearSkillsCache(); state.reload() } catch (e) { toast.error(errorMessage(e)); throw e } }} />
    </div>
  )
}

function Content() {
  const toast = useToast()
  const [kind, setKind] = useState('help')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [del, setDel] = useState(null)
  const dq = useDebounce(q)
  const state = useAsync(() => (kind === 'help' ? adminApi.helpRequests({ q: dq, page }) : adminApi.discussions({ q: dq, page })), [kind, dq, page])
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-48"><Select aria-label="Content type" options={[['help', 'Help requests'], ['discussions', 'Discussions']]} value={kind} onChange={(e) => { setPage(0); setKind(e.target.value) }} /></div>
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="Search content" placeholder="Search" value={q} onChange={(e) => { setPage(0); setQ(e.target.value) }} className={`${controlClass} h-10 pl-9`} />
        </div>
      </div>
      <AsyncView state={state} skeleton={<SkeletonRows rows={4} height="h-16" />} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="Nothing found" />}>
        {(d) => (
          <div>
            <ul className="card divide-y hairline">
              {d.items.map((x) => (
                <li key={x.id} className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <Link to={kind === 'help' ? `/help-requests/${x.id}` : `/community/${x.id}`} className="block truncate text-sm font-medium text-ink hover:underline">{x.title}</Link>
                    <p className="text-[13px] text-ink-3">{(kind === 'help' ? x.owner : x.author)?.fullName} · {x.category} · {timeAgo(x.createdAt)}</p>
                  </div>
                  <Button size="sm" variant="danger" onClick={() => setDel(x)}>Remove</Button>
                </li>
              ))}
            </ul>
            <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
          </div>
        )}
      </AsyncView>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} danger title="Remove content" message={`"${del?.title}" will be deleted for everyone.`} confirmLabel="Remove" onConfirm={async () => { try { await (kind === 'help' ? adminApi.removeHelpRequest(del.id) : adminApi.removeDiscussion(del.id)); toast.success('Removed'); state.reload() } catch (e) { toast.error(errorMessage(e)); throw e } }} />
    </>
  )
}

export default function AdminDashboard() {
  useTitle('Admin')
  const [tab, setTab] = useState('overview')
  return (
    <>
      <PageHeader title="Administration" description="Moderate content, manage accounts and keep categories tidy." />
      <Tabs className="mb-6" items={TABS} active={tab} onChange={setTab} />
      {tab === 'overview' && <Overview />}
      {tab === 'students' && <Students />}
      {tab === 'reports' && <Reports />}
      {tab === 'categories' && <Categories />}
      {tab === 'content' && <Content />}
    </>
  )
}
