import { useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import { Select, Textarea } from '../../components/forms/Field'
import TagInput from '../../components/forms/TagInput'
import { AsyncView, SkeletonRows } from '../../components/common/States'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { useTitle } from '../../hooks/useTitle'
import { UserProfile } from '@clerk/clerk-react'
import { mentorApi, studentsApi } from '../../services/endpoints'
import { clerkAppearance } from '../../utils/clerkAppearance'
import { errorMessage } from '../../services/api'
import { AVAILABILITY, SKILL_SUGGESTIONS, label } from '../../utils/constants'

function Section({ title, description, children }) {
  return (
    <section className="card p-6">
      <h2 className="text-base font-medium text-ink">{title}</h2>
      {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  )
}

/** Email, password, sessions and connected accounts are managed by Clerk. */
function Account() {
  return (
    <section>
      <h2 className="mb-3 text-base font-medium text-ink">Account and security</h2>
      <UserProfile routing="hash" appearance={clerkAppearance} />
    </section>
  )
}

function StudentSettings({ profile }) {
  const toast = useToast()
  const [availability, setAvailability] = useState(profile.card.availability || 'AVAILABLE')
  const [savingA, setSavingA] = useState(false)
  const [m, setM] = useState({ enabled: profile.card.mentor, mentorSkills: profile.mentorSkills || [], mentorBio: profile.mentorBio || '' })
  const [savingM, setSavingM] = useState(false)

  const saveAvailability = async () => {
    setSavingA(true)
    try {
      await studentsApi.update({ availability })
      toast.success('Availability updated')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSavingA(false)
    }
  }
  const saveMentor = async (e) => {
    e.preventDefault()
    setSavingM(true)
    try {
      await mentorApi.settings(m)
      toast.success(m.enabled ? 'You are listed as a mentor' : 'Mentoring turned off')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSavingM(false)
    }
  }
  return (
    <>
      <Section title="Availability" description="Shown on your profile and used when recommending you to others.">
        <div className="flex max-w-md items-end gap-3">
          <Select wrapperClass="flex-1" label="Status" options={AVAILABILITY.map((a) => [a, label(a)])} value={availability} onChange={(e) => setAvailability(e.target.value)} />
          <Button loading={savingA} onClick={saveAvailability}>Save</Button>
        </div>
      </Section>
      <Section title="Mentoring" description="Mentors are listed on the Mentorship page. Mentoring is separate from collaboration requests.">
        <form onSubmit={saveMentor} className="max-w-xl space-y-4">
          <label className="flex items-center gap-3 text-sm text-ink">
            <input type="checkbox" className="size-4 accent-[#4338ca]" checked={m.enabled} onChange={(e) => setM({ ...m, enabled: e.target.checked })} />
            I am available as a mentor
          </label>
          {m.enabled && (
            <>
              <TagInput label="Topics you can mentor on" value={m.mentorSkills} onChange={(v) => setM({ ...m, mentorSkills: v })} suggestions={SKILL_SUGGESTIONS} />
              <Textarea label="About your mentoring" rows={3} value={m.mentorBio} onChange={(e) => setM({ ...m, mentorBio: e.target.value })} maxLength={600} />
            </>
          )}
          <Button type="submit" loading={savingM}>Save mentoring settings</Button>
        </form>
      </Section>
    </>
  )
}

export default function Settings() {
  useTitle('Settings')
  const { user, isAdmin } = useAuth()
  const state = useAsync(() => (isAdmin ? Promise.resolve(null) : studentsApi.me()), [isAdmin])
  return (
    <>
      <PageHeader title="Settings" description={user.email} />
      <div className="mx-auto max-w-3xl space-y-6">
        {isAdmin ? null : (
          <AsyncView state={{ ...state, data: state.data }} skeleton={<SkeletonRows rows={2} height="h-40" />}>
            {(p) => <StudentSettings profile={p} />}
          </AsyncView>
        )}
        <Account />
      </div>
    </>
  )
}
