import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, ChevronDown, Compass, GraduationCap, HandHelping, LayoutDashboard, LogOut, Menu, MessagesSquare,
  Plus, Search, Settings, ShieldCheck, UserRound, Users, UsersRound, X, Inbox, FolderKanban,
} from 'lucide-react'
import Avatar from '../common/Avatar'
import Logo from '../common/Logo'
import Button from '../common/Button'
import { useAuth } from '../../context/AuthContext'
import { useNotifications } from '../../context/NotificationContext'

const SECTIONS = [
  { items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    title: 'Find help',
    items: [
      { to: '/help-requests', label: 'Help requests', icon: HandHelping },
      { to: '/explore', label: 'Explore students', icon: Compass },
      { to: '/teams', label: 'Find teammates', icon: UsersRound },
    ],
  },
  {
    title: 'Collaborate',
    items: [
      { to: '/requests', label: 'Requests', icon: Inbox },
      { to: '/collaborations', label: 'My collaborations', icon: FolderKanban },
    ],
  },
  {
    title: 'Community',
    items: [
      { to: '/community', label: 'Discussions', icon: MessagesSquare },
      { to: '/mentorship', label: 'Mentorship', icon: GraduationCap },
    ],
  },
]

function NavItem({ to, label, icon: Icon, badge, onNavigate }) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex h-9 items-center gap-2.5 rounded-control px-2.5 text-sm transition-colors duration-150 ${
          isActive ? 'bg-raised font-medium text-ink shadow-[inset_0_0_0_1px_rgb(17_24_39/0.06)]' : 'text-ink-2 hover:bg-raised/70 hover:text-ink'
        }`
      }
    >
      <Icon size={18} strokeWidth={1.5} className="shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {badge > 0 && <span className="tabular rounded-md bg-accent px-1.5 font-mono text-[11px] leading-5 text-white">{badge > 99 ? '99+' : badge}</span>}
    </NavLink>
  )
}

function Sidebar({ onNavigate }) {
  const { isAdmin } = useAuth()
  const { unread } = useNotifications()
  const sections = isAdmin ? [{ title: 'Moderation', items: [{ to: '/admin', label: 'Admin dashboard', icon: ShieldCheck }] }, ...SECTIONS.slice(3)] : SECTIONS
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center px-4">
        <Logo to={isAdmin ? '/admin' : '/dashboard'} />
      </div>
      <nav className="scroll-thin flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        {sections.map((section, i) => (
          <div key={i} className={i === 0 ? 'mt-1' : 'mt-6'}>
            {section.title && <p className="mb-2 px-2.5 text-xs text-ink-3">{section.title}</p>}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavItem key={item.to} {...item} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
        <div className="mt-6">
          <p className="mb-2 px-2.5 text-xs text-ink-3">Account</p>
          <div className="space-y-0.5">
            <NavItem to="/notifications" label="Notifications" icon={Bell} badge={unread} onNavigate={onNavigate} />
            {!isAdmin && <NavItem to="/profile" label="My profile" icon={UserRound} onNavigate={onNavigate} />}
            <NavItem to="/settings" label="Settings" icon={Settings} onNavigate={onNavigate} />
          </div>
        </div>
      </nav>
    </div>
  )
}

function UserMenu() {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-10 items-center gap-2 rounded-control pl-1 pr-2 transition-colors duration-150 hover:bg-raised"
      >
        <Avatar name={user.fullName} src={user.photoUrl} size="sm" />
        <span className="hidden max-w-[10rem] truncate text-sm font-medium text-ink md:block">{user.fullName}</span>
        <ChevronDown size={16} strokeWidth={1.5} className="text-ink-3" />
      </button>
      {open && (
        <div role="menu" className="toast-in absolute right-0 top-12 z-40 w-60 rounded-[14px] border hairline bg-surface p-1.5 shadow-float">
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-medium text-ink">{user.fullName}</p>
            <p className="truncate text-[13px] text-ink-3">{user.email}</p>
          </div>
          <div className="my-1 border-t hairline" />
          {!isAdmin && (
            <button role="menuitem" onClick={() => { setOpen(false); navigate('/profile') }} className="flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-sm text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink">
              <UserRound size={16} strokeWidth={1.5} /> My profile
            </button>
          )}
          <button role="menuitem" onClick={() => { setOpen(false); navigate('/settings') }} className="flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-sm text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink">
            <Settings size={16} strokeWidth={1.5} /> Settings
          </button>
          <button role="menuitem" onClick={async () => { setOpen(false); await logout(); navigate('/') }} className="flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-sm text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink">
            <LogOut size={16} strokeWidth={1.5} /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

function TopBar({ onMenu }) {
  const { isAdmin } = useAuth()
  const { unread } = useNotifications()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const search = (e) => {
    e.preventDefault()
    if (q.trim()) navigate(`/help-requests?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b hairline bg-canvas/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <button onClick={onMenu} className="-ml-1.5 rounded-control p-2 text-ink-2 transition-colors duration-150 hover:bg-raised lg:hidden" aria-label="Open menu">
        <Menu size={20} strokeWidth={1.5} />
      </button>
      {!isAdmin && (
        <form onSubmit={search} role="search" className="relative hidden max-w-md flex-1 sm:block">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search help requests"
            placeholder="Search help requests"
            className="h-9 w-full rounded-control border border-ink/10 bg-surface pl-9 pr-3 text-sm placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </form>
      )}
      <div className="ml-auto flex items-center gap-1.5">
        {!isAdmin && (
          <Button to="/help-requests/new" size="sm" className="hidden sm:inline-flex">
            <Plus size={16} strokeWidth={1.5} /> New request
          </Button>
        )}
        <Link to="/notifications" className="relative rounded-control p-2 text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink" aria-label={`Notifications, ${unread} unread`}>
          <Bell size={20} strokeWidth={1.5} />
          {unread > 0 && (
            <span className="tabular absolute right-0.5 top-0.5 min-w-4 rounded-full bg-accent px-1 text-center font-mono text-[10px] leading-4 text-white">{unread > 9 ? '9+' : unread}</span>
          )}
        </Link>
        <UserMenu />
      </div>
    </header>
  )
}

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  return (
    <div className="min-h-screen lg:pl-[248px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-control focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r hairline bg-surface lg:block">
        <Sidebar />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} aria-hidden />
          <aside className="toast-in absolute inset-y-0 left-0 w-[280px] bg-surface shadow-float">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-3 rounded-md p-1.5 text-ink-3 hover:bg-raised" aria-label="Close menu">
              <X size={18} strokeWidth={1.5} />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <TopBar onMenu={() => setOpen(true)} />
      <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        <div key={location.pathname} className="rise-in">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export { Users }
