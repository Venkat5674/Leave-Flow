import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import {
  fetchCurrentUser,
  forceLogout,
  selectCurrentUser,
  selectIsAuthenticated,
} from './features/auth/authSlice';
import { registerUnauthorizedHandler } from './services/apiClient';
import { getDefaultRouteForRole } from './utils/formatters';

import ProtectedRoute from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/LoginPage';
import UnauthorizedPage from './pages/UnauthorizedPage';
import NotFoundPage from './pages/NotFoundPage';
import ProfilePage from './pages/ProfilePage';

import EmployeeDashboardPage from './pages/EmployeeDashboardPage';
import ApplyLeavePage from './pages/ApplyLeavePage';
import MyLeavesPage from './pages/MyLeavesPage';
import LeaveBalancesPage from './pages/LeaveBalancesPage';

import ManagerDashboardPage from './pages/ManagerDashboardPage';
import ManagerApprovalsPage from './pages/ManagerApprovalsPage';
import TeamEmployeesPage from './pages/TeamEmployeesPage';
import TeamLeaveHistoryPage from './pages/TeamLeaveHistoryPage';

import HRDashboardPage from './pages/HRDashboardPage';
import HREmployeesPage from './pages/HREmployeesPage';
import HRLeaveTypesPage from './pages/HRLeaveTypesPage';
import HRAllocationsPage from './pages/HRAllocationsPage';
import HRAllLeavesPage from './pages/HRAllLeavesPage';

function RootRedirect() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const user = useSelector(selectCurrentUser);
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
}

export default function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      dispatch(forceLogout());
    });
    dispatch(fetchCurrentUser());
  }, [dispatch]);

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            borderRadius: '10px',
            background: '#0F172A',
            color: '#F8FAFC',
            fontSize: '13px',
          },
          success: {
            iconTheme: { primary: '#16A34A', secondary: '#FFFFFF' },
          },
          error: {
            iconTheme: { primary: '#DC2626', secondary: '#FFFFFF' },
          },
        }}
      />

      <Routes>
        {/* Public */}
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Authenticated Profile (all roles) */}
        <Route element={<ProtectedRoute allowedRoles={['EMPLOYEE', 'MANAGER', 'HR']} />}>
          <Route element={<DashboardLayout title="My Profile" />}>
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Employee Routes (also accessible to Managers for personal leave) */}
        <Route element={<ProtectedRoute allowedRoles={['EMPLOYEE', 'MANAGER']} />}>
          <Route element={<DashboardLayout title="Employee Portal" />}>
            <Route path="/employee/dashboard" element={<EmployeeDashboardPage />} />
            <Route path="/employee/apply" element={<ApplyLeavePage />} />
            <Route path="/employee/requests" element={<MyLeavesPage />} />
            <Route path="/employee/balances" element={<LeaveBalancesPage />} />
          </Route>
        </Route>

        {/* Manager Routes */}
        <Route element={<ProtectedRoute allowedRoles={['MANAGER', 'HR']} />}>
          <Route element={<DashboardLayout title="Manager Workspace" />}>
            <Route path="/manager/dashboard" element={<ManagerDashboardPage />} />
            <Route path="/manager/approvals" element={<ManagerApprovalsPage />} />
            <Route path="/manager/team" element={<TeamEmployeesPage />} />
            <Route path="/manager/history" element={<TeamLeaveHistoryPage />} />
          </Route>
        </Route>

        {/* HR Routes */}
        <Route element={<ProtectedRoute allowedRoles={['HR']} />}>
          <Route element={<DashboardLayout title="HR Administration" />}>
            <Route path="/hr/dashboard" element={<HRDashboardPage />} />
            <Route path="/hr/employees" element={<HREmployeesPage />} />
            <Route path="/hr/leave-types" element={<HRLeaveTypesPage />} />
            <Route path="/hr/allocations" element={<HRAllocationsPage />} />
            <Route path="/hr/leaves" element={<HRAllLeavesPage />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
