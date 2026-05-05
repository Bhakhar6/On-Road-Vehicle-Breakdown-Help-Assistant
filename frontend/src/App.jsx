import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import AuthPage from './pages/AuthPage';
import DriverDashboard from './pages/DriverDashboard';
import MechanicDashboard from './pages/MechanicDashboard';
import DriverHistory from './pages/DriverHistory';
import MechanicHistory from './pages/MechanicHistory';
import ProfilePage from './pages/ProfilePage';

const App = () => (
  <Router>
    <AuthProvider>
      <ToastProvider>
        <Navbar />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />

          {/* Driver routes */}
          <Route path="/driver" element={
            <ProtectedRoute role="driver"><DriverDashboard /></ProtectedRoute>
          } />
          <Route path="/driver/history" element={
            <ProtectedRoute role="driver"><DriverHistory /></ProtectedRoute>
          } />
          <Route path="/driver/profile" element={
            <ProtectedRoute role="driver"><ProfilePage /></ProtectedRoute>
          } />

          {/* Mechanic routes */}
          <Route path="/mechanic" element={
            <ProtectedRoute role="mechanic"><MechanicDashboard /></ProtectedRoute>
          } />
          <Route path="/mechanic/history" element={
            <ProtectedRoute role="mechanic"><MechanicHistory /></ProtectedRoute>
          } />
          <Route path="/mechanic/profile" element={
            <ProtectedRoute role="mechanic"><ProfilePage /></ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </AuthProvider>
  </Router>
);

export default App;
