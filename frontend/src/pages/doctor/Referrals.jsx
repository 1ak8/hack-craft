import DoctorNavbar from '../../components/DoctorNavbar';
import ReferralTrackingPanel from '../../components/ReferralTrackingPanel';

export default function DoctorReferrals() {
  return (
    <div className="min-h-screen bg-slate-50 selection:bg-teal-100 selection:text-teal-900">
      <DoctorNavbar />
      <main className="w-full px-4 sm:px-5 lg:px-6 pt-24 sm:pt-28 pb-16">
        <ReferralTrackingPanel userRole="doctor" />
      </main>
    </div>
  );
}
