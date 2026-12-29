import { BrowserRouter, Route, Routes } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, RequireRole, useAuth } from './auth/AuthContext';
import { PageSkeleton } from './components/ui';
import { ToastProvider } from './components/Toast';
import { PortalLayout } from './layouts/PortalLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { ActivityLog, PortalSettings } from './pages/admin/System';
import { AdminAppointments } from './pages/admin/Appointments';
import { AdminDepartments } from './pages/admin/Departments';
import { AdminDoctorHours, AdminDoctors } from './pages/admin/Doctors';
import { AdminPatient, AdminPatients } from './pages/admin/Patients';
import { Overview } from './pages/admin/Overview';
import { Availability } from './pages/doctor/Availability';
import { Schedule, Upcoming } from './pages/doctor/Schedule';
import { DoctorVisit } from './pages/doctor/Visit';
import { Notifications } from './pages/Notifications';
import { PatientAppointments } from './pages/patient/Appointments';
import { PatientHome } from './pages/patient/Home';
import { ProfilePage } from './pages/patient/ProfilePage';
import { Records } from './pages/patient/Records';
import { Forgot, Login, Register, Reset } from './pages/public/Auth';
import { Book } from './pages/public/Book';
import { DoctorProfile } from './pages/public/DoctorProfile';
import { Doctors } from './pages/public/Doctors';
import { Landing } from './pages/public/Landing';
import { NotFound, Privacy } from './pages/public/Simple';

/** Signed-in patients book inside their portal; visitors book on the public site. */
const BookLayout = () => { const { user, ready } = useAuth(); return !ready ? <div className="mx-auto max-w-5xl p-6"><PageSkeleton /></div> : user?.role === 'patient' ? <PortalLayout /> : <PublicLayout />; };

export const App = () => (
  <BrowserRouter><MotionConfig reducedMotion="user"><ToastProvider><AuthProvider>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} /><Route path="doctors" element={<Doctors />} /><Route path="doctors/:id" element={<DoctorProfile />} /><Route path="register" element={<Register />} />
      </Route>
      {/* Staff must be able to sign in while patient services are paused. */}
      <Route element={<PublicLayout staffOk />}>
        <Route path="login" element={<Login />} /><Route path="forgot-password" element={<Forgot />} /><Route path="reset-password" element={<Reset />} /><Route path="privacy" element={<Privacy />} /><Route path="*" element={<NotFound />} />
      </Route>
      <Route element={<BookLayout />}><Route path="book" element={<Book />} /></Route>
      <Route path="portal" element={<RequireRole role="patient"><PortalLayout /></RequireRole>}>
        <Route index element={<PatientHome />} /><Route path="appointments" element={<PatientAppointments />} /><Route path="records" element={<Records />} /><Route path="profile" element={<ProfilePage />} /><Route path="notifications" element={<Notifications />} />
      </Route>
      <Route path="doctor" element={<RequireRole role="doctor"><PortalLayout /></RequireRole>}>
        <Route index element={<Schedule />} /><Route path="upcoming" element={<Upcoming />} /><Route path="visits/:id" element={<DoctorVisit />} /><Route path="availability" element={<Availability />} /><Route path="notifications" element={<Notifications />} />
      </Route>
      <Route path="admin" element={<RequireRole role="admin"><PortalLayout /></RequireRole>}>
        <Route index element={<Overview />} /><Route path="appointments" element={<AdminAppointments />} /><Route path="patients" element={<AdminPatients />} /><Route path="patients/:id" element={<AdminPatient />} /><Route path="doctors" element={<AdminDoctors />} /><Route path="doctors/:id" element={<AdminDoctorHours />} /><Route path="departments" element={<AdminDepartments />} /><Route path="activity" element={<ActivityLog />} /><Route path="settings" element={<PortalSettings />} /><Route path="notifications" element={<Notifications />} />
      </Route>
    </Routes>
  </AuthProvider></ToastProvider></MotionConfig></BrowserRouter>
);
