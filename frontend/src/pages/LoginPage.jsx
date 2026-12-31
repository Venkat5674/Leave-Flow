import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CalendarCheck2, Lock, Mail, ShieldCheck } from 'lucide-react';
import {
  clearAuthError,
  loginUser,
  selectAuthError,
  selectAuthLoading,
  selectCurrentUser,
  selectIsAuthenticated,
} from '../features/auth/authSlice';
import { getDefaultRouteForRole } from '../utils/formatters';

const SHOW_DEMO_ACCOUNTS = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false';

const DEMO_ACCOUNTS = [
  { role: 'HR Admin', email: 'hr@leaveflow.com', note: 'Employees, Leave Types, Allocations' },
  { role: 'Manager', email: 'manager@leaveflow.com', note: 'Engineering Team Approvals' },
  { role: 'Employee', email: 'employee@leaveflow.com', note: 'Apply & Track Personal Leave' },
];

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const user = useSelector(selectCurrentUser);
  const loading = useSelector(selectAuthLoading);
  const authError = useSelector(selectAuthError);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDefaultRouteForRole(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => () => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLocalError('Please enter both email and password.');
      return;
    }
    setLocalError('');
    const result = await dispatch(loginUser({ email: email.trim(), password }));
    if (loginUser.fulfilled.match(result)) {
      toast.success(`Welcome back, ${result.payload.full_name}!`);
      navigate(getDefaultRouteForRole(result.payload.role), { replace: true });
    } else {
      toast.error(result.payload || 'Unable to sign in.');
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('LeaveFlow@123');
    setLocalError('');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Left Enterprise Brand Panel */}
      <div className="hidden lg:flex lg:w-[46%] flex-col justify-between bg-[#0F172A] p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#4F46E5] font-bold text-white">
            LF
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight">LeaveFlow</p>
            <p className="text-xs text-slate-400">Workforce &amp; Leave Management</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Structured leave operations for modern HR teams.
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Automate working-day calculations, prevent overlapping absences, enforce reporting-line
            approvals, and maintain consistent leave balances across your entire organisation.
          </p>
          <div className="space-y-3 pt-2">
            {[
              { icon: CalendarCheck2, text: 'Automatic weekday duration & overlap detection' },
              { icon: ShieldCheck, text: 'Role-based access for Employees, Managers & HR' },
              { icon: Lock, text: 'Transactional balance deductions with MongoDB' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-slate-200">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-indigo-400">
                  <Icon className="h-4 w-4" />
                </div>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          LeaveFlow · Enterprise HR SaaS Architecture
        </p>
      </div>

      {/* Right Sign-in Form */}
      <div className="flex flex-1 flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4F46E5] font-bold text-white text-sm">
              LF
            </div>
            <span className="text-lg font-bold text-[#0F172A]">LeaveFlow</span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Sign in</h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Enter your work credentials to access your dashboard.
            </p>

            {(localError || authError) && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
              >
                {localError || authError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-[#0F172A]">
                  Work Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-[#0F172A]">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#4F46E5] py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] focus:ring-2 focus:ring-indigo-300 focus:ring-offset-1 transition-colors disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign in to LeaveFlow'}
              </button>
            </form>
          </div>

          {/* Development / Recruiter Demo Accounts */}
          {SHOW_DEMO_ACCOUNTS && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Demo Accounts (Development Only)
              </p>
              <div className="mt-3 space-y-2">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => fillDemo(acct.email)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-[#4F46E5] hover:bg-indigo-50/40 transition-colors"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#0F172A]">{acct.role}</p>
                      <p className="text-[11px] text-[#64748B]">{acct.email}</p>
                    </div>
                    <span className="text-[11px] font-medium text-[#4F46E5]">Autofill</span>
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-[11px] text-[#64748B]">
                Shared demo password: <code className="font-mono text-[#0F172A]">LeaveFlow@123</code>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
