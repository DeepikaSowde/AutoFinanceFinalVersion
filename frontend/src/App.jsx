import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

// Each part loads only when opened: the public demo page (from the ads) must
// not wait for the whole lender app, and the lender app doesn't carry the demo
// page or the sales dashboard.
const LenderApp = lazy(() => import('./LenderApp'))
const DemoLanding = lazy(() => import('./pages/demo/DemoLanding'))
const DemoVerify = lazy(() => import('./pages/demo/DemoVerify'))
const SalesLogin = lazy(() => import('./pages/sales/SalesLogin'))
const SalesApp = lazy(() => import('./pages/sales/SalesApp'))

// demo.yazhsey.in (the ads' landing site) shows only the demo page and the
// sales dashboard; every other path there goes to the demo form.
const isDemoSite = typeof window !== 'undefined' && /^demo\./i.test(window.location.hostname)

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          {/* Public demo page + YazhSey sales team: outside the lender app and its language. */}
          <Route path="/demo" element={<DemoLanding />} />
          <Route path="/demo/verify" element={<DemoVerify />} />
          <Route path="/sales/login" element={<SalesLogin />} />
          <Route path="/sales/*" element={<SalesApp />} />
          <Route path="*" element={isDemoSite ? <Navigate to="/demo" replace /> : <LenderApp />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
