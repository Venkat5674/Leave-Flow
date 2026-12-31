import { Check, Eye, X, Ban } from 'lucide-react';
import StatusBadge from './StatusBadge';
import EmptyState from './EmptyState';
import { formatDate } from '../utils/dateUtils';
import { getInitials } from '../utils/formatters';

export default function LeaveTable({
  items = [],
  showEmployee = false,
  onView,
  onCancel,
  onApprove,
  onReject,
  currentUserId,
  emptyTitle = 'No leave requests found',
  emptyDescription = 'Requests matching your filters will appear here.',
}) {
  if (!items.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
          <tr>
            {showEmployee && <th className="px-5 py-3">Employee</th>}
            <th className="px-5 py-3">Leave Type</th>
            <th className="px-5 py-3">Dates</th>
            <th className="px-5 py-3">Days</th>
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3">Reason / Remarks</th>
            <th className="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {items.map((req) => {
            const canCancel = onCancel && req.status === 'PENDING' && req.employee_id === currentUserId;
            const canReview =
              (onApprove || onReject) && req.status === 'PENDING' && req.employee_id !== currentUserId;

            return (
              <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                {showEmployee && (
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-[#4F46E5]">
                        {getInitials(req.employee_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A]">{req.employee_name || 'Unknown'}</p>
                        <p className="text-xs text-[#64748B]">
                          {req.employee_code} · {req.department}
                        </p>
                      </div>
                    </div>
                  </td>
                )}
                <td className="px-5 py-3.5 whitespace-nowrap font-medium text-[#0F172A]">
                  {req.leave_type_name || 'Leave'}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap text-slate-700">
                  {formatDate(req.start_date)}
                  {req.start_date !== req.end_date && (
                    <span className="text-[#64748B]"> — {formatDate(req.end_date)}</span>
                  )}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap font-medium text-[#0F172A]">
                  {req.total_days} {req.total_days === 1 ? 'day' : 'days'}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <StatusBadge status={req.status} />
                </td>
                <td className="px-5 py-3.5 max-w-[240px]">
                  <p className="truncate text-slate-700" title={req.reason}>
                    {req.reason}
                  </p>
                  {req.reviewer_remarks && (
                    <p
                      className="mt-0.5 truncate text-xs text-[#64748B]"
                      title={req.reviewer_remarks}
                    >
                      Remark: {req.reviewer_remarks}
                    </p>
                  )}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-1.5">
                    {onView && (
                      <button
                        type="button"
                        onClick={() => onView(req)}
                        title="View details"
                        aria-label="View leave request details"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A] transition-colors"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    )}
                    {canReview && onApprove && (
                      <button
                        type="button"
                        onClick={() => onApprove(req)}
                        title="Approve"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-[#16A34A] hover:bg-emerald-100 transition-colors"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                    )}
                    {canReview && onReject && (
                      <button
                        type="button"
                        onClick={() => onReject(req)}
                        title="Reject"
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-100 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => onCancel(req)}
                        title="Cancel request"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-[#DC2626] transition-colors"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
