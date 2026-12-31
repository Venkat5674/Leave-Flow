import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  approveLeaveRequest,
  fetchLeaveTypes,
  fetchTeamLeaves,
  rejectLeaveRequest,
  selectLeaveActionLoading,
  selectLeavesError,
  selectLeavesLoading,
  selectLeaveTypes,
  selectTeamLeaves,
} from '../features/leaves/leaveSlice';
import { fetchEmployees, selectEmployeesList } from '../features/employees/employeeSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import LeaveTable from '../components/LeaveTable';
import LeaveDetailModal from '../components/LeaveDetailModal';
import ReviewLeaveModal from '../components/ReviewLeaveModal';
import ErrorBanner from '../components/ErrorBanner';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/LoadingSkeleton';

export default function TeamLeaveHistoryPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const teamLeaves = useSelector(selectTeamLeaves);
  const leaveTypes = useSelector(selectLeaveTypes);
  const employeesList = useSelector(selectEmployeesList);
  const loading = useSelector(selectLeavesLoading);
  const actionLoading = useSelector(selectLeaveActionLoading);
  const error = useSelector(selectLeavesError);

  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [viewItem, setViewItem] = useState(null);
  const [reviewState, setReviewState] = useState({ open: false, mode: 'approve', request: null });

  useEffect(() => {
    dispatch(fetchLeaveTypes());
    dispatch(fetchEmployees({ limit: 100 }));
  }, [dispatch]);

  const loadHistory = useCallback(() => {
    const params = { page, limit: 12 };
    if (employeeFilter) params.employee_id = employeeFilter;
    if (statusFilter) params.status = statusFilter;
    if (leaveTypeFilter) params.leave_type_id = leaveTypeFilter;
    dispatch(fetchTeamLeaves(params));
  }, [dispatch, page, employeeFilter, statusFilter, leaveTypeFilter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleReviewSubmit = async (remarks) => {
    const req = reviewState.request;
    if (!req) return;
    const action =
      reviewState.mode === 'reject'
        ? rejectLeaveRequest({ id: req.id, reviewer_remarks: remarks })
        : approveLeaveRequest({ id: req.id, reviewer_remarks: remarks });
    const result = await dispatch(action);
    if (result.meta.requestStatus === 'fulfilled') {
      toast.success(reviewState.mode === 'reject' ? 'Request rejected.' : 'Request approved.');
      setReviewState({ open: false, mode: 'approve', request: null });
      loadHistory();
    } else {
      toast.error(result.payload || 'Action failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">Team Leave History</h2>
        <p className="text-sm text-[#64748B]">
          Filter historical and active leave requests across your direct reports.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadHistory} />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <select
          aria-label="Filter by employee"
          value={employeeFilter}
          onChange={(e) => {
            setEmployeeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
        >
          <option value="">All Team Members</option>
          {employeesList.items.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.full_name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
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
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A]"
        >
          <option value="">All Leave Types</option>
          {leaveTypes.map((lt) => (
            <option key={lt.id} value={lt.id}>
              {lt.name}
            </option>
          ))}
        </select>

        {(employeeFilter || statusFilter || leaveTypeFilter) && (
          <button
            type="button"
            onClick={() => {
              setEmployeeFilter('');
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
          <TableSkeleton rows={6} />
        ) : (
          <>
            <LeaveTable
              items={teamLeaves.items}
              showEmployee
              currentUserId={user?.id}
              onView={setViewItem}
              onApprove={(req) => setReviewState({ open: true, mode: 'approve', request: req })}
              onReject={(req) => setReviewState({ open: true, mode: 'reject', request: req })}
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
