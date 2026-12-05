import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, Plus } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import ProgressBar from '../../components/common/ProgressBar'
import Avatar from '../../components/common/Avatar'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import HelpRequestCard from '../../components/collaboration/HelpRequestCard'
import StudentCard from '../../components/profile/StudentCard'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { platformApi } from '../../services/endpoints'
import { deadlineLabel, daysUntil, timeAgo } from '../../utils/format'

function Stat({ label, value, to }) {
  const body = (
    <>
      <p className="text-[13px] text-ink-3">{label}</p>
      <p className="tabular mt-2 text-[32px] leading-none text-ink">{value ?? 0}</p>
    </>
  )
  return to ? (
    <Link to={to} className="card block p-5 transition-shadow duration-150 hover:shadow-float">{body}</Link>
  ) : (
    <div className="card p-5">{body}</div>
  )
}

function Section({ title, to, linkLabel = 'View all', children }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg text-ink">{title}</h2>
        {to && (
          <Link to={to} className="inline-flex items-center gap-1 text-[13px] text-accent hover:underline">
            {linkLabel} <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

export default function Dashboard() {
  useTitle('Dashboard')
  const { user } = useAuth()
  const state = useAsync(() => platformApi.dashboard(), [])

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${user.department}, ${user.academicYear}`}
        actions={
          <Button to="/help-requests/new">
            <Plus size={16} strokeWidth={1.5} /> New help request
          </Button>
        }
      />
      <AsyncView state={state} skeleton={<SkeletonRows rows={4} height="h-32" />}>
        {(d) => (
          <div className="space-y-10">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat label="Active collaborations" value={d.stats?.activeCollaborations} to="/collaborations" />
              <Stat label="Pending requests" value={d.stats?.pendingRequests} to="/requests" />
              <Stat label="My open requests" value={d.stats?.myOpenRequests} to="/help-requests?mine=true" />
              <Stat label="Unread notifications" value={d.unreadNotifications} to="/notifications" />
            </div>

            {d.profileCompletion < 100 && (
              <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-[240px] flex-1">
                  <ProgressBar value={d.profileCompletion} label="Profile completion" />
                  <p className="mt-2 text-[13px] text-ink-3">A complete profile gets better matches and more requests.</p>
                </div>
                <Button to="/profile/edit" variant="secondary">Finish profile</Button>
              </div>
            )}

            <div className="grid gap-10 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <div className="space-y-10">
                <Section title="Recommended for you" to="/explore">
                  {d.recommended?.length ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      {d.recommended.slice(0, 4).map((r) => (
                        <StudentCard key={r.student.id} student={r.student} match={r} />
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="No matches yet" message="Add skills and interests to your profile and matches appear here." action={<Button to="/profile/edit" variant="secondary">Edit profile</Button>} />
                  )}
                </Section>

                <Section title="Newest help requests" to="/help-requests">
                  {d.recentHelpRequests?.length ? (
                    <div className="space-y-3">
                      {d.recentHelpRequests.slice(0, 4).map((h) => (
                        <HelpRequestCard key={h.id} item={h} compact />
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="Nothing posted yet" message="Be the first to ask for help." action={<Button to="/help-requests/new">Post a request</Button>} />
                  )}
                </Section>
              </div>

              <div className="space-y-10">
                <Section title="Active collaborations" to="/collaborations">
                  {d.activeCollaborations?.length ? (
                    <ul className="card divide-y hairline">
                      {d.activeCollaborations.map((c) => (
                        <li key={c.id}>
                          <Link to={`/collaborations/${c.id}`} className="block p-4 transition-colors duration-150 hover:bg-raised/60">
                            <p className="truncate text-sm font-medium text-ink">{c.title}</p>
                            <p className="mt-0.5 text-[13px] text-ink-3">
                              {c.members.length} members{c.deadline && ` · ${deadlineLabel(c.deadline)}`}
                            </p>
                            <ProgressBar value={c.progress} className="mt-3" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState title="No active workspaces" message="Accepted requests open a workspace here." />
                  )}
                </Section>

                <Section title="Upcoming tasks" to="/collaborations" linkLabel="Workspaces">
                  {d.upcomingTasks?.length ? (
                    <ul className="card divide-y hairline">
                      {d.upcomingTasks.map((t) => {
                        const late = daysUntil(t.deadline) < 0
                        return (
                          <li key={t.id}>
                            <Link to={`/collaborations/${t.collaborationId}`} className="flex items-start gap-3 p-4 transition-colors duration-150 hover:bg-raised/60">
                              <CalendarClock size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-ink-3" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm text-ink">{t.title}</p>
                                <p className="truncate text-[13px] text-ink-3">{t.collaborationTitle}</p>
                              </div>
                              <span className={`shrink-0 text-[13px] ${late ? 'text-danger' : 'text-ink-2'}`}>{deadlineLabel(t.deadline)}</span>
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <EmptyState title="No upcoming tasks" />
                  )}
                </Section>

                <Section title="Waiting on you" to="/requests">
                  {d.pendingRequests?.length ? (
                    <ul className="card divide-y hairline">
                      {d.pendingRequests.map((r) => (
                        <li key={r.id} className="flex items-center gap-3 p-4">
                          <Avatar name={r.sender.fullName} src={r.sender.photoUrl} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-ink">{r.sender.fullName}</p>
                            <p className="truncate text-[13px] text-ink-3">{r.helpRequest?.title || 'Collaboration request'} · {timeAgo(r.createdAt)}</p>
                          </div>
                          <Badge tone={STATUS_TONE[r.status]}>Pending</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState title="No pending requests" />
                  )}
                </Section>
              </div>
            </div>
          </div>
        )}
      </AsyncView>
    </>
  )
}
