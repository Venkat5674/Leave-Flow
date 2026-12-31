import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CalendarPlus } from 'lucide-react';
import {
  cancelLeaveRequest,
  fetchLeaveTypes,
  fetchMyLeaves,
  selectLeaveActionLoading,
  selectLeavesError,
  selectLeavesLoading,
  selectLeaveTypes,
  selectMyLeaves,
} from '../features/leaves/leaveSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import LeaveTable from '../components/LeaveTable';
import LeaveDetailModal from '../components/LeaveDetailModal';
import ConfirmDialog from '../components/ConfirmDialog';
import ErrorBanner from '../components/ErrorBanner';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/LoadingSkeleton';

export default function MyLeavesPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const leavesPage = useSelector(selectMyLeaves);
  const leaveTypes = useSelector(selectLeaveTypes);
  const loading = useSelector(selectLeavesLoading);
  const actionLoading = useSelector(selectLeaveActionLoading);
  const error = useSelector(selectLeavesError);

  const [statusFilter, setStatusFilter] = useState('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [viewItem, setViewItem] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const loadData = useCallback(() => {
    const params = { page, limit: 10 };
    if (statusFilter) params.status = statusFilter;
    if (leaveTypeFilter) params.leave_type_id = leaveTypeFilter;
    dispatch(fetchMyLeaves(params));
  }, [dispatch, page, statusFilter, leaveTypeFilter]);

  useEffect(() => {
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    const result = await dispatch(cancelLeaveRequest(cancelTarget.id));
    if (cancelLeaveRequest.fulfilled.match(result)) {
      toast.success('Leave request cancelled.');
      setCancelTarget(null);
      loadData();
    } else {
      toast.error(result.payload || 'Failed to cancel request.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">My Leave Requests</h2>
          <p className="text-sm text-[#64748B]">Track request history, remarks, and cancel pending requests.</p>
        </div>
        <Link
          to="/employee/apply"
          className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
        >
          <CalendarPlus className="h-4 w-4" />
          Apply Leave
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={loadData} />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#4F46E5]"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          aria-label="Filter by leave type"
          value={leaveTypeFilter}
          onChange={(e) => {
            setLeaveTypeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#4F46E5]"
        >
          <option value="">All Leave Types</option>
          {leaveTypes.map((lt) => (
            <option key={lt.id} value={lt.id}>
              {lt.name}
            </option>
          ))}
        </select>

        {(statusFilter || leaveTypeFilter) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter('');
              setLeaveTypeFilter('');
              setPage(1);
            }}
            className="text-xs font-semibold text-[#4F46E5] hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <>
            <LeaveTable
              items={leavesPage.items}
              currentUserId={user?.id}
              onView={setViewItem}
              onCancel={setCancelTarget}
              emptyTitle="No matching leave requests"
              emptyDescription="Try clearing your filters or submit a new leave request."
            />
            <Pagination
              page={leavesPage.page}
              pages={leavesPage.pages}
              total={leavesPage.total}
              limit={leavesPage.limit}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <LeaveDetailModal
        isOpen={Boolean(viewItem)}
        request={viewItem}
        onClose={() => setViewItem(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={actionLoading}
        title="Cancel Leave Request"
        message={
          cancelTarget
            ? `Are you sure you want to cancel your ${cancelTarget.leave_type_name} request (${cancelTarget.total_days} day(s)) starting ${cancelTarget.start_date}?`
            : ''
        }
        confirmLabel="Yes, Cancel Request"
      />
    </div>
  );
}
