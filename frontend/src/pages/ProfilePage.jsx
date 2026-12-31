import { useSelector } from 'react-redux';
import { Building2, Mail, Shield, UserCheck, Briefcase, Hash, Calendar } from 'lucide-react';
import { selectCurrentUser } from '../features/auth/authSlice';
import { getInitials, ROLE_LABELS } from '../utils/formatters';
import { formatDate } from '../utils/dateUtils';

export default function ProfilePage() {
  const user = useSelector(selectCurrentUser);

  if (!user) return null;

  const details = [
    { label: 'Employee Code', value: user.employee_code, icon: Hash },
    { label: 'Work Email', value: user.email, icon: Mail },
    { label: 'Role', value: ROLE_LABELS[user.role] || user.role, icon: Shield },
    { label: 'Department', value: user.department, icon: Building2 },
    { label: 'Designation', value: user.designation, icon: Briefcase },
    { label: 'Reporting Manager', value: user.manager_name || 'Not assigned', icon: UserCheck },
    { label: 'Joined On', value: formatDate(user.created_at), icon: Calendar },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#4F46E5] text-xl font-bold text-white">
            {getInitials(user.full_name)}
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">{user.full_name}</h2>
            <p className="text-sm text-[#64748B]">
              {user.designation} · {user.department}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-[#4F46E5] ring-1 ring-inset ring-indigo-600/20">
                {ROLE_LABELS[user.role] || user.role}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                  user.is_active
                    ? 'bg-emerald-50 text-[#16A34A] ring-emerald-600/20'
                    : 'bg-red-50 text-[#DC2626] ring-red-600/20'
                }`}
              >
                {user.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-base font-semibold text-[#0F172A]">Account Information</h3>
        <p className="mt-1 text-sm text-[#64748B]">
          Contact your HR administrator if any organizational details need updating.
        </p>

        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {details.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#4F46E5] ring-1 ring-slate-200">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-[#64748B]">{label}</dt>
                <dd className="mt-0.5 truncate text-sm font-semibold text-[#0F172A]">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
