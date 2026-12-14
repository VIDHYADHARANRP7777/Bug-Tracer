import { Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CustomerDashboardPage from './pages/CustomerDashboardPage.jsx';
import BugListPage from './pages/BugListPage.jsx';
import BugDetailPage from './pages/BugDetailPage.jsx';
import CreateBugPage from './pages/CreateBugPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function HomeRouter() {
  const { user } = useAuth();
  if (user?.role === 'reporter') {
    return <CustomerDashboardPage />;
  }
  return <DashboardPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<HomeRouter />} />
        <Route path="/bugs/new" element={<CreateBugPage />} />
        <Route path="/bugs/:id" element={<BugDetailPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['developer', 'admin']} />}>
        <Route path="/bugs" element={<BugListPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
