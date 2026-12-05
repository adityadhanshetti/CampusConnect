import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Check, Plus, Search, UsersRound, X } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Avatar from '../../components/common/Avatar'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import Modal from '../../components/common/Modal'
import Pagination from '../../components/common/Pagination'
import ReportModal from '../../components/common/ReportModal'
import SkillChips from '../../components/common/SkillChips'
import Tabs from '../../components/common/Tabs'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { Select, Textarea, controlClass } from '../../components/forms/Field'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useDebounce } from '../../hooks/useDebounce'
import { useTitle } from '../../hooks/useTitle'
import { adminApi, teamApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { label } from '../../utils/constants'
import { formatDate, timeAgo } from '../../utils/format'

function ApplyModal({ team, onClose, onApplied }) {
  const toast = useToast()
  const open = team.roles.filter((r) => r.filled < r.count)
  const [role, setRole] = useState(open[0]?.title || '')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await teamApi.apply(team.id, { roleTitle: role, message })
      toast.success('Application sent')
      onApplied()
      onClose()
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Apply to ${team.projectName}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="apply-form" loading={busy}>Send application</Button>
        </>
      }
    >
      <form id="apply-form" onSubmit={submit} className="space-y-4">
        <Select label="Role" options={open.map((r) => r.title)} value={role} onChange={(e) => setRole(e.target.value)} />
        <Textarea label="Why you" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} error={errors.message} maxLength={1000} placeholder="Relevant experience and what you can contribute" required />
      </form>
    </Modal>
  )
}

