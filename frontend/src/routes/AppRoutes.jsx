import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import { useAuth } from '../context/AuthContext';

// Every panel is loaded on demand. This keeps the first paint (login screen)
// tiny instead of forcing the browser to parse the whole app bundle upfront.
const PatientDashboard = lazy(() => import('../pages/patient/Dashboard'));
const DoctorList = lazy(() => import('../pages/patient/DoctorList'));
const MedicineHistory = lazy(() => import('../pages/patient/MedicineHistory'));
const AmbulanceAvailability = lazy(() => import('../pages/patient/AmbulanceAvailability'));
const ImmunizationMaternal = lazy(() => import('../pages/patient/ImmunizationMaternal'));
const PatientReferrals = lazy(() => import('../pages/patient/Referrals'));
const PatientLabReports = lazy(() => import('../pages/patient/LabReports'));
const TreatmentAdvisor = lazy(() => import('../pages/patient/TreatmentAdvisor'));
const HealthWorkerDashboard = lazy(() => import('../pages/health-worker/Dashboard'));
const DoctorDashboard = lazy(() => import('../pages/doctor/Dashboard'));
const PatientQueue = lazy(() => import('../pages/doctor/PatientQueue'));
const Prescriptions = lazy(() => import('../pages/doctor/Prescriptions'));
const LabOrders = lazy(() => import('../pages/doctor/LabOrders'));
const ConsultationHistory = lazy(() => import('../pages/doctor/ConsultationHistory'));
const DoctorReferrals = lazy(() => import('../pages/doctor/Referrals'));
const AdminDashboard = lazy(() => import('../pages/government/Dashboard'));

const roleHome = { patient: '/patient', health_worker: '/health-worker', doctor: '/doctor', admin: '/admin' };

const PanelLoader = () => (
  <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
    <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">
      <span className="material-symbols-outlined text-teal-700 text-[24px] animate-spin">progress_activity</span>
    </div>
    <p className="text-xs font-black uppercase tracking-wider text-slate-500">Loading secure console…</p>
  </div>
);

const AppRoutes = () => {
  const { user } = useAuth();
  return (
    <Suspense fallback={<PanelLoader />}>
      <Routes>
        <Route path="/" element={<Navigate to={user ? (roleHome[user.role] || '/login') : '/login'} replace />} />
        <Route path="/login" element={user ? <Navigate to={roleHome[user.role] || '/'} replace /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to={roleHome[user.role] || '/'} replace /> : <Register />} />

        {/* Patient Routes */}
        <Route path="/patient" element={<ProtectedRoute roles={['patient']}><PatientDashboard /></ProtectedRoute>} />
        <Route path="/patient/doctors" element={<ProtectedRoute roles={['patient']}><DoctorList /></ProtectedRoute>} />
        <Route path="/patient/medicines" element={<ProtectedRoute roles={['patient']}><MedicineHistory /></ProtectedRoute>} />
        <Route path="/patient/ambulance" element={<ProtectedRoute roles={['patient']}><AmbulanceAvailability /></ProtectedRoute>} />
        <Route path="/patient/immunization" element={<ProtectedRoute roles={['patient']}><ImmunizationMaternal /></ProtectedRoute>} />
        <Route path="/patient/referrals" element={<ProtectedRoute roles={['patient']}><PatientReferrals /></ProtectedRoute>} />
        <Route path="/patient/lab-reports" element={<ProtectedRoute roles={['patient']}><PatientLabReports /></ProtectedRoute>} />
        <Route path="/patient/treatment" element={<ProtectedRoute roles={['patient']}><TreatmentAdvisor /></ProtectedRoute>} />

        {/* Health Worker Routes */}
        <Route path="/health-worker/*" element={<ProtectedRoute roles={['health_worker']}><HealthWorkerDashboard /></ProtectedRoute>} />

        {/* Doctor Routes */}
        <Route path="/doctor" element={<ProtectedRoute roles={['doctor']}><DoctorDashboard /></ProtectedRoute>} />
        <Route path="/doctor/queue" element={<ProtectedRoute roles={['doctor']}><PatientQueue /></ProtectedRoute>} />
        <Route path="/doctor/prescriptions" element={<ProtectedRoute roles={['doctor']}><Prescriptions /></ProtectedRoute>} />
        <Route path="/doctor/labs" element={<ProtectedRoute roles={['doctor']}><LabOrders /></ProtectedRoute>} />
        <Route path="/doctor/history" element={<ProtectedRoute roles={['doctor']}><ConsultationHistory /></ProtectedRoute>} />
        <Route path="/doctor/referrals" element={<ProtectedRoute roles={['doctor']}><DoctorReferrals /></ProtectedRoute>} />

        {/* Admin Routes */}
        <Route path="/admin/*" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to={user ? (roleHome[user.role] || '/login') : '/login'} replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
