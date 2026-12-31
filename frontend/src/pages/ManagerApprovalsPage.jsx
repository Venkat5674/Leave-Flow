import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  approveLeaveRequest,
  fetchTeamLeaves,
  rejectLeaveRequest,
  selectLeaveActionLoading,
  selectLeavesError,
  selectLeavesLoading,
  selectTeamLeaves,
} from '../features/leaves/leaveSlice';
import { fetchManagerDashboard } from '../features/dashboard/dashboardSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import LeaveTable from '../components/LeaveTable';
import LeaveDetailModal from '../components/LeaveDetailModal';
import ReviewLeaveModal from '../components/ReviewLeaveModal';
import ErrorBanner from '../components/ErrorBanner';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/LoadingSkeleton';

export default function ManagerApprovalsPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const teamLeaves = useSelector(selectTeamLeaves);
  const loading = useSelector(selectLeavesLoading);
  const actionLoading = useSelector(selectLeaveActionLoading);
  const error = useSelector(selectLeavesError);

  const [page, setPage] = useState(1);
  const [viewItem, setViewItem] = useState(null);
  const [reviewState, setReviewState] = useState({ open: false, mode: 'approve', request: null });

  const loadPending = useCallback(() => {
    dispatch(fetchTeamLeaves({ status: 'PENDING', page, limit: 15 }));
  }, [dispatch, page]);

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  const handleReviewSubmit = async (remarks) => {
    const req = reviewState.request;
    if (!req) return;
    const action =
      reviewState.mode === 'reject'
        ? rejectLeaveRequest({ id: req.id, reviewer_remarks: remarks })
        : approveLeaveRequest({ id: req.id, reviewer_remarks: remarks });
    const result = await dispatch(action);
    if (result.meta.requestStatus === 'fulfilled') {
      toast.success(
        reviewState.mode === 'reject' ? 'Request rejected.' : 'Request approved & balance updated.'
      );
      setReviewState({ open: false, mode: 'approve', request: null });
      loadPending();
      dispatch(fetchManagerDashboard());
    } else {
      toast.error(result.payload || 'Action failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">Pending Approvals</h2>
        <p className="text-sm text-[#64748B]">
          Review and act on pending leave requests from your assigned direct reports.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadPending} />

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <>
            <LeaveTable
              items={teamLeaves.items}
              showEmployee
              currentUserId={user?.id}
              onView={setViewItem}
              onApprove={(req) => setReviewState({ open: true, mode: 'approve', request: req })}
              onReject={(req) => setReviewState({ open: true, mode: 'reject', request: req })}
              emptyTitle="All caught up!"
              emptyDescription="There are no pending leave requests waiting for your approval."
            />
            <Pagination
              page={teamLeaves.page}
              pages={teamLeaves.pages}
              total={teamLeaves.total}
              limit={teamLeaves.limit}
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

      <ReviewLeaveModal
        isOpen={reviewState.open}
        mode={reviewState.mode}
        request={reviewState.request}
        loading={actionLoading}
        onClose={() => setReviewState({ open: false, mode: 'approve', request: null })}
        onSubmit={handleReviewSubmit}
      />
    </div>
  );
}