function ApplicationsModal({ team, onClose, onChanged }) {
  const toast = useToast()
  const state = useAsync(() => teamApi.applications(team.id), [team.id])
  const decide = async (a, accept) => {
    try {
      const u = await (accept ? teamApi.accept(a.id) : teamApi.reject(a.id))
      state.setData((l) => l.map((x) => (x.id === a.id ? u : x)))
      toast.success(accept ? `${a.applicant.fullName} joined the team` : 'Application declined')
      onChanged()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  return (
    <Modal open onClose={onClose} size="lg" title={`Applications for ${team.projectName}`}>
      <AsyncView state={state} skeleton={<SkeletonRows rows={2} height="h-24" />} isEmpty={(l) => l.length === 0} empty={<p className="py-8 text-center text-sm text-ink-3">No applications yet.</p>}>
        {(list) => (
          <ul className="divide-y hairline">
            {list.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start gap-3 py-4 first:pt-0">
                <Avatar name={a.applicant.fullName} src={a.applicant.photoUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <Link to={`/profile/${a.applicant.id}`} className="font-medium text-ink hover:underline">{a.applicant.fullName}</Link>{' '}
                    <span className="text-ink-3">for {a.roleTitle} · {timeAgo(a.createdAt)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{a.message}</p>
                  <div className="mt-2"><SkillChips skills={a.applicant.skills} max={5} /></div>
                </div>
                {a.status === 'PENDING' ? (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => decide(a, true)}><Check size={14} strokeWidth={1.5} /> Accept</Button>
                    <Button size="sm" variant="secondary" onClick={() => decide(a, false)}><X size={14} strokeWidth={1.5} /> Decline</Button>
                  </div>
                ) : (
                  <Badge tone={STATUS_TONE[a.status]}>{label(a.status)}</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </AsyncView>
    </Modal>
  )
}

function TeamCard({ t, meId, isAdmin, onApply, onManage, onClose, onDelete, onReport }) {
  const mine = t.leader.id === meId
  const openRoles = t.roles.filter((r) => r.filled < r.count)
  return (
    <article className="card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg text-ink">{t.projectName}</h2>
          {t.eventName && <p className="text-[13px] text-ink-3">{t.eventName}</p>}
        </div>
        <Badge tone={t.status === 'OPEN' ? 'match' : 'neutral'} dot>{label(t.status)}</Badge>
      </div>
      <p className="mt-3 line-clamp-3 text-sm text-ink-2">{t.description}</p>
      <ul className="mt-4 space-y-2">
        {t.roles.map((r) => (
          <li key={r.title} className="flex items-center justify-between gap-3 rounded-control bg-raised px-3 py-2 text-sm">
            <span className="text-ink">{r.title}</span>
            <span className="tabular font-mono text-xs text-ink-3">{r.filled}/{r.count}</span>
          </li>
        ))}
      </ul>
      {t.requiredSkills?.length > 0 && <div className="mt-3"><SkillChips skills={t.requiredSkills} max={6} /></div>}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-3">
        <Link to={`/profile/${t.leader.id}`} className="inline-flex items-center gap-1.5 hover:underline">
          <Avatar name={t.leader.fullName} src={t.leader.photoUrl} size="xs" /> {t.leader.fullName}
        </Link>
        <span className="tabular">{t.members.length + 1} on the team</span>
        {t.deadline && <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} strokeWidth={1.5} /> {formatDate(t.deadline)}</span>}
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {mine ? (
          <>
            <Button size="sm" onClick={() => onManage(t)}>
              Applications
              {t.pendingApplications > 0 && <span className="tabular rounded bg-white/25 px-1.5 text-xs">{t.pendingApplications}</span>}
            </Button>
            {t.status === 'OPEN' && <Button size="sm" variant="secondary" onClick={() => onClose(t)}>Close</Button>}
            <Button size="sm" variant="danger" onClick={() => onDelete(t)}>Delete</Button>
          </>
        ) : isAdmin ? (
          <Button size="sm" variant="danger" onClick={() => onDelete(t)}>Remove</Button>
        ) : t.myApplicationStatus ? (
          <Badge tone={STATUS_TONE[t.myApplicationStatus]}>Your application: {label(t.myApplicationStatus)}</Badge>
        ) : (
          <>
            <Button size="sm" disabled={t.status !== 'OPEN' || openRoles.length === 0} onClick={() => onApply(t)}>Apply</Button>
            <Button size="sm" variant="ghost" onClick={() => onReport(t)}>Report</Button>
          </>
        )}
      </div>
    </article>
  )
}

export default function Teams() {
  useTitle('Find teammates')
  const { user, isAdmin } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [skills, setSkills] = useState('')
  const [page, setPage] = useState(0)
  const [apply, setApply] = useState(null)
  const [manage, setManage] = useState(null)
  const [del, setDel] = useState(null)
  const [report, setReport] = useState(null)
  const dq = useDebounce(q)
  const ds = useDebounce(skills)
  const state = useAsync(
    () => (tab === 'applied' ? teamApi.mine() : teamApi.list({ q: dq, skills: ds, status: tab === 'all' ? 'OPEN' : undefined, mine: tab === 'mine' || undefined, page })),
    [dq, ds, tab, page],
  )
  const reset = (fn) => (e) => {
    setPage(0)
    fn(e.target.value)
  }
  const close = async (t) => {
    try {
      await teamApi.close(t.id)
      toast.success('Team closed')
      state.reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="Find teammates"
        description="Join a team that needs your skills, or build your own."
        actions={!isAdmin && <Button to="/teams/new"><Plus size={16} strokeWidth={1.5} /> Post a team</Button>}
      />
      {!isAdmin && (
        <Tabs
          className="mb-5"
          active={tab}
          onChange={(t) => {
            setPage(0)
            setTab(t)
          }}
          items={[{ id: 'all', label: 'Open teams' }, { id: 'mine', label: 'My teams' }, { id: 'applied', label: 'My applications' }]}
        />
      )}
      {tab !== 'applied' && (
        <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2">
          <div className="relative">
            <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <input aria-label="Search" placeholder="Search projects or events" value={q} onChange={reset(setQ)} className={`${controlClass} h-10 pl-9`} />
          </div>
          <input aria-label="Skills" placeholder="Skills, comma separated" value={skills} onChange={reset(setSkills)} className={`${controlClass} h-10`} />
        </div>
      )}
      {tab === 'applied' ? (
        <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-20" />} isEmpty={(l) => l.length === 0} empty={<EmptyState icon={UsersRound} title="No applications yet" message="Apply to a team and track it here." />}>
          {(list) => (
            <ul className="card divide-y hairline">
              {list.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-ink">{a.projectName}</p>
                    <p className="text-[13px] text-ink-3">{a.roleTitle} · {timeAgo(a.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={STATUS_TONE[a.status]}>{label(a.status)}</Badge>
                    {a.status === 'PENDING' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          try {
                            const u = await teamApi.withdraw(a.id)
                            state.setData((l) => l.map((x) => (x.id === a.id ? u : x)))
                            toast.success('Application withdrawn')
                          } catch (e) {
                            toast.error(errorMessage(e))
                          }
                        }}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AsyncView>
      ) : (
        <AsyncView
          state={state}
          skeleton={<SkeletonRows rows={3} height="h-56" />}
          isEmpty={(d) => d.items.length === 0}
          empty={<EmptyState icon={UsersRound} title={tab === 'mine' ? 'You have not posted a team' : 'No open teams'} message="Post the roles you need and students can apply." action={!isAdmin && <Button to="/teams/new">Post a team</Button>} />}
        >
          {(d) => (
            <div className={state.loading ? 'opacity-60 transition-opacity' : ''}>
              <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                {d.items.map((t) => (
                  <TeamCard key={t.id} t={t} meId={user.id} isAdmin={isAdmin} onApply={setApply} onManage={setManage} onClose={close} onDelete={setDel} onReport={setReport} />
                ))}
              </div>
              <Pagination page={d.page} totalPages={d.totalPages} totalItems={d.totalItems} onChange={setPage} />
            </div>
          )}
        </AsyncView>
      )}
      {apply && <ApplyModal team={apply} onClose={() => setApply(null)} onApplied={state.reload} />}
      {manage && <ApplicationsModal team={manage} onClose={() => setManage(null)} onChanged={state.reload} />}
      {report && <ReportModal open onClose={() => setReport(null)} targetType="TEAM_REQUIREMENT" targetId={report.id} />}
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title="Delete team"
        message="Applications to this team are removed as well."
        confirmLabel="Delete"
        onConfirm={async () => {
          try {
            await (isAdmin ? adminApi.removeTeam(del.id) : teamApi.remove(del.id))
            toast.success('Team deleted')
            state.reload()
          } catch (e) {
            toast.error(errorMessage(e))
            throw e
          }
        }}
      />
    </>
  )
}
