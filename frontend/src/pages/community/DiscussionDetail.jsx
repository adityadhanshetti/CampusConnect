import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ExternalLink, Flag, Heart, Reply, Trash2 } from 'lucide-react'
import Avatar from '../../components/common/Avatar'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import ReportModal from '../../components/common/ReportModal'
import { AsyncView, SkeletonRows } from '../../components/common/States'
import { Textarea } from '../../components/forms/Field'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { discussionApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { timeAgo } from '../../utils/format'

function CommentForm({ onSubmit, placeholder = 'Add a comment', autoFocus, onCancel }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await onSubmit(text.trim())
      setText('')
    } catch {
      /* the caller already showed the error */
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <Textarea aria-label={placeholder} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} maxLength={2000} autoFocus={autoFocus} />
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>Post comment</Button>
      </div>
    </form>
  )
}

function Comment({ c, replies, meId, isAdmin, onReply, onDelete, onReport, depth = 0 }) {
  const [replying, setReplying] = useState(false)
  const kids = replies(c.id)
  return (
    <li>
      <div className="flex gap-3">
        <Avatar name={c.author.fullName} src={c.author.photoUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-3">
            <Link to={`/profile/${c.author.id}`} className="font-medium text-ink hover:underline">{c.author.fullName}</Link> · {timeAgo(c.createdAt)}
          </p>
          <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{c.content}</p>
          <div className="mt-1.5 flex gap-3 text-[13px] text-ink-3">
            {depth < 2 && !isAdmin && (
              <button onClick={() => setReplying((r) => !r)} className="inline-flex items-center gap-1 hover:text-ink"><Reply size={14} strokeWidth={1.5} /> Reply</button>
            )}
            {(c.author.id === meId || isAdmin) && (
              <button onClick={() => onDelete(c)} className="inline-flex items-center gap-1 hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /> Delete</button>
            )}
            {c.author.id !== meId && !isAdmin && (
              <button onClick={() => onReport(c)} className="inline-flex items-center gap-1 hover:text-ink"><Flag size={14} strokeWidth={1.5} /> Report</button>
            )}
          </div>
          {replying && (
            <div className="mt-3">
              <CommentForm
                autoFocus
                placeholder={`Reply to ${c.author.fullName}`}
                onCancel={() => setReplying(false)}
                onSubmit={async (t) => {
                  await onReply(t, c.id)
                  setReplying(false)
                }}
              />
            </div>
          )}
          {kids.length > 0 && (
            <ul className="mt-4 space-y-4 border-l hairline pl-4">
              {kids.map((r) => (
                <Comment key={r.id} c={r} replies={replies} meId={meId} isAdmin={isAdmin} onReply={onReply} onDelete={onDelete} onReport={onReport} depth={depth + 1} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  )
}

export default function DiscussionDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const toast = useToast()
  const state = useAsync(() => discussionApi.get(id), [id])
  const comments = useAsync(() => discussionApi.comments(id), [id])
  const [delTarget, setDelTarget] = useState(null)
  const [delPost, setDelPost] = useState(false)
  const [report, setReport] = useState(null)
  useTitle(state.data?.title || 'Discussion')

  const byParent = useMemo(() => {
    const m = {}
    ;(comments.data || []).forEach((c) => {
      const k = c.parentId || 'root'
      ;(m[k] ||= []).push(c)
    })
    return m
  }, [comments.data])
  const replies = (pid) => byParent[pid] || []

  const like = async () => {
    try {
      state.setData(await discussionApi.like(id))
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const add = async (content, parentId) => {
    try {
      const c = await discussionApi.addComment(id, { content, parentId })
      comments.setData((cur) => [...(cur || []), c])
      state.setData((d) => ({ ...d, commentCount: d.commentCount + 1 }))
    } catch (e) {
      toast.error(errorMessage(e))
      throw e
    }
  }

  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={2} height="h-48" />}>
      {(d) => (
        <div className="mx-auto max-w-3xl">
          <Link to="/community" className="text-[13px] text-ink-3 hover:text-ink hover:underline">Community</Link>
          <article className="card mt-3 p-6">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
              <Badge tone="accent">{d.category}</Badge>
              <Link to={`/profile/${d.author.id}`} className="inline-flex items-center gap-1.5 hover:underline">
                <Avatar name={d.author.fullName} src={d.author.photoUrl} size="xs" /> {d.author.fullName}
              </Link>
              <span>{timeAgo(d.createdAt)}</span>
            </div>
            <h1 className="mt-3 text-[28px] leading-tight text-ink">{d.title}</h1>
            <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{d.content}</p>
            {d.resourceLinks?.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-sm">
                {d.resourceLinks.map((l) => (
                  <li key={l}>
                    <a href={l} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-accent hover:underline">
                      <ExternalLink size={14} strokeWidth={1.5} /> <span className="break-all">{l}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {d.tags?.length > 0 && (
              <p className="mt-4 flex flex-wrap gap-2 font-mono text-xs text-ink-3">
                {d.tags.map((t) => <span key={t}>#{t}</span>)}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t hairline pt-4">
              <Button variant="secondary" size="sm" onClick={like} aria-pressed={d.liked}>
                <Heart size={16} strokeWidth={1.5} className={d.liked ? 'fill-current text-danger' : ''} /> <span className="tabular">{d.likeCount}</span>
              </Button>
              {(d.author.id === user.id || isAdmin) && (
                <Button variant="danger" size="sm" onClick={() => setDelPost(true)}><Trash2 size={16} strokeWidth={1.5} /> Delete</Button>
              )}
              {d.author.id !== user.id && !isAdmin && (
                <Button variant="ghost" size="sm" onClick={() => setReport({ type: 'DISCUSSION', id: d.id })}><Flag size={16} strokeWidth={1.5} /> Report</Button>
              )}
            </div>
          </article>

          <section className="mt-8" aria-label="Comments">
            <h2 className="mb-4 text-lg text-ink">
              <span className="tabular">{d.commentCount}</span> {d.commentCount === 1 ? 'comment' : 'comments'}
            </h2>
            {!isAdmin && <div className="mb-6"><CommentForm onSubmit={(t) => add(t)} /></div>}
            <AsyncView state={comments} skeleton={<SkeletonRows rows={2} height="h-16" />} isEmpty={(l) => l.length === 0} empty={<p className="py-6 text-center text-sm text-ink-3">No comments yet.</p>}>
              {() => (
                <ul className="space-y-6">
                  {replies('root').map((c) => (
                    <Comment key={c.id} c={c} replies={replies} meId={user.id} isAdmin={isAdmin} onReply={add} onDelete={setDelTarget} onReport={(x) => setReport({ type: 'COMMENT', id: x.id })} />
                  ))}
                </ul>
              )}
            </AsyncView>
          </section>

          <ConfirmDialog
            open={!!delTarget}
            onClose={() => setDelTarget(null)}
            danger
            title="Delete comment"
            message="Replies to this comment are deleted too."
            confirmLabel="Delete"
            onConfirm={async () => {
              try {
                await discussionApi.removeComment(delTarget.id)
                comments.reload()
                state.reload()
                toast.success('Comment deleted')
              } catch (e) {
                toast.error(errorMessage(e))
                throw e
              }
            }}
          />
          <ConfirmDialog
            open={delPost}
            onClose={() => setDelPost(false)}
            danger
            title="Delete discussion"
            message="The discussion and all of its comments are removed."
            confirmLabel="Delete"
            onConfirm={async () => {
              try {
                await discussionApi.remove(id)
                toast.success('Discussion deleted')
                navigate('/community')
              } catch (e) {
                toast.error(errorMessage(e))
                throw e
              }
            }}
          />
          {report && <ReportModal open onClose={() => setReport(null)} targetType={report.type} targetId={report.id} />}
        </div>
      )}
    </AsyncView>
  )
}
