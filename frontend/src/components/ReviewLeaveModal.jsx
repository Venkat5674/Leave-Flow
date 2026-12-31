import { useEffect, useState } from 'react';
import Modal from './Modal';
import { formatDate } from '../utils/dateUtils';

export default function ReviewLeaveModal({ isOpen, mode = 'approve', request, loading, onClose, onSubmit }) {
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRemarks('');
      setError('');
    }
  }, [isOpen, request?.id, mode]);

  if (!request) return null;

  const isReject = mode === 'reject';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isReject && remarks.trim().length < 3) {
      setError('Please provide a rejection reason (at least 3 characters).');
      return;
    }
    setError('');
    onSubmit(remarks.trim());
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isReject ? 'Reject Leave Request' : 'Approve Leave Request'}
      subtitle={`${request.employee_name} · ${request.leave_type_name}`}
      maxWidth="max-w-md"
    >
      <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm">
        <div className="flex justify-between gap-2">
          <span className="text-[#64748B]">Dates</span>
          <span className="font-medium text-[#0F172A]">
            {formatDate(request.start_date)} — {formatDate(request.end_date)}
          </span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-[#64748B]">Duration</span>
          <span className="font-medium text-[#0F172A]">
            {request.total_days} working {request.total_days === 1 ? 'day' : 'days'}
          </span>
        </div>
        <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-700">{request.reason}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="review-remarks" className="block text-sm font-medium text-[#0F172A]">
            {isReject ? 'Rejection Reason (Required)' : 'Approval Remarks (Optional)'}
          </label>
          <textarea
            id="review-remarks"
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder={
              isReject
                ? 'Explain why this request cannot be approved...'
                : 'Add an optional note for the employee...'
            }
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-100"
          />
          {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60 ${
              isReject ? 'bg-[#DC2626] hover:bg-red-700' : 'bg-[#16A34A] hover:bg-emerald-700'
            }`}
          >
            {loading ? 'Saving...' : isReject ? 'Confirm Rejection' : 'Confirm Approval'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
