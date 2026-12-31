import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Search, Users } from 'lucide-react';
import {
  fetchEmployees,
  selectEmployeesError,
  selectEmployeesList,
  selectEmployeesLoading,
} from '../features/employees/employeeSlice';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { getInitials, ROLE_LABELS } from '../utils/formatters';

export default function TeamEmployeesPage() {
  const dispatch = useDispatch();
  const list = useSelector(selectEmployeesList);
  const loading = useSelector(selectEmployeesLoading);
  const error = useSelector(selectEmployeesError);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(fetchEmployees({ search: search.trim() || undefined, page: 1, limit: 50 }));
    }, 250);
    return () => clearTimeout(timer);
  }, [dispatch, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Team Employees</h2>
          <p className="text-sm text-[#64748B]">Employees assigned directly to you.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team members..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#4F46E5]"
          />
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => dispatch(fetchEmployees({ limit: 50 }))} />

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <TableSkeleton rows={4} />
        ) : !list.items.length ? (
          <EmptyState
            icon={Users}
            title="No direct reports found"
            description="Employees assigned to you by HR will appear in this directory."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Designation</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.items.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-[#4F46E5]">
                          {getInitials(emp.full_name)}
                        </div>
                        <div>
                          <p className="font-medium text-[#0F172A]">{emp.full_name}</p>
                          <p className="text-xs text-[#64748B]">{emp.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">{emp.employee_code}</td>
                    <td className="px-5 py-3.5 text-slate-700">{emp.department}</td>
                    <td className="px-5 py-3.5 text-slate-700">{emp.designation}</td>
                    <td className="px-5 py-3.5 text-slate-700">{ROLE_LABELS[emp.role] || emp.role}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                          emp.is_active
                            ? 'bg-emerald-50 text-[#16A34A] ring-emerald-600/20'
                            : 'bg-red-50 text-[#DC2626] ring-red-600/20'
                        }`}
                      >
                        {emp.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
