import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import StudentLayout from "./components/student/StudentLayout";
import Dashboard from "./pages/student/dashboard/Dashboard";
import VehicleRegistration from "./pages/student/vehicle-registration/VehicleRegistration";
import CampusParking from "./pages/student/campus-parking/CampusParking";
import ApplicationStatus from "./pages/student/application-status/ApplicationStatus";
import Home from "./pages/Home";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/admin/ProtectedRoute";
import AdminLogin from "./pages/admin/login/AdminLogin";
import AdminDashboard from "./pages/admin/dashboard/AdminDashboard";
import AdminApplicants from "./pages/admin/applicants/AdminApplicants";
import AdminApplicantDetails from "./pages/admin/applicants/AdminApplicantDetails";
import AdminRecords from "./pages/admin/records/AdminRecords";
import AdminRecordDetails from "./pages/admin/records/AdminRecordDetails";
import AdminCampusParking from "./pages/admin/campusparking/AdminCampusParking";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register key="student" role="student" />} />
          <Route path="/register/faculty" element={<Register key="faculty" role="faculty" />} />
          <Route path="/status" element={<Home />} />
          <Route element={<StudentLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/vehicle-registration" element={<VehicleRegistration />} />
            <Route path="/campus-parking" element={<CampusParking />} />
            <Route path="/application-status" element={<ApplicationStatus />} />
          </Route>
          <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/applicants" element={<AdminApplicants />} />
            <Route path="/admin/applicants/:id" element={<AdminApplicantDetails />} />
            <Route path="/admin/records" element={<AdminRecords />} />
            <Route path="/admin/records/:id" element={<AdminRecordDetails />} />
            <Route path="/admin/parking" element={<AdminCampusParking />} />
          </Route>
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
