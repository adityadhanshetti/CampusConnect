import { Link } from 'react-router-dom'
import { ArrowRight, FolderKanban, HandHelping, MessagesSquare, Search, Star, UsersRound } from 'lucide-react'
import Logo from '../components/common/Logo'
import Button from '../components/common/Button'
import MatchMeter from '../components/common/MatchMeter'
import Avatar from '../components/common/Avatar'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../hooks/useAsync'
import { useTitle } from '../hooks/useTitle'
import { platformApi } from '../services/endpoints'
import { pluralize } from '../utils/format'

function Preview() {
  return (
    <div className="card overflow-hidden shadow-float" aria-hidden>
      <div className="flex items-center gap-1.5 border-b hairline bg-raised px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-ink/15" />
        <span className="size-2.5 rounded-full bg-ink/15" />
        <span className="size-2.5 rounded-full bg-ink/15" />
        <span className="ml-3 font-mono text-xs text-ink-3">help request</span>
      </div>
      <div className="grid gap-0 md:grid-cols-[1.1fr_1fr]">
        <div className="space-y-3 p-5">
          <span className="inline-flex h-6 items-center rounded-md bg-match-soft px-2 text-xs font-medium text-match">Open</span>
          <h3 className="font-display text-[22px] leading-tight text-ink">Debug a Spring Boot JWT filter that rejects valid tokens</h3>
          <p className="text-sm text-ink-2">Tokens verify in a unit test but every request through the filter returns 401. Need a second pair of eyes before Friday.</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {['Spring Boot', 'Java', 'REST APIs'].map((s) => (
              <span key={s} className="rounded-md bg-raised px-2 py-1 text-xs text-ink-2">{s}</span>
            ))}
          </div>
        </div>
        <div className="border-t hairline bg-canvas/60 p-5 md:border-l md:border-t-0">
          <p className="mb-3 text-xs text-ink-3">Suggested helpers</p>
          <div className="space-y-3">
            {[
              ['Kabir Nair', 'Information Technology', 92, { skills: 40, interests: 14, category: 10, record: 12, experience: 10, availability: 6 }],
              ['Diya Menon', 'Computer Science', 78, { skills: 36, interests: 10, category: 8, record: 8, experience: 10, availability: 6 }],
            ].map(([name, dept, score, parts]) => (
              <div key={name} className="rounded-[12px] border hairline bg-surface p-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{name}</p>
                    <p className="truncate text-xs text-ink-3">{dept}</p>
                  </div>
                </div>
                <div className="mt-2.5">
                  <MatchMeter score={score} breakdown={parts} size="sm" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

const STEPS = [
  [HandHelping, 'Post what you need', 'Describe the problem, the skills it takes and when you need it by.'],
  [Search, 'See who fits', 'Students are ranked by skills, interests and past work, with the reasons shown.'],
  [FolderKanban, 'Work in one place', 'Accepting a request opens a private workspace with tasks, chat and files.'],
  [Star, 'Leave honest feedback', 'Finished projects earn ratings that build a reputation others can trust.'],
]

const FEATURES = [
  [UsersRound, 'Find teammates', 'Post the roles your hackathon or project team still needs and review applications.'],
  [MessagesSquare, 'Community discussions', 'Ask in the open, share resources and keep answers where others can find them.'],
]

export default function Landing() {
  useTitle('Connect. Collaborate. Create. Grow.')
  const { user, isAdmin } = useAuth()
  const stats = useAsync(() => platformApi.stats(), [])
  const home = isAdmin ? '/admin' : '/dashboard'
  const s = stats.data

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Site">
          {user ? (
            <Button to={home} size="sm">Open dashboard</Button>
          ) : (
            <>
              <Link to="/login" className="px-3 text-sm text-ink-2 hover:text-ink">Sign in</Link>
              <Button to="/register" size="sm">Get started</Button>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-[1200px] px-5 pb-16 pt-12 sm:px-8 lg:pt-20">
          <div className="max-w-3xl">
            <p className="mb-4 font-mono text-[13px] text-accent">Connect. Collaborate. Create. Grow.</p>
            <h1 className="font-display text-[36px] leading-[1.15] text-ink sm:text-[50px]">
              Stuck on a project? Someone on your campus already knows how.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-2">
              CampusConnect matches students who need help with students who can give it, then gives them a private workspace to finish the work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button to={user ? home : '/register'} size="lg">
                {user ? 'Open dashboard' : 'Create your account'} <ArrowRight size={18} strokeWidth={1.5} />
              </Button>
              {!user && <Button to="/login" variant="secondary" size="lg">Sign in</Button>}
            </div>
          </div>
          <div className="mt-14 lg:mt-20">
            <Preview />
          </div>
        </section>

        {s && (
          <section className="border-y hairline bg-surface" aria-label="Platform numbers">
            <dl className="mx-auto grid max-w-[1200px] grid-cols-2 gap-y-6 px-5 py-8 sm:px-8 lg:grid-cols-4">
              {[
                ['Students', s.students],
                ['Help requests', s.helpRequests],
                ['Collaborations', s.collaborations],
                ['Mentors', s.mentors],
              ].map(([k, v]) => (
                <div key={k}>
                  <dd className="tabular text-[32px] leading-none text-ink">{v}</dd>
                  <dt className="mt-1.5 text-sm text-ink-3">{k}</dt>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
          <h2 className="max-w-xl text-[32px] leading-tight text-ink">From a stuck problem to a finished project</h2>
          <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([Icon, title, body], i) => (
              <li key={title}>
                <div className="flex items-center gap-3">
                  <span className="tabular font-mono text-sm text-ink-3">0{i + 1}</span>
                  <Icon size={18} strokeWidth={1.5} className="text-accent" />
                </div>
                <h3 className="mt-3 text-base font-medium text-ink">{title}</h3>
                <p className="mt-1.5 text-sm text-ink-2">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t hairline bg-surface">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-20 sm:px-8 md:grid-cols-2">
            {FEATURES.map(([Icon, title, body]) => (
              <div key={title} className="flex gap-4">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                  <Icon size={20} strokeWidth={1.5} />
                </span>
                <div>
                  <h3 className="text-lg font-medium text-ink">{title}</h3>
                  <p className="mt-1.5 text-[15px] text-ink-2">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1200px] px-5 py-20 text-center sm:px-8">
          <h2 className="mx-auto max-w-2xl font-display text-[34px] leading-tight text-ink">
            {s ? `Join ${pluralize(s.students, 'student')} already on campus` : 'Start with one request'}
          </h2>
          <Button to={user ? home : '/register'} size="lg" className="mt-8">
            {user ? 'Open dashboard' : 'Create your account'}
          </Button>
        </section>
      </main>

      <footer className="border-t hairline">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-[13px] text-ink-3 sm:px-8">
          <Logo className="!text-sm" />
          <p>Built for college students.</p>
        </div>
      </footer>
    </div>
  )
}
