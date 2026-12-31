import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Pencil, Plus, Power, Search } from 'lucide-react';
import {
  createEmployee,
  fetchEmployees,
  selectEmployeeActionLoading,
  selectEmployeesError,
  selectEmployeesList,
  selectEmployeesLoading,
  updateEmployee,
} from '../features/employees/employeeSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ErrorBanner from '../components/ErrorBanner';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { getInitials, ROLE_LABELS } from '../utils/formatters';

const EMPTY_FORM = {
  employee_code: '',
  full_name: '',
  email: '',
  password: '',
  role: 'EMPLOYEE',
  department: 'Engineering',
  designation: '',
  manager_id: '',
};

export default function HREmployeesPage() {
  const dispatch = useDispatch();
  const currentUser = useSelector(selectCurrentUser);
  const list = useSelector(selectEmployeesList);
  const loading = useSelector(selectEmployeesLoading);
  const actionLoading = useSelector(selectEmployeeActionLoading);
  const error = useSelector(selectEmployeesError);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [toggleTarget, setToggleTarget] = useState(null);

  const loadEmployees = useCallback(() => {
    const params = { page, limit: 15 };
    if (search.trim()) params.search = search.trim();
    if (roleFilter) params.role = roleFilter;
    dispatch(fetchEmployees(params));
  }, [dispatch, page, search, roleFilter]);

  useEffect(() => {
    const timer = setTimeout(loadEmployees, 220);
    return () => clearTimeout(timer);
  }, [loadEmployees]);

  const managerOptions = useMemo(
    () =>
      list.items.filter(
        (u) => (u.role === 'MANAGER' || u.role === 'HR') && u.is_active && u.id !== editing?.id
      ),
    [list.items, editing?.id]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      employee_code: emp.employee_code,
      full_name: emp.full_name,
      email: emp.email,
      password: '',
      role: emp.role,
      department: emp.department,
      designation: emp.designation,
      manager_id: emp.manager_id || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.department.trim() || !form.designation.trim()) {
      setFormError('Full name, department, and designation are required.');
      return;
    }
    if (!editing) {
      if (!form.employee_code.trim() || !form.email.trim() || form.password.length < 8) {
        setFormError('Employee code, email, and an 8+ character password are required.');
        return;
      }
      const result = await dispatch(
        createEmployee({
          ...form,
          manager_id: form.manager_id || null,
        })
      );
      if (createEmployee.fulfilled.match(result)) {
        toast.success(`Created account for ${result.payload.full_name}.`);
        setModalOpen(false);
        loadEmployees();
      } else {
        setFormError(result.payload || 'Failed to create employee.');
      }
    } else {
      const payload = {
        full_name: form.full_name.trim(),
        role: form.role,
        department: form.department.trim(),
        designation: form.designation.trim(),
        manager_id: form.manager_id || null,
      };
      if (form.password) payload.password = form.password;
      const result = await dispatch(updateEmployee({ id: editing.id, payload }));
      if (updateEmployee.fulfilled.match(result)) {
        toast.success(`Updated ${result.payload.full_name}.`);
        setModalOpen(false);
        loadEmployees();
      } else {
        setFormError(result.payload || 'Failed to update employee.');
      }
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    const nextActive = !toggleTarget.is_active;
    const result = await dispatch(
      updateEmployee({ id: toggleTarget.id, payload: { is_active: nextActive } })
    );
    if (updateEmployee.fulfilled.match(result)) {
      toast.success(
        `${toggleTarget.full_name} ${nextActive ? 'activated' : 'deactivated'}.`
      );
      setToggleTarget(null);
    } else {
      toast.error(result.payload || 'Status update failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Employee Management</h2>
          <p className="text-sm text-[#64748B]">
            Create accounts, assign roles &amp; reporting managers, and manage account status.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
        >
          <Plus className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadEmployees} />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, email, code, or department..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#4F46E5]"
          />
        </div>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
        >
          <option value="">All Roles</option>
          <option value="EMPLOYEE">Employee</option>
          <option value="MANAGER">Manager</option>
          <option value="HR">HR Admin</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Code</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3">Manager</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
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
                      <td className="px-5 py-3.5">
                        <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-[#4F46E5]">
                          {ROLE_LABELS[emp.role] || emp.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        <p>{emp.department}</p>
                        <p className="text-xs text-[#64748B]">{emp.designation}</p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{emp.manager_name || '—'}</td>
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
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(emp)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {emp.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() => setToggleTarget(emp)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                                emp.is_active
                                  ? 'bg-red-50 text-[#DC2626] hover:bg-red-100'
                                  : 'bg-emerald-50 text-[#16A34A] hover:bg-emerald-100'
                              }`}
                            >
                              <Power className="h-3.5 w-3.5" />
                              {emp.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={list.page}
              pages={list.pages}
              total={list.total}
              limit={list.limit}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.full_name}` : 'Add New Employee'}
        subtitle={
          editing
            ? 'Update role, reporting line, or optional password reset.'
            : 'Default current-year leave balances are created automatically.'
        }
      >
        {formError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#DC2626]">
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Employee Code</label>
              <input
                type="text"
                disabled={Boolean(editing)}
                required
                value={form.employee_code}
                onChange={(e) => setForm({ ...form, employee_code: e.target.value.toUpperCase() })}
                placeholder="LF-1010"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Full Name</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Jane Doe"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {!editing && (
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Work Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="jane.doe@company.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Department</label>
              <input
                type="text"
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="Engineering"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Designation</label>
              <input
                type="text"
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Software Engineer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="MANAGER">Manager</option>
                <option value="HR">HR Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Reporting Manager</label>
              <select
                value={form.manager_id}
                onChange={(e) => setForm({ ...form, manager_id: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">No Manager</option>
                {managerOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({ROLE_LABELS[m.role]})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">
              {editing ? 'New Password (optional)' : 'Temporary Password'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={editing ? 'Leave blank to keep unchanged' : 'Minimum 8 characters'}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
            >
              {actionLoading ? 'Saving...' : editing ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleConfirmToggle}
        loading={actionLoading}
        variant={toggleTarget?.is_active ? 'danger' : 'primary'}
        title={toggleTarget?.is_active ? 'Deactivate Employee' : 'Activate Employee'}
        message={
          toggleTarget?.is_active
            ? `Deactivating ${toggleTarget.full_name} will immediately prevent them from signing in or submitting leave requests.`
            : `Restore access for ${toggleTarget?.full_name}?`
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
