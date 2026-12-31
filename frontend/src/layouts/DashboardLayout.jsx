import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  SlidersHorizontal,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { logoutUser, selectCurrentUser } from '../features/auth/authSlice';
import { getInitials, ROLE_LABELS } from '../utils/formatters';

function getNavItems(role) {
  if (role === 'HR') {
    return [
      { to: '/hr/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/hr/employees', label: 'Employees', icon: Users },
      { to: '/hr/leave-types', label: 'Leave Types', icon: Layers },
      { to: '/hr/allocations', label: 'Leave Allocations', icon: SlidersHorizontal },
      { to: '/hr/leaves', label: 'All Leave Requests', icon: ClipboardList },
      { to: '/profile', label: 'Profile', icon: User },
    ];
  }
  if (role === 'MANAGER') {
    return [
      { to: '/manager/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/manager/approvals', label: 'Pending Approvals', icon: CalendarCheck },
      { to: '/manager/team', label: 'Team Employees', icon: Users },
      { to: '/manager/history', label: 'Team Leave History', icon: CalendarDays },
      { to: '/employee/apply', label: 'Apply Leave', icon: CalendarPlus },
      { to: '/employee/requests', label: 'My Requests', icon: ClipboardList },
      { to: '/profile', label: 'Profile', icon: User },
    ];
  }
  return [
    { to: '/employee/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/employee/apply', label: 'Apply Leave', icon: CalendarPlus },
    { to: '/employee/requests', label: 'My Leave Requests', icon: ClipboardList },
    { to: '/employee/balances', label: 'Leave Balances', icon: Wallet },
    { to: '/profile', label: 'Profile', icon: User },
  ];
}

export default function DashboardLayout({ title }) {
  const user = useSelector(selectCurrentUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = getNavItems(user?.role);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    toast.success('Signed out successfully.');
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#0F172A] text-slate-200">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] font-bold text-white text-sm">
            LF
          </div>
          {(!collapsed || isMobile) && (
            <div className="leading-tight">
              <p className="text-base font-bold tracking-tight text-white">LeaveFlow</p>
              <p className="text-[11px] text-slate-400">HR Management</p>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Sidebar navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
            title={collapsed && !isMobile ? label : undefined}
          >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* User Footer */}
      <div className="border-t border-slate-800 p-3">
        {(!collapsed || isMobile) && user && (
          <div className="mb-2 flex items-center gap-2.5 rounded-lg bg-slate-800/60 px-2.5 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-300">
              {getInitials(user.full_name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.full_name}</p>
              <p className="truncate text-[11px] text-slate-400">
                {ROLE_LABELS[user.role] || user.role}
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-lg font-semibold text-[#0F172A]">
              {title || 'LeaveFlow'}
            </h1>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50 transition-colors"
            >
              <div className="hidden sm:block text-right leading-tight">
                <p className="text-sm font-medium text-[#0F172A]">{user.full_name}</p>
                <p className="text-xs text-[#64748B]">{user.department}</p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-[#4F46E5] ring-1 ring-inset ring-indigo-200">
                {getInitials(user.full_name)}
              </div>
            </button>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
