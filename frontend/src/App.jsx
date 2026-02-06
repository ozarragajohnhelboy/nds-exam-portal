import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';

// Components
import Navbar from './components/common/Navbar';
import ProtectedRoute from './components/common/ProtectedRoute';

// Pages
import Login from './pages/common/Login';
import UserManagement from './pages/admin/UserManagement';
import SystemHealth from './pages/admin/SystemHealth';
import Settings from './pages/admin/Settings';
import InterviewerDashboard from './pages/interviewer/InterviewerDashboard';
import EvaluationsPage from './pages/interviewer/EvaluationPage';
import Dashboard from './pages/candidate/Dashboard';
import ExamSession from './pages/candidate/ExamSession';
import SubmissionSuccess from './pages/candidate/SubmissionSuccess';
import Unauthorized from './pages/common/Unauthorized';
import ResetPassword from './pages/common/ResetPassword';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Helper function to decode token and set user
  const loginUser = (token) => {
    try {
      const base64Url = token.split('.')[1];
      const decoded = JSON.parse(window.atob(base64Url));
      // Ensure role is uppercase to match our logic
      setUser({ ...decoded, role: decoded.role?.toUpperCase() });
    } catch (err) {
      console.error("Invalid token format");
      localStorage.removeItem('accessToken');
      setUser(null);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      loginUser(token);
    }
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      {/* Navbar receives user state and a logout handler */}
      <Navbar user={user} setUser={setUser} />

      <main className={`${user ? 'container mx-auto py-6 px-4' : ''}`}>
        <Routes>
          {/* Public Route - pass setUser so Login.jsx can update App state */}
          <Route
            path="/login"
            element={!user ? <Login setUser={setUser} /> : <Navigate to="/" replace />}
          />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Root Redirect based on Role */}
          <Route path="/" element={
            <ProtectedRoute user={user}>
              {user?.role === 'ADMIN' && <Navigate to="/admin/users" replace />}
              {user?.role === 'INTERVIEWER' && <Navigate to="/interviewer/submissions" replace />}
              {user?.role === 'CANDIDATE' && <Navigate to="/candidate/dashboard" replace />}
            </ProtectedRoute>
          } />

          {/* Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} user={user} />}>
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/health-check" element={<SystemHealth />} />
            <Route path="/admin/settings" element={<Settings />} />
          </Route>

          {/* Interviewer Routes */}
          <Route element={<ProtectedRoute allowedRoles={['INTERVIEWER']} user={user} />}>
            <Route path="/interviewer/submissions" element={<InterviewerDashboard />} />
            <Route path="/interviewer/evaluations" element={<EvaluationsPage />} />
          </Route>

          {/* Candidate Routes */}
          <Route element={<ProtectedRoute allowedRoles={['CANDIDATE']} user={user} />}>
            <Route path="/candidate/dashboard" element={<Dashboard />} />
            <Route path="/exam/:examId" element={<ExamSession />} />
            <Route path="/exam/:examId/q/:questionId" element={<ExamSession />} />
            <Route path="/candidate/success" element={<SubmissionSuccess />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;