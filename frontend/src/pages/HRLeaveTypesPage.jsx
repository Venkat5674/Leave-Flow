import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Pencil, Plus } from 'lucide-react';
import {
  createLeaveType,
  fetchLeaveTypes,
  selectLeaveActionLoading,
  selectLeavesError,
  selectLeaveTypes,
  updateLeaveType,
} from '../features/leaves/leaveSlice';
import Modal from '../components/Modal';
import ErrorBanner from '../components/ErrorBanner';

export default function HRLeaveTypesPage() {
  const dispatch = useDispatch();
  const leaveTypes = useSelector(selectLeaveTypes);
  const actionLoading = useSelector(selectLeaveActionLoading);
  const error = useSelector(selectLeavesError);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', annual_allowance: 10, is_active: true });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', annual_allowance: 10, is_active: true });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (lt) => {
    setEditing(lt);
    setForm({
      name: lt.name,
      description: lt.description || '',
      annual_allowance: lt.annual_allowance,
      is_active: lt.is_active,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      setFormError('Leave type name must be at least 2 characters.');
      return;
    }
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      annual_allowance: Number(form.annual_allowance),
      is_active: form.is_active,
    };
    const result = editing
      ? await dispatch(updateLeaveType({ id: editing.id, payload }))
      : await dispatch(createLeaveType(payload));

    if (result.meta.requestStatus === 'fulfilled') {
      toast.success(editing ? 'Leave type updated.' : 'Leave type created.');
      setModalOpen(false);
    } else {
      setFormError(result.payload || 'Unable to save leave type.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Leave Types</h2>
          <p className="text-sm text-[#64748B]">
            Configure leave categories, default annual allowances, and availability.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
        >
          <Plus className="h-4 w-4" />
          New Leave Type
        </button>
      </div>

      <ErrorBanner message={error} onRetry={() => dispatch(fetchLeaveTypes())} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {leaveTypes.map((lt) => (
          <div key={lt.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#0F172A]">{lt.name}</h3>
                <p className="mt-1 text-xs font-medium text-[#4F46E5]">
                  {lt.annual_allowance} days / year
                </p>
              </div>
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                  lt.is_active
                    ? 'bg-emerald-50 text-[#16A34A] ring-emerald-600/20'
                    : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                }`}
              >
                {lt.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="mt-3 flex-1 text-sm text-[#64748B] leading-relaxed">
              {lt.description || 'No description provided.'}
            </p>
            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => openEdit(lt)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-[#4F46E5]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Configure
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Leave Type'}
        maxWidth="max-w-md"
      >
        {formError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#DC2626]">
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Parental Leave"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Brief policy description..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Annual Allowance (days)</label>
            <input
              type="number"
              min={0}
              max={365}
              required
              value={form.annual_allowance}
              onChange={(e) => setForm({ ...form, annual_allowance: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[#0F172A]">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#4F46E5]"
            />
            Active (available for new leave requests)
          </label>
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
              {actionLoading ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
