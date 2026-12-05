import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Logo from '../../components/common/Logo'
import Button from '../../components/common/Button'
import { Input, Select } from '../../components/forms/Field'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useTitle } from '../../hooks/useTitle'
import { studentsApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { ACADEMIC_YEARS, COMMON_DEPARTMENTS } from '../../utils/constants'

/** Shown once after the first sign in. Clerk knows the email; CampusConnect needs the college details. */
export default function Onboarding() {
  useTitle('Finish your profile')
  const { user, patchUser, logout } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [f, setF] = useState({ college: user?.college || '', department: user?.department || '', academicYear: user?.academicYear || '', rollNumber: '' })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  if (user?.onboarded) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />

  const submit = async (e) => {
    e.preventDefault()
    if (!f.academicYear) return setErrors({ academicYear: 'Choose your year' })
    setBusy(true)
    setErrors({})
    try {
      const saved = await studentsApi.update(f)
      patchUser({ ...saved.card, id: user.id, onboarded: true, college: saved.card.college, department: saved.card.department, academicYear: saved.card.academicYear })
      toast.success('You are all set')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const fe = fieldErrors(err)
      if (Object.keys(fe).length) setErrors(fe)
      else toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-5 py-8">
      <Logo />
      <main className="flex flex-1 flex-col justify-center py-10">
        <h1 className="text-[32px] leading-tight text-ink">One more step</h1>
        <p className="mt-2 text-[15px] text-ink-2">Welcome, {user?.fullName}. Tell us where you study so teammates can find you.</p>
        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          <Input label="College" value={f.college} onChange={set('college')} error={errors.college} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Input label="Department" list="departments" value={f.department} onChange={set('department')} error={errors.department} required />
              <datalist id="departments">{COMMON_DEPARTMENTS.map((d) => <option key={d} value={d} />)}</datalist>
            </div>
            <Select label="Year" placeholder="Select" options={ACADEMIC_YEARS} value={f.academicYear} onChange={set('academicYear')} error={errors.academicYear} />
          </div>
          <Input label="Roll number" value={f.rollNumber} onChange={set('rollNumber')} error={errors.rollNumber} required />
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!f.college || !f.department || !f.rollNumber}>
            Continue
          </Button>
        </form>
        <button onClick={logout} className="mt-6 self-start text-sm text-ink-3 hover:text-ink hover:underline">Sign out</button>
      </main>
    </div>
  )
}
