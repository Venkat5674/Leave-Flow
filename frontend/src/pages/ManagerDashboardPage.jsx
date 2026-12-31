import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { CalendarCheck, CalendarClock, CalendarX, Users } from 'lucide-react';
import {
  fetchManagerDashboard,
  selectDashboardError,
  selectDashboardLoading,
  selectManagerDashboard,
} from '../features/dashboard/dashboardSlice';
import {
  approveLeaveRequest,
  rejectLeaveRequest,
  selectLeaveActionLoading,
} from '../features/leaves/leaveSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import StatCard from '../components/StatCard';
import ErrorBanner from '../components/ErrorBanner';
import LeaveTable from '../components/LeaveTable';
import LeaveDetailModal from '../components/LeaveDetailModal';
import ReviewLeaveModal from '../components/ReviewLeaveModal';
import { CardSkeleton, TableSkeleton } from '../components/LoadingSkeleton';

const STATUS_COLORS = {
  Pending: '#D97706',
  Approved: '#16A34A',
  Rejected: '#DC2626',
  Cancelled: '#94A3B8',
};

export default function ManagerDashboardPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const data = useSelector(selectManagerDashboard);
  const loading = useSelector(selectDashboardLoading);
  const actionLoading = useSelector(selectLeaveActionLoading);
  const error = useSelector(selectDashboardError);

  const [viewItem, setViewItem] = useState(null);
  const [reviewState, setReviewState] = useState({ open: false, mode: 'approve', request: null });

  useEffect(() => {
    dispatch(fetchManagerDashboard());
  }, [dispatch]);

  const pieData = (data?.status_breakdown || []).filter((item) => item.value > 0);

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
        reviewState.mode === 'reject' ? 'Leave request rejected.' : 'Leave request approved.'
      );
      setReviewState({ open: false, mode: 'approve', request: null });
      dispatch(fetchManagerDashboard());
    } else {
      toast.error(result.payload || 'Unable to process request.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Team Dashboard</h2>
          <p className="text-sm text-[#64748B]">
            Monitor direct reports, review pending approvals, and track team leave activity.
          </p>
        </div>
        <Link
          to="/manager/approvals"
          className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA]"
        >
          <CalendarCheck className="h-4 w-4" />
          Review Approvals
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={() => dispatch(fetchManagerDashboard())} />

      {loading && !data ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Team Members"
            value={data?.total_team_members ?? 0}
            subtitle={`${data?.on_leave_today ?? 0} on leave today`}
            icon={Users}
            accent="indigo"
          />
          <StatCard
            title="Pending Approvals"
            value={data?.pending_approvals ?? 0}
            subtitle="Requires your action"
            icon={CalendarClock}
            accent="amber"
          />
          <StatCard
            title="Approved Requests"
            value={data?.approved_requests ?? 0}
            subtitle="Across direct reports"
            icon={CalendarCheck}
            accent="emerald"
          />
          <StatCard
            title="Rejected Requests"
            value={data?.rejected_requests ?? 0}
            subtitle="Across direct reports"
            icon={CalendarX}
            accent="red"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h3 className="text-base font-semibold text-[#0F172A]">Recent Team Activity</h3>
            <Link to="/manager/history" className="text-xs font-semibold text-[#4F46E5] hover:underline">
              View history
            </Link>
          </div>
          {loading && !data ? (
            <TableSkeleton rows={4} />
          ) : (
            <LeaveTable
              items={data?.recent_team_activity || []}
              showEmployee
              currentUserId={user?.id}
              onView={setViewItem}
              onApprove={(req) => setReviewState({ open: true, mode: 'approve', request: req })}
              onReject={(req) => setReviewState({ open: true, mode: 'reject', request: req })}
              emptyTitle="No team leave activity"
              emptyDescription="Leave requests submitted by your direct reports will appear here."
            />
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#0F172A]">Request Status Breakdown</h3>
          <p className="text-xs text-[#64748B]">Distribution across your team</p>
          {pieData.length ? (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-[#64748B]">
              No requests recorded yet.
            </div>
          )}
        </div>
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
