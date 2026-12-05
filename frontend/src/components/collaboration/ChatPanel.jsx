import { useEffect, useRef, useState } from 'react'
import { Send, Wifi, WifiOff } from 'lucide-react'
import Avatar from '../common/Avatar'
import Button from '../common/Button'
import { Spinner } from '../common/States'
import { collabApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { onSocketStatus, publish, subscribe } from '../../services/socket'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { formatTime, formatDate } from '../../utils/format'

/** Live workspace chat. Messages arrive over STOMP; if the socket is down, sending falls back to REST. */
export default function ChatPanel({ collabId, readOnly }) {
  const { user } = useAuth()
  const toast = useToast()
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [more, setMore] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [online, setOnline] = useState(false)
  const end = useRef(null)
  const stick = useRef(true)

  useEffect(() => {
    let alive = true
    setMessages([])
    setLoading(true)
    collabApi
      .messages(collabId, 0)
      .then((p) => {
        if (!alive) return
        setMessages(p.items)
        setMore(p.page + 1 < p.totalPages)
      })
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => alive && setLoading(false))
    const off = subscribe(`/topic/collab.${collabId}`, (m) => {
      setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]))
    })
    const offStatus = onSocketStatus(setOnline)
    return () => {
      alive = false
      off()
      offStatus()
    }
  }, [collabId, toast])

  useEffect(() => {
    if (stick.current) end.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  const loadOlder = async () => {
    stick.current = false
    const next = page + 1
    try {
      const p = await collabApi.messages(collabId, next)
      setMessages((cur) => [...p.items, ...cur])
      setPage(next)
      setMore(p.page + 1 < p.totalPages)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const send = async (e) => {
    e.preventDefault()
    const content = text.trim()
    if (!content) return
    stick.current = true
    setSending(true)
    try {
      if (publish(`/app/collab/${collabId}/send`, { content })) {
        setText('')
      } else {
        const m = await collabApi.sendMessage(collabId, content)
        setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]))
        setText('')
      }
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="card flex h-[620px] flex-col">
      <div className="flex items-center justify-between border-b hairline px-4 py-2.5 text-[13px]">
        <span className="font-medium text-ink">Team chat</span>
        <span className={`inline-flex items-center gap-1.5 ${online ? 'text-ok' : 'text-ink-3'}`}>
          {online ? <Wifi size={14} strokeWidth={1.5} /> : <WifiOff size={14} strokeWidth={1.5} />} {online ? 'Live' : 'Reconnecting'}
        </span>
      </div>
      <div className="scroll-thin flex-1 space-y-3 overflow-y-auto px-4 py-4" role="log" aria-live="polite">
        {loading && <div className="flex justify-center py-8"><Spinner /></div>}
        {more && <div className="text-center"><Button variant="ghost" size="sm" onClick={loadOlder}>Load earlier messages</Button></div>}
        {!loading && messages.length === 0 && <p className="py-12 text-center text-sm text-ink-3">No messages yet. Say hello.</p>}
        {messages.map((m, i) => {
          const mine = m.senderId === user.id
          const day = formatDate(m.createdAt)
          const showDay = i === 0 || day !== formatDate(messages[i - 1].createdAt)
          return (
            <div key={m.id}>
              {showDay && <p className="my-2 text-center text-xs text-ink-3">{day}</p>}
              <div className={`flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
                {!mine && <Avatar name={m.senderName} src={m.senderPhoto} size="xs" />}
                <div className={`max-w-[75%] ${mine ? 'items-end' : ''}`}>
                  <p className={`mb-0.5 text-xs text-ink-3 ${mine ? 'text-right' : ''}`}>{mine ? 'You' : m.senderName} · <span className="tabular">{formatTime(m.createdAt)}</span></p>
                  <p className={`whitespace-pre-wrap break-words rounded-[14px] px-3.5 py-2 text-sm ${mine ? 'bg-accent text-white' : 'bg-raised text-ink'}`}>{m.content}</p>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={end} />
      </div>
      {readOnly ? (
        <p className="border-t hairline px-4 py-3 text-center text-[13px] text-ink-3">This workspace is completed. Chat is read only.</p>
      ) : (
        <form onSubmit={send} className="flex gap-2 border-t hairline p-3">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Write a message" aria-label="Message" className="h-10 flex-1 rounded-control border border-ink/15 bg-surface px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20" />
          <Button type="submit" loading={sending} disabled={!text.trim()} aria-label="Send message"><Send size={16} strokeWidth={1.5} /></Button>
        </form>
      )}
    </div>
  )
}
