import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import usePageMeta from './hooks/usePageMeta'
import { metaFor } from './data/pageMeta'
import HomePage from './components/HomePage'
import NotFoundPage from './components/NotFoundPage'
import AdminLogin from './components/AdminLogin'
import AdminDashboard from './components/AdminDashboard'
import MemberPortal from './components/MemberPortal'
import SuperAdminLogin from './components/SuperAdminLogin'
import SuperAdminDashboard from './components/SuperAdminDashboard'
import DigitalLiteracyPage from './components/DigitalLiteracyPage'
import AiForHealthcarePage from './components/AiForHealthcarePage'
import PrivacyPage from './components/PrivacyPage'
import WorkshopsPage from './components/WorkshopsPage'
import UnsubscribePage from './components/UnsubscribePage'
import AiForSmallBusinessPage from './components/AiForSmallBusinessPage'
import AiForNonprofitsPage from './components/AiForNonprofitsPage'
import LearnPage from './components/LearnPage'
import ShowcasePage from './components/ShowcasePage'
import SupportPage from './components/SupportPage'
import HashScroll from './components/HashScroll'
import DirectoryLoading from './components/DirectoryLoading'
import './App.css'
import './theme.css'
import './home.css'

function AdminRoute() {
  usePageMeta(metaFor('/admin'))
  const stored = sessionStorage.getItem('admin_token')
  const [token, setToken] = useState(stored || '')

  if (!token) return <AdminLogin onLogin={setToken} />
  return <AdminDashboard token={token} />
}

const NonprofitsPage = lazy(() => import('./components/NonprofitsPage'))
const NonprofitProfilePage = lazy(() => import('./components/NonprofitProfilePage'))

function SuperAdminRoute() {
  usePageMeta(metaFor('/superadmin'))
  const stored = sessionStorage.getItem('superadmin_token')
  const [token, setToken] = useState(stored || '')

  if (!token) return <SuperAdminLogin onLogin={setToken} />
  return <SuperAdminDashboard token={token} />
}

export default function App() {
  return (
    <BrowserRouter>
      <HashScroll />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/digital-literacy" element={<DigitalLiteracyPage />} />
        <Route path="/ai-for-healthcare" element={<AiForHealthcarePage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/workshops" element={<WorkshopsPage />} />
        <Route path="/unsubscribe" element={<UnsubscribePage />} />
        <Route path="/ai-for-small-business" element={<AiForSmallBusinessPage />} />
        <Route path="/ai-for-nonprofits" element={<AiForNonprofitsPage />} />
        <Route path="/nonprofits" element={<Suspense fallback={<DirectoryLoading />}><NonprofitsPage /></Suspense>} />
        <Route path="/nonprofits/:slug" element={<Suspense fallback={<DirectoryLoading />}><NonprofitProfilePage /></Suspense>} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/showcase" element={<ShowcasePage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/admin" element={<AdminRoute />} />
        <Route path="/superadmin" element={<SuperAdminRoute />} />
        <Route path="/member" element={<MemberPortal />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
