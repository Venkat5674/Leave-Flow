import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Save } from 'lucide-react';
import { fetchEmployees, selectEmployeesList } from '../features/employees/employeeSlice';
import {
  allocateEmployeeBalances,
  fetchEmployeeBalances,
  fetchLeaveTypes,
  selectLeaveActionLoading,
  selectLeavesError,
  selectLeavesLoading,
  selectLeaveTypes,
  selectSelectedEmployeeBalances,
} from '../features/leaves/leaveSlice';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

export default function HRAllocationsPage() {
  const dispatch = useDispatch();
  const employees = useSelector(selectEmployeesList).items;
  const leaveTypes = useSelector(selectLeaveTypes);
  const existingBalances = useSelector(selectSelectedEmployeeBalances);
  const loading = useSelector(selectLeavesLoading);
  const actionLoading = useSelector(selectLeaveActionLoading);
  const error = useSelector(selectLeavesError);

  const currentYear = new Date().getFullYear();
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [year, setYear] = useState(currentYear);
  const [draftValues, setDraftValues] = useState({});

  useEffect(() => {
    dispatch(fetchEmployees({ limit: 100 }));
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  useEffect(() => {
    if (!selectedEmpId && employees.length > 0) {
      setSelectedEmpId(employees[0].id);
    }
  }, [employees, selectedEmpId]);

  useEffect(() => {
    if (selectedEmpId) {
      dispatch(fetchEmployeeBalances({ employeeId: selectedEmpId, year }));
    }
  }, [dispatch, selectedEmpId, year]);

  const rows = useMemo(() => {
    const byType = new Map(existingBalances.map((b) => [b.leave_type_id, b]));
    return leaveTypes.map((lt) => {
      const bal = byType.get(lt.id);
      return {
        leave_type_id: lt.id,
        name: lt.name,
        is_active: lt.is_active,
        default_days: lt.annual_allowance,
        used_days: bal?.used_days ?? 0,
        allocated_days: bal?.allocated_days ?? lt.annual_allowance,
      };
    });
  }, [leaveTypes, existingBalances]);

  useEffect(() => {
    const initial = {};
    rows.forEach((row) => {
      initial[row.leave_type_id] = row.allocated_days;
    });
    setDraftValues(initial);
  }, [rows]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedEmpId) return;

    const allocations = [];
    for (const row of rows) {
      const val = Number(draftValues[row.leave_type_id] ?? row.allocated_days);
      if (Number.isNaN(val) || val < 0) {
        toast.error(`Invalid allocation value for ${row.name}.`);
        return;
      }
      if (val < row.used_days) {
        toast.error(`${row.name} allocation (${val}) cannot be less than used days (${row.used_days}).`);
        return;
      }
      allocations.push({
        leave_type_id: row.leave_type_id,
        year,
        allocated_days: val,
      });
    }

    const result = await dispatch(
      allocateEmployeeBalances({ employeeId: selectedEmpId, allocations })
    );
    if (allocateEmployeeBalances.fulfilled.match(result)) {
      toast.success('Leave allocations saved successfully!');
    } else {
      toast.error(result.payload || 'Failed to save allocations.');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">Leave Allocations</h2>
        <p className="text-sm text-[#64748B]">
          Allocate or adjust annual leave days per employee. Allocations cannot drop below used days.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex-1 min-w-[240px]">
          <label htmlFor="alloc-emp" className="block text-xs font-semibold text-[#64748B] mb-1">
            Employee
          </label>
          <select
            id="alloc-emp"
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name} ({emp.employee_code}) — {emp.department}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="alloc-year" className="block text-xs font-semibold text-[#64748B] mb-1">
            Calendar Year
          </label>
          <select
            id="alloc-year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!selectedEmpId ? (
        <EmptyState title="Select an employee" description="Choose an employee to view and edit leave allocations." />
      ) : (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Leave Type</th>
                  <th className="px-5 py-3">Default</th>
                  <th className="px-5 py-3">Used Days</th>
                  <th className="px-5 py-3">Allocated Days</th>
                  <th className="px-5 py-3">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const val = Number(draftValues[row.leave_type_id] ?? row.allocated_days);
                  const remaining = Math.max(0, (Number.isNaN(val) ? 0 : val) - row.used_days);
                  return (
                    <tr key={row.leave_type_id}>
                      <td className="px-5 py-3.5 font-medium text-[#0F172A]">
                        {row.name}
                        {!row.is_active && (
                          <span className="ml-2 text-xs text-slate-400">(Inactive)</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-[#64748B]">{row.default_days}d</td>
                      <td className="px-5 py-3.5 font-medium text-[#D97706]">{row.used_days}d</td>
                      <td className="px-5 py-3.5">
                        <input
                          type="number"
                          min={row.used_days}
                          max={365}
                          disabled={loading}
                          value={draftValues[row.leave_type_id] ?? row.allocated_days}
                          onChange={(e) =>
                            setDraftValues((prev) => ({
                              ...prev,
                              [row.leave_type_id]: e.target.value,
                            }))
                          }
                          className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#0F172A] focus:border-[#4F46E5]"
                        />
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-[#16A34A]">{remaining}d</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <button
              type="submit"
              disabled={actionLoading || loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {actionLoading ? 'Saving...' : 'Save Allocations'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
