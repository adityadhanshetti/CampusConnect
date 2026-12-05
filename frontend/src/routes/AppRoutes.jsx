import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout'
import { PageLoader } from '../components/common/States'
import Button from '../components/common/Button'
import { AdminRoute, ProtectedRoute, PublicOnlyRoute, StudentRoute } from './guards'

const Landing = lazy(() => import('../pages/Landing'))
const SignInPage = lazy(() => import('../pages/auth/SignInPage').then((m) => ({ default: m.SignInPage })))
const SignUpPage = lazy(() => import('../pages/auth/SignInPage').then((m) => ({ default: m.SignUpPage })))
const Onboarding = lazy(() => import('../pages/auth/Onboarding'))
const Dashboard = lazy(() => import('../pages/dashboard/Dashboard'))
const Profile = lazy(() => import('../pages/profile/Profile'))
const EditProfile = lazy(() => import('../pages/profile/EditProfile'))
const Explore = lazy(() => import('../pages/profile/Explore'))
const HelpFeed = lazy(() => import('../pages/requests/HelpFeed'))
const HelpForm = lazy(() => import('../pages/requests/HelpForm'))
const HelpDetails = lazy(() => import('../pages/requests/HelpDetails'))
const CollabRequests = lazy(() => import('../pages/requests/CollabRequests'))
const MyCollaborations = lazy(() => import('../pages/collaboration/MyCollaborations'))
const Workspace = lazy(() => import('../pages/collaboration/Workspace'))
const Discussions = lazy(() => import('../pages/community/Discussions'))
const CreateDiscussion = lazy(() => import('../pages/community/CreateDiscussion'))
const DiscussionDetail = lazy(() => import('../pages/community/DiscussionDetail'))
const Teams = lazy(() => import('../pages/teams/Teams'))
const CreateTeam = lazy(() => import('../pages/teams/CreateTeam'))
const Mentorship = lazy(() => import('../pages/mentorship/Mentorship'))
const Notifications = lazy(() => import('../pages/notifications/Notifications'))
const Settings = lazy(() => import('../pages/settings/Settings'))
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'))

function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center text-center">
      <p className="font-mono text-sm text-ink-3">404</p>
      <h1 className="mt-2 text-[28px] text-ink">This page does not exist</h1>
      <p className="mt-2 text-ink-2">The link may be old, or the page was removed.</p>
      <Button to="/" className="mt-6">
        Back to CampusConnect
      </Button>
    </div>
  )
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route element={<PublicOnlyRoute />}>
          {/* Clerk's screens continue under these paths (verification codes, password reset, ...) */}
          <Route path="/login/*" element={<SignInPage />} />
          <Route path="/register/*" element={<SignUpPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route element={<AppLayout />}>
            <Route element={<StudentRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/profile/edit" element={<EditProfile />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/help-requests/new" element={<HelpForm />} />
              <Route path="/help-requests/:id/edit" element={<HelpForm />} />
              <Route path="/requests" element={<CollabRequests />} />
              <Route path="/collaborations" element={<MyCollaborations />} />
              <Route path="/collaborations/:id" element={<Workspace />} />
              <Route path="/community/new" element={<CreateDiscussion />} />
              <Route path="/teams/new" element={<CreateTeam />} />
            </Route>
            <Route path="/profile/:id" element={<Profile />} />
            <Route path="/help-requests" element={<HelpFeed />} />
            <Route path="/help-requests/:id" element={<HelpDetails />} />
            <Route path="/community" element={<Discussions />} />
            <Route path="/community/:id" element={<DiscussionDetail />} />
            <Route path="/teams" element={<Teams />} />
            <Route path="/mentorship" element={<Mentorship />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/settings" element={<Settings />} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminDashboard />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}

export { Link }
