import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import { useAuth } from '../context/AuthContext';

// Every panel is loaded on demand. This keeps the first paint (login screen)
// tiny instead of forcing the browser to parse the whole app bundle upfront.
const Home = lazy(() => import('../pages/navigator/Home'));
const Assistant = lazy(() => import('../pages/navigator/Assistant'));
const CostEstimator = lazy(() => import('../pages/navigator/CostEstimator'));
const FindCare = lazy(() => import('../pages/navigator/FindCare'));
const Compare = lazy(() => import('../pages/navigator/Compare'));
const Plans = lazy(() => import('../pages/navigator/Plans'));
const ReportAnalyzer = lazy(() => import('../pages/navigator/ReportAnalyzer'));
const Emergency = lazy(() => import('../pages/navigator/Emergency'));
const ClaimCheck = lazy(() => import('../pages/navigator/ClaimCheck'));
const HealthProfile = lazy(() => import('../pages/navigator/HealthProfile'));

const DoctorDashboard = lazy(() => import('../pages/doctor/Dashboard'));
const CostIntelligence = lazy(() => import('../pages/admin/CostIntelligence'));
const HealthWorkerDashboard = lazy(() => import('../pages/health-worker/Dashboard'));

const roleHome = { patient: '/patient', health_worker: '/health-worker', doctor: '/doctor', admin: '/admin' };

const PanelLoader = () => (
  <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
    <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">
      <span className="material-symbols-outlined text-teal-700 text-[24px] animate-spin">progress_activity</span>
    </div>
    <p className="text-xs font-black uppercase tracking-wider text-slate-500">Loading secure console…</p>
  </div>
);

const P = ({ children }) => <ProtectedRoute roles={['patient']}>{children}</ProtectedRoute>;

const AppRoutes = () => {
  const { user } = useAuth();
  return (
    <Suspense fallback={<PanelLoader />}>
      <Routes>
        <Route path="/" element={<Navigate to={user ? (roleHome[user.role] || '/login') : '/login'} replace />} />
        <Route path="/login" element={user ? <Navigate to={roleHome[user.role] || '/'} replace /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to={roleHome[user.role] || '/'} replace /> : <Register />} />

        {/* Patient — Smart Healthcare Navigator & Cost Optimizer */}
        <Route path="/patient" element={<P><Home /></P>} />
        <Route path="/patient/assistant" element={<P><Assistant /></P>} />
        <Route path="/patient/estimator" element={<P><CostEstimator /></P>} />
        <Route path="/patient/find-care" element={<P><FindCare /></P>} />
        <Route path="/patient/compare" element={<P><Compare /></P>} />
        <Route path="/patient/plans" element={<P><Plans /></P>} />
        <Route path="/patient/reports" element={<P><ReportAnalyzer /></P>} />
        <Route path="/patient/emergency" element={<P><Emergency /></P>} />
        <Route path="/patient/claim-check" element={<P><ClaimCheck /></P>} />
        <Route path="/patient/profile" element={<P><HealthProfile /></P>} />

        {/* Doctor — trimmed navigator panel (appointments + public profile only) */}
        <Route path="/doctor" element={<ProtectedRoute roles={['doctor']}><DoctorDashboard /></ProtectedRoute>} />
        <Route path="/doctor/*" element={<Navigate to="/doctor" replace />} />

        {/* Admin — Cost Intelligence console */}
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><CostIntelligence /></ProtectedRoute>} />
        <Route path="/admin/*" element={<Navigate to="/admin" replace />} />

        {/* Legacy health-worker panel (kept for backend role compatibility) */}
        <Route path="/health-worker/*" element={<ProtectedRoute roles={['health_worker']}><HealthWorkerDashboard /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to={user ? (roleHome[user.role] || '/login') : '/login'} replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
