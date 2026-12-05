import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bookmark, CalendarDays, ExternalLink, Flag, Paperclip, Pencil, Send, Users } from 'lucide-react'
import Avatar from '../../components/common/Avatar'
import Badge, { STATUS_TONE } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import ReportModal from '../../components/common/ReportModal'
import SkillChips from '../../components/common/SkillChips'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import StudentCard from '../../components/profile/StudentCard'
import SendRequestModal from '../../components/collaboration/SendRequestModal'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { helpApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { assistanceLabel, label } from '../../utils/constants'
import { fileUrl, formatDate, timeAgo } from '../../utils/format'

export default function HelpDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const toast = useToast()
  const state = useAsync(() => helpApi.get(id), [id])
  const recs = useAsync(() => helpApi.recommended(id, 6), [id])
  const [applying, setApplying] = useState(false)
  const [target, setTarget] = useState(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [reporting, setReporting] = useState(false)
  useTitle(state.data?.title || 'Help request')

  const save = async () => {
    try {
      const { data, message } = await helpApi.toggleSave(id)
      state.setData((d) => ({ ...d, saved: data.saved }))
      toast.success(message)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={2} height="h-64" />}>
      {(h) => {
        const mine = h.owner.id === user.id
        const open = h.status === 'OPEN'
        return (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-6">
              <header>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={STATUS_TONE[h.status]} dot>{label(h.status)}</Badge>
                  <Badge>{h.category}</Badge>
                  <Badge>{label(h.difficulty)}</Badge>
                </div>
                <h1 className="mt-3 text-[32px] leading-tight text-ink">{h.title}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-2">
                  <Link to={`/profile/${h.owner.id}`} className="inline-flex items-center gap-2 hover:underline">
                    <Avatar name={h.owner.fullName} src={h.owner.photoUrl} size="xs" /> {h.owner.fullName}
                  </Link>
                  <span>{timeAgo(h.createdAt)}</span>
                  {h.expectedCompletionDate && <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} strokeWidth={1.5} /> Needed by {formatDate(h.expectedCompletionDate)}</span>}
                  <span className="inline-flex items-center gap-1.5"><Users size={14} strokeWidth={1.5} /> {h.collaborationType === 'GROUP' ? `${h.collaboratorsNeeded} people` : 'One person'}</span>
                </div>
              </header>

              <section className="card space-y-5 p-6">
                <div>
                  <h2 className="mb-2 text-base font-medium text-ink">The problem</h2>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{h.description}</p>
                </div>
                {h.projectDescription && (
                  <div>
                    <h2 className="mb-2 text-base font-medium text-ink">Project background</h2>
                    <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{h.projectDescription}</p>
                  </div>
                )}
                <div>
                  <h2 className="mb-2 text-base font-medium text-ink">Skills needed</h2>
                  <SkillChips skills={h.requiredSkills} max={20} />
                </div>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div><dt className="text-ink-3">Type of help</dt><dd className="mt-0.5 text-ink">{assistanceLabel(h.assistanceType)}</dd></div>
                  <div><dt className="text-ink-3">Offers waiting</dt><dd className="tabular mt-0.5 text-ink">{h.pendingOffers}</dd></div>
                </dl>
                {(h.links?.length > 0 || h.attachments?.length > 0) && (
                  <ul className="space-y-1.5 border-t hairline pt-4 text-sm">
                    {h.links.map((l) => (
                      <li key={l}><a href={l} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-accent hover:underline"><ExternalLink size={14} strokeWidth={1.5} /> <span className="break-all">{l}</span></a></li>
                    ))}
                    {h.attachments.map((a) => (
                      <li key={a}><a href={fileUrl(a)} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-accent hover:underline"><Paperclip size={14} strokeWidth={1.5} /> {a.split('/').pop()}</a></li>
                    ))}
                  </ul>
                )}
              </section>

              {h.collaborationId && (
                <div className="card flex items-center justify-between gap-3 p-4">
                  <p className="text-sm text-ink-2">A workspace exists for this request.</p>
                  <Button to={`/collaborations/${h.collaborationId}`} variant="secondary" size="sm">Open workspace</Button>
                </div>
              )}
            </div>

            <aside className="space-y-6">
              <div className="card space-y-3 p-5">
                {mine ? (
                  <>
                    <Button to={`/help-requests/${h.id}/edit`} variant="secondary" className="w-full"><Pencil size={16} strokeWidth={1.5} /> Edit request</Button>
                    {h.status !== 'CLOSED' && <Button variant="secondary" className="w-full" onClick={() => setConfirmClose(true)}>Close request</Button>}
                    <Button variant="danger" className="w-full" onClick={() => setConfirmDelete(true)}>Delete</Button>
                  </>
                ) : isAdmin ? (
                  <p className="text-sm text-ink-2">Viewing as administrator.</p>
                ) : (
                  <>
                    {h.myRequestStatus ? (
                      <p className="rounded-control bg-raised px-3 py-2 text-sm text-ink-2">You offered to help. Status: <span className="font-medium text-ink">{label(h.myRequestStatus)}</span></p>
                    ) : (
                      <Button className="w-full" disabled={!open} onClick={() => setApplying(true)}><Send size={16} strokeWidth={1.5} /> Offer to help</Button>
                    )}
                    {!open && !h.myRequestStatus && <p className="text-[13px] text-ink-3">This request is no longer open.</p>}
                    <Button variant="secondary" className="w-full" onClick={save}>
                      <Bookmark size={16} strokeWidth={1.5} className={h.saved ? 'fill-current' : ''} /> {h.saved ? 'Saved' : 'Save'}
                    </Button>
                    <Button variant="ghost" className="w-full" onClick={() => setReporting(true)}><Flag size={16} strokeWidth={1.5} /> Report</Button>
                  </>
                )}
              </div>

              {mine && h.status !== 'CLOSED' && (
                <section>
                  <h2 className="mb-3 text-base font-medium text-ink">Recommended helpers</h2>
                  <AsyncView state={recs} skeleton={<SkeletonRows rows={2} height="h-48" />} isEmpty={(d) => d.length === 0} empty={<EmptyState title="No matches yet" message="Add more specific skills to find helpers." />}>
                    {(list) => (
                      <div className="space-y-4">
                        {list.map((r) => (
                          <StudentCard key={r.student.id} student={r.student} match={r} onRequest={setTarget} requestLabel="Invite to help" />
                        ))}
                      </div>
                    )}
                  </AsyncView>
                </section>
              )}
            </aside>

            <SendRequestModal open={applying} student={h.owner} helpRequest={h} defaultSkills={[]} onClose={() => setApplying(false)} onSent={() => state.reload()} />
            <SendRequestModal open={!!target} student={target} helpRequest={h} onClose={() => setTarget(null)} onSent={() => state.reload()} />
            <ReportModal open={reporting} onClose={() => setReporting(false)} targetType="HELP_REQUEST" targetId={h.id} />
            <ConfirmDialog open={confirmClose} onClose={() => setConfirmClose(false)} title="Close this request" message="Students will no longer be able to offer help. You can still see it under My requests." confirmLabel="Close request" onConfirm={async () => { try { const u = await helpApi.close(h.id); state.setData((d) => ({ ...d, status: u.status })); toast.success('Request closed') } catch (e) { toast.error(errorMessage(e)); throw e } }} />
            <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} danger title="Delete this request" message="This cannot be undone." confirmLabel="Delete" onConfirm={async () => { try { await helpApi.remove(h.id); toast.success('Request deleted'); navigate('/help-requests') } catch (e) { toast.error(errorMessage(e)); throw e } }} />
          </div>
        )
      }}
    </AsyncView>
  )
}
