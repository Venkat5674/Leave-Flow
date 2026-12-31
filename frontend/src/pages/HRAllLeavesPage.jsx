import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  approveLeaveRequest,
  fetchAllLeaves,
  fetchLeaveTypes,
  rejectLeaveRequest,
  selectAllLeaves,
  selectLeaveActionLoading,
  selectLeavesError,
  selectLeavesLoading,
  selectLeaveTypes,
} from '../features/leaves/leaveSlice';
import { fetchEmployees, selectEmployeesList } from '../features/employees/employeeSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import LeaveTable from '../components/LeaveTable';
import LeaveDetailModal from '../components/LeaveDetailModal';
import ReviewLeaveModal from '../components/ReviewLeaveModal';
import ErrorBanner from '../components/ErrorBanner';
import Pagination from '../components/Pagination';
import { TableSkeleton } from '../components/LoadingSkeleton';

export default function HRAllLeavesPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const allLeaves = useSelector(selectAllLeaves);
  const leaveTypes = useSelector(selectLeaveTypes);
  const employees = useSelector(selectEmployeesList).items;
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

  const loadRequests = useCallback(() => {
    const params = { page, limit: 15 };
    if (employeeFilter) params.employee_id = employeeFilter;
    if (statusFilter) params.status = statusFilter;
    if (leaveTypeFilter) params.leave_type_id = leaveTypeFilter;
    dispatch(fetchAllLeaves(params));
  }, [dispatch, page, employeeFilter, statusFilter, leaveTypeFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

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
      loadRequests();
    } else {
      toast.error(result.payload || 'Action failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">All Leave Requests</h2>
        <p className="text-sm text-[#64748B]">
          Organisation-wide leave request log with filtering and HR review controls.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadRequests} />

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
          <option value="">All Employees</option>
          {employees.map((emp) => (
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
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : (
          <>
            <LeaveTable
              items={allLeaves.items}
              showEmployee
              currentUserId={user?.id}
              onView={setViewItem}
              onApprove={(req) => setReviewState({ open: true, mode: 'approve', request: req })}
              onReject={(req) => setReviewState({ open: true, mode: 'reject', request: req })}
            />
            <Pagination
              page={allLeaves.page}
              pages={allLeaves.pages}
              total={allLeaves.total}
              limit={allLeaves.limit}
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
