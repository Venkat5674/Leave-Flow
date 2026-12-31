import Modal from './Modal';
import StatusBadge from './StatusBadge';
import { formatDate, formatDateTime } from '../utils/dateUtils';

export default function LeaveDetailModal({ isOpen, request, onClose }) {
  if (!request) return null;

  const rows = [
    ['Employee', `${request.employee_name || '—'} (${request.employee_code || ''})`],
    ['Department', request.department || '—'],
    ['Leave Type', request.leave_type_name || '—'],
    ['Start Date', formatDate(request.start_date)],
    ['End Date', formatDate(request.end_date)],
    ['Duration', `${request.total_days} working ${request.total_days === 1 ? 'day' : 'days'}`],
    ['Submitted On', formatDateTime(request.created_at)],
    ['Reviewed By', request.reviewer_name || 'Pending review'],
    ['Reviewed On', request.reviewed_at ? formatDateTime(request.reviewed_at) : '—'],
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Leave Request Details" maxWidth="max-w-lg">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
        <span className="text-sm font-medium text-[#64748B]">Current Status</span>
        <StatusBadge status={request.status} />
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
        {rows.map(([label, val]) => (
          <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
            <dt className="text-xs font-medium text-[#64748B]">{label}</dt>
            <dd className="mt-0.5 font-medium text-[#0F172A]">{val}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 rounded-lg border border-slate-200 p-3.5 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Reason</p>
        <p className="mt-1 text-[#0F172A] leading-relaxed">{request.reason}</p>
      </div>

      {request.reviewer_remarks && (
        <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3.5 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4F46E5]">
            Reviewer Remarks
          </p>
          <p className="mt-1 text-[#0F172A] leading-relaxed">{request.reviewer_remarks}</p>
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
