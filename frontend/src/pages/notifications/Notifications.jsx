import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pagination from '../../components/common/Pagination'
import Tabs from '../../components/common/Tabs'
import { AsyncView, EmptyState, SkeletonRows } from '../../components/common/States'
import { useNotifications } from '../../context/NotificationContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { notificationApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { timeAgo } from '../../utils/format'

export default function Notifications() {
  useTitle('Notifications')
  const toast = useToast()
  const { unread, setUnread, lastPushed } = useNotifications()
  const [tab, setTab] = useState('all')
  const [page, setPage] = useState(0)
  const state = useAsync(() => notificationApi.list({ unreadOnly: tab === 'unread' || undefined, page }), [tab, page, lastPushed])

  const open = async (n) => {
    if (n.read) return
    try {
      await notificationApi.read(n.id)
      state.setData((d) => ({ ...d, items: d.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)) }))
      setUnread((c) => Math.max(0, c - 1))
    } catch {
      /* navigation still works if marking fails */
    }
  }
  const readAll = async () => {
    try {
      await notificationApi.readAll()
      setUnread(0)
      state.reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const remove = async (n) => {
    try {
      await notificationApi.remove(n.id)
      if (!n.read) setUnread((c) => Math.max(0, c - 1))
      state.reload()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="secondary" onClick={readAll} disabled={unread === 0}><CheckCheck size={16} strokeWidth={1.5} /> Mark all read</Button>} />
      <Tabs className="mb-5" active={tab} onChange={(t) => { setPage(0); setTab(t) }} items={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread', count: unread }]} />
      <AsyncView state={state} skeleton={<SkeletonRows rows={4} height="h-16" />} isEmpty={(d) => d.items.length === 0} empty={<EmptyState icon={Bell} title={tab === 'unread' ? 'You are all caught up' : 'No notifications yet'} message="Requests, messages and feedback show up here." />}>
        {(d) => (
          <div>
            <ul className="card divide-y hairline">
              {d.items.map((n) => {
                const body = (
                  <>
                    <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-accent'}`} />
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm ${n.read ? 'text-ink-2' : 'font-medium text-ink'}`}>{n.title}</p>
                      <p className="mt-0.5 text-sm text-ink-2">{n.message}</p>
                      <p className="mt-1 text-xs text-ink-3">{timeAgo(n.createdAt)}</p>
                    </div>
                  </>
                )
                return (
                  <li key={n.id} className="flex items-start gap-1 pr-2 transition-colors duration-150 hover:bg-raised/50">
                    {n.link ? (
                      <Link to={n.link} onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-3 p-4">{body}</Link>
                    ) : (
                      <button onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-3 p-4 text-left">{body}</button>
                    )}
                    <button onClick={() => remove(n)} aria-label="Delete notification" className="mt-3 rounded-md p-1.5 text-ink-3 transition-colors duration-150 hover:bg-danger-soft hover:text-danger"><Trash2 size={14} strokeWidth={1.5} /></button>
                  </li>
                )
              })}
            </ul>
            <Pagination page={d.page} totalPages={d.totalPages} onChange={setPage} />
          </div>
        )}
      </AsyncView>
    </>
  )
}
