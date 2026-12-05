import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { ExternalLink, Flag, GitBranch, Briefcase, Globe, Pencil, Send, Award } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Avatar from '../../components/common/Avatar'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ProgressBar from '../../components/common/ProgressBar'
import SkillChips from '../../components/common/SkillChips'
import { RatingSummary, Stars } from '../../components/common/Rating'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import ReportModal from '../../components/common/ReportModal'
import SendRequestModal from '../../components/collaboration/SendRequestModal'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { studentsApi } from '../../services/endpoints'
import { label } from '../../utils/constants'
import { formatDate, timeAgo } from '../../utils/format'

function Block({ title, children }) {
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-base font-medium text-ink">{title}</h2>
      {children}
    </section>
  )
}

function Bar({ name, value }) {
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <span className="w-28 shrink-0 text-ink-2">{name}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full bg-accent" style={{ width: `${(value / 5) * 100}%` }} />
      </div>
      <span className="tabular w-8 text-right font-mono text-ink-3">{value ? value.toFixed(1) : '-'}</span>
    </div>
  )
}

export default function Profile() {
  const { id } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const targetId = id || user.id
  const own = targetId === user.id
  const state = useAsync(async () => {
    const [profile, rep] = await Promise.all([own ? studentsApi.me() : studentsApi.get(targetId), studentsApi.reputation(targetId)])
    return { profile, rep }
  }, [targetId])
  const [requesting, setRequesting] = useState(false)
  const [reporting, setReporting] = useState(false)
  useTitle(state.data?.profile.card.fullName || 'Profile')

  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={3} height="h-48" />}>
      {({ profile: p, rep }) => {
        const c = p.card
        return (
          <>
            <PageHeader
              title={own ? 'My profile' : c.fullName}
              actions={
                own ? (
                  <Button to="/profile/edit"><Pencil size={16} strokeWidth={1.5} /> Edit profile</Button>
                ) : (
                  <>
                    <Button onClick={() => setRequesting(true)}><Send size={16} strokeWidth={1.5} /> Send request</Button>
                    <Button variant="ghost" onClick={() => setReporting(true)}><Flag size={16} strokeWidth={1.5} /> Report</Button>
                  </>
                )
              }
            />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-6">
                <section className="card flex flex-wrap items-start gap-5 p-6">
                  <Avatar name={c.fullName} src={c.photoUrl} size="xl" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[22px] text-ink">{c.fullName}</h2>
                    <p className="mt-0.5 text-sm text-ink-2">{c.department} · {c.academicYear}</p>
                    <p className="text-sm text-ink-3">{c.college}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Badge tone={STATUS_TONE[c.availability]} dot>{label(c.availability)}</Badge>
                      {c.experienceLevel && <Badge>{label(c.experienceLevel)}</Badge>}
                      {c.mentor && <Badge tone="accent">Mentor</Badge>}
                      <RatingSummary avg={c.avgRating} count={c.ratingCount} />
                    </div>
                    {c.bio && <p className="mt-4 max-w-2xl text-[15px] text-ink-2">{c.bio}</p>}
                    <div className="mt-4 flex flex-wrap gap-4 text-sm">
                      {p.GitBranch && <a className="inline-flex items-center gap-1.5 text-ink-2 hover:text-accent" href={p.GitBranch} target="_blank" rel="noreferrer noopener"><GitBranch size={16} strokeWidth={1.5} /> GitBranch</a>}
                      {p.Briefcase && <a className="inline-flex items-center gap-1.5 text-ink-2 hover:text-accent" href={p.Briefcase} target="_blank" rel="noreferrer noopener"><Briefcase size={16} strokeWidth={1.5} /> Briefcase</a>}
                      {p.portfolio && <a className="inline-flex items-center gap-1.5 text-ink-2 hover:text-accent" href={p.portfolio} target="_blank" rel="noreferrer noopener"><Globe size={16} strokeWidth={1.5} /> Portfolio</a>}
                    </div>
                  </div>
                </section>

                <Block title="Skills">
                  {c.skills.length ? <SkillChips skills={c.skills} max={40} /> : <p className="text-sm text-ink-3">No skills added yet.</p>}
                  {p.technologies?.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-[13px] text-ink-3">Technologies</p>
                      <SkillChips skills={p.technologies} max={40} />
                    </div>
                  )}
                  {c.interests.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-[13px] text-ink-3">Interests</p>
                      <SkillChips skills={c.interests} max={40} />
                    </div>
                  )}
                </Block>

                {p.projects?.length > 0 && (
                  <Block title="Projects">
                    <ul className="divide-y hairline">
                      {p.projects.map((pr, i) => (
                        <li key={i} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-ink">{pr.title}</p>
                            {pr.url && <a href={pr.url} target="_blank" rel="noreferrer noopener" aria-label={`Open ${pr.title}`} className="text-ink-3 hover:text-accent"><ExternalLink size={14} strokeWidth={1.5} /></a>}
                          </div>
                          {pr.description && <p className="mt-1 text-sm text-ink-2">{pr.description}</p>}
                          {pr.technologies?.length > 0 && <div className="mt-2"><SkillChips skills={pr.technologies} /></div>}
                        </li>
                      ))}
                    </ul>
                  </Block>
                )}

                {p.achievements?.length > 0 && (
                  <Block title="Achievements">
                    <ul className="space-y-2">
                      {p.achievements.map((a, i) => (
                        <li key={i} className="flex gap-2.5 text-sm text-ink-2"><Award size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-ink-3" /> {a}</li>
                      ))}
                    </ul>
                  </Block>
                )}

                <Block title="Collaboration history">
                  {p.history?.length ? (
                    <ul className="divide-y hairline">
                      {p.history.map((h) => (
                        <li key={h.collaborationId} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                          <span className="truncate text-ink">{h.title}</span>
                          <span className="shrink-0 text-[13px] text-ink-3">{h.memberCount} members · {formatDate(h.completedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-3">No completed collaborations yet.</p>
                  )}
                </Block>
              </div>

              <aside className="space-y-6">
                {own && (
                  <section className="card p-5">
                    <ProgressBar value={p.profileCompletion} label="Profile completion" />
                    <p className="mt-2 text-xs text-ink-3">{p.email}</p>
                  </section>
                )}
                <Block title="Reputation">
                  <div className="flex items-end gap-3">
                    <span className="tabular text-[40px] leading-none text-ink">{rep.ratingCount ? rep.avgRating.toFixed(1) : '-'}</span>
                    <div className="pb-1"><Stars value={rep.avgRating} /><p className="mt-1 text-xs text-ink-3">{rep.ratingCount} reviews · {rep.completedCollaborations} completed</p></div>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <Bar name="Technical" value={rep.avgTechnical} />
                    <Bar name="Communication" value={rep.avgCommunication} />
                    <Bar name="Teamwork" value={rep.avgTeamwork} />
                  </div>
                  {rep.badges?.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{rep.badges.map((b) => <Badge key={b} tone="accent">{b}</Badge>)}</div>}
                </Block>
                <Block title="Reviews">
                  {rep.reviews?.length ? (
                    <ul className="space-y-4">
                      {rep.reviews.map((r) => (
                        <li key={r.id}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium text-ink">{r.reviewer.fullName}</span>
                            <Stars value={r.overall} size={12} />
                          </div>
                          {r.review && <p className="mt-1 text-sm text-ink-2">{r.review}</p>}
                          <p className="mt-1 text-xs text-ink-3">{r.collaborationTitle} · {timeAgo(r.createdAt)}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState title="No reviews yet" message="Reviews appear after a completed collaboration." className="!py-8" />
                  )}
                </Block>
              </aside>
            </div>
            {!own && (
              <>
                <SendRequestModal open={requesting} onClose={() => setRequesting(false)} student={c} onSent={() => toast.success('Request sent')} />
                <ReportModal open={reporting} onClose={() => setReporting(false)} targetType="USER" targetId={c.id} />
              </>
            )}
          </>
        )
      }}
    </AsyncView>
  )
}
