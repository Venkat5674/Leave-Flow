import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { AlertTriangle, Calendar, Info } from 'lucide-react';
import {
  fetchLeaveTypes,
  fetchMyBalances,
  selectLeaveActionLoading,
  selectLeaveTypes,
  selectMyBalances,
  submitLeaveRequest,
} from '../features/leaves/leaveSlice';
import { fetchEmployeeDashboard } from '../features/dashboard/dashboardSlice';
import { calculateWorkingDays, getTodayISO } from '../utils/dateUtils';

export default function ApplyLeavePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const leaveTypes = useSelector(selectLeaveTypes);
  const balances = useSelector(selectMyBalances);
  const submitting = useSelector(selectLeaveActionLoading);

  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const today = getTodayISO();

  useEffect(() => {
    dispatch(fetchLeaveTypes({ active_only: true }));
    dispatch(fetchMyBalances());
  }, [dispatch]);

  const activeLeaveTypes = useMemo(
    () => leaveTypes.filter((lt) => lt.is_active),
    [leaveTypes]
  );

  useEffect(() => {
    if (!leaveTypeId && activeLeaveTypes.length > 0) {
      setLeaveTypeId(activeLeaveTypes[0].id);
    }
  }, [activeLeaveTypes, leaveTypeId]);

  const selectedBalance = useMemo(
    () => balances.find((b) => b.leave_type_id === leaveTypeId),
    [balances, leaveTypeId]
  );

  const workingDays = useMemo(
    () => calculateWorkingDays(startDate, endDate),
    [startDate, endDate]
  );

  const crossYear = startDate && endDate && startDate.slice(0, 4) !== endDate.slice(0, 4);
  const insufficient = selectedBalance && workingDays > selectedBalance.remaining_days;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!leaveTypeId) {
      setFormError('Please select a leave type.');
      return;
    }
    if (!startDate || !endDate) {
      setFormError('Please select both start date and end date.');
      return;
    }
    if (startDate > endDate) {
      setFormError('Start date cannot be after end date.');
      return;
    }
    if (startDate < today) {
      setFormError('Leave start date cannot be in the past.');
      return;
    }
    if (crossYear) {
      setFormError('Cross-calendar-year requests are not supported. Submit separate requests per year.');
      return;
    }
    if (workingDays <= 0) {
      setFormError('Selected date range contains only weekend days. Include at least one weekday.');
      return;
    }
    if (reason.trim().length < 5) {
      setFormError('Please provide a reason of at least 5 characters.');
      return;
    }
    setFormError('');

    const result = await dispatch(
      submitLeaveRequest({
        leave_type_id: leaveTypeId,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim(),
      })
    );
    if (submitLeaveRequest.fulfilled.match(result)) {
      toast.success('Leave request submitted successfully!');
      dispatch(fetchEmployeeDashboard());
      navigate('/employee/requests');
    } else {
      const msg = result.payload || 'Unable to submit leave request.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Main Form */}
      <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="border-b border-slate-100 pb-4 mb-5">
          <h2 className="text-lg font-bold text-[#0F172A]">Apply for Leave</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Weekends (Saturday &amp; Sunday) are excluded automatically when calculating duration.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="leave-type" className="block text-sm font-medium text-[#0F172A]">
              Leave Type
            </label>
            <select
              id="leave-type"
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100"
            >
              {activeLeaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name} (Default: {lt.annual_allowance} days/yr)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="start-date" className="block text-sm font-medium text-[#0F172A]">
                Start Date
              </label>
              <input
                id="start-date"
                type="date"
                min={today}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (!endDate || e.target.value > endDate) {
                    setEndDate(e.target.value);
                  }
                }}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="end-date" className="block text-sm font-medium text-[#0F172A]">
                End Date
              </label>
              <input
                id="end-date"
                type="date"
                min={startDate || today}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {/* Live Duration Summary */}
          {startDate && endDate && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${
                crossYear || workingDays === 0 || insufficient
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-indigo-100 bg-indigo-50/60 text-[#0F172A]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Calendar className="h-4 w-4 text-[#4F46E5]" />
                  Calculated working days
                </span>
                <span className="text-base font-bold text-[#4F46E5]">
                  {workingDays} {workingDays === 1 ? 'day' : 'days'}
                </span>
              </div>
              {crossYear && (
                <p className="mt-1 text-xs text-[#DC2626]">
                  Requests cannot span two calendar years. Submit separate requests per year.
                </p>
              )}
              {!crossYear && workingDays === 0 && (
                <p className="mt-1 text-xs text-amber-800">
                  Selected dates fall only on weekends. Choose at least one working day.
                </p>
              )}
              {!crossYear && insufficient && (
                <p className="mt-1 text-xs text-[#DC2626]">
                  Exceeds your available balance of {selectedBalance.remaining_days} day(s).
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="reason" className="block text-sm font-medium text-[#0F172A]">
              Reason
            </label>
            <textarea
              id="reason"
              rows={4}
              required
              minLength={5}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide a brief description for your leave request..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100"
            />
            <p className="mt-1 text-right text-xs text-[#64748B]">{reason.length} / 1000</p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] transition-colors disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Leave Request'}
            </button>
          </div>
        </form>
      </div>

      {/* Right Summary Panel */}
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-[#0F172A]">Your Available Balances</h3>
          <div className="mt-4 space-y-3">
            {balances.map((b) => {
              const isSelected = b.leave_type_id === leaveTypeId;
              return (
                <div
                  key={b.id}
                  className={`rounded-lg border p-3 transition-colors ${
                    isSelected ? 'border-[#4F46E5] bg-indigo-50/40' : 'border-slate-100 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#0F172A]">{b.leave_type_name}</span>
                    <span className="text-sm font-bold text-[#4F46E5]">{b.remaining_days} left</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {b.used_days} used · {b.allocated_days} allocated ({b.year})
                  </p>
                </div>
              );
            })}
            {!balances.length && (
              <p className="text-xs text-[#64748B]">No leave balances found for this year.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <Info className="h-4 w-4 text-[#4F46E5]" />
            Policy Notes
          </div>
          <ul className="mt-3 space-y-2 text-xs text-[#64748B] leading-relaxed list-disc pl-4">
            <li>Balance is deducted only after manager or HR approval.</li>
            <li>Overlapping pending or approved requests are blocked automatically.</li>
            <li>Public holidays are not excluded in the MVP working-day calculation.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
