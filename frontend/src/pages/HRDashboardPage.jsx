import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarClock, ClipboardList, UserCheck, Users } from 'lucide-react';
import {
  fetchHRDashboard,
  selectDashboardError,
  selectDashboardLoading,
  selectHRDashboard,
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

export default function HRDashboardPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const data = useSelector(selectHRDashboard);
  const loading = useSelector(selectDashboardLoading);
  const actionLoading = useSelector(selectLeaveActionLoading);
  const error = useSelector(selectDashboardError);

  const [viewItem, setViewItem] = useState(null);
  const [reviewState, setReviewState] = useState({ open: false, mode: 'approve', request: null });

  useEffect(() => {
    dispatch(fetchHRDashboard());
  }, [dispatch]);

  const utilisationData = (data?.utilisation_by_type || []).map((u) => ({
    name: u.name,
    Used: u.used_days,
    Remaining: u.remaining_days,
  }));

  const statusData = (data?.status_distribution || []).filter((s) => s.value > 0);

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
      dispatch(fetchHRDashboard());
    } else {
      toast.error(result.payload || 'Action failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Organisation Dashboard</h2>
          <p className="text-sm text-[#64748B]">
            Live headcount, leave utilisation, and approval metrics for {data?.year || new Date().getFullYear()}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/hr/allocations"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Allocate Balances
          </Link>
          <Link
            to="/hr/employees"
            className="rounded-lg bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]"
          >
            Manage Employees
          </Link>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => dispatch(fetchHRDashboard())} />

      {loading && !data ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Employees"
            value={data?.total_employees ?? 0}
            subtitle={`${data?.on_leave_today ?? 0} on leave today`}
            icon={Users}
            accent="indigo"
          />
          <StatCard
            title="Active Employees"
            value={data?.active_employees ?? 0}
            subtitle="Active accounts in directory"
            icon={UserCheck}
            accent="emerald"
          />
          <StatCard
            title="Total Leave Requests"
            value={data?.total_leave_requests ?? 0}
            subtitle={`${data?.approved_requests ?? 0} approved overall`}
            icon={ClipboardList}
            accent="slate"
          />
          <StatCard
            title="Pending Requests"
            value={data?.pending_requests ?? 0}
            subtitle="Across all departments"
            icon={CalendarClock}
            accent="amber"
          />
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#0F172A]">Leave Utilisation by Type</h3>
          <p className="text-xs text-[#64748B]">Allocated remaining vs approved days used ({data?.year})</p>
          {utilisationData.length ? (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={utilisationData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Used" stackId="a" fill="#4F46E5" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Remaining" stackId="a" fill="#C7D2FE" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-72 items-center justify-center text-sm text-[#64748B]">
              No leave allocation data available.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#0F172A]">Request Status Distribution</h3>
          <p className="text-xs text-[#64748B]">All organisation requests</p>
          {statusData.length ? (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-72 items-center justify-center text-sm text-[#64748B]">
              No leave requests recorded yet.
            </div>
          )}
        </div>
      </div>

      {/* Recent Org Requests */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-[#0F172A]">Recent Leave Requests</h3>
          <Link to="/hr/leaves" className="text-xs font-semibold text-[#4F46E5] hover:underline">
            View all requests
          </Link>
        </div>
        {loading && !data ? (
          <TableSkeleton rows={5} />
        ) : (
          <LeaveTable
            items={data?.recent_requests || []}
            showEmployee
            currentUserId={user?.id}
            onView={setViewItem}
            onApprove={(req) => setReviewState({ open: true, mode: 'approve', request: req })}
            onReject={(req) => setReviewState({ open: true, mode: 'reject', request: req })}
          />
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
