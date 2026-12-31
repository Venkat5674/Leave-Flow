import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarCheck, CalendarClock, CalendarPlus, CalendarX, Wallet } from 'lucide-react';
import {
  fetchEmployeeDashboard,
  selectDashboardError,
  selectDashboardLoading,
  selectEmployeeDashboard,
} from '../features/dashboard/dashboardSlice';
import { selectCurrentUser } from '../features/auth/authSlice';
import StatCard from '../components/StatCard';
import ErrorBanner from '../components/ErrorBanner';
import LeaveTable from '../components/LeaveTable';
import LeaveDetailModal from '../components/LeaveDetailModal';
import { CardSkeleton, TableSkeleton } from '../components/LoadingSkeleton';

export default function EmployeeDashboardPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const data = useSelector(selectEmployeeDashboard);
  const loading = useSelector(selectDashboardLoading);
  const error = useSelector(selectDashboardError);
  const [selectedRequest, setSelectedRequest] = useState(null);

  useEffect(() => {
    dispatch(fetchEmployeeDashboard());
  }, [dispatch]);

  const chartData = (data?.balances || []).map((b) => ({
    name: b.leave_type_name || 'Leave',
    Used: b.used_days,
    Remaining: b.remaining_days,
  }));

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">
            Welcome back, {user?.full_name?.split(' ')[0]}
          </h2>
          <p className="text-sm text-[#64748B]">
            Here is your leave balance and request summary for {data?.year || new Date().getFullYear()}.
          </p>
        </div>
        <Link
          to="/employee/apply"
          className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] transition-colors"
        >
          <CalendarPlus className="h-4 w-4" />
          Apply for Leave
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={() => dispatch(fetchEmployeeDashboard())} />

      {/* KPI Cards */}
      {loading && !data ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Available Leave"
            value={`${data?.total_available_days ?? 0} days`}
            subtitle={`${data?.total_used_days ?? 0} used of ${data?.total_allocated_days ?? 0} allocated`}
            icon={Wallet}
            accent="indigo"
          />
          <StatCard
            title="Approved Requests"
            value={data?.approved_requests ?? 0}
            subtitle="Deducted from annual balance"
            icon={CalendarCheck}
            accent="emerald"
          />
          <StatCard
            title="Pending Requests"
            value={data?.pending_requests ?? 0}
            subtitle="Awaiting manager review"
            icon={CalendarClock}
            accent="amber"
          />
          <StatCard
            title="Rejected Requests"
            value={data?.rejected_requests ?? 0}
            subtitle="No balance deducted"
            icon={CalendarX}
            accent="red"
          />
        </div>
      )}

      {/* Charts & Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">Leave Balance Breakdown</h3>
              <p className="text-xs text-[#64748B]">Used vs remaining days by leave type</p>
            </div>
            <Link
              to="/employee/balances"
              className="text-xs font-semibold text-[#4F46E5] hover:underline"
            >
              View details
            </Link>
          </div>
          {chartData.length ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Remaining" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Used" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-[#64748B]">
              No leave balance records allocated yet.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#0F172A]">Remaining Allowance</h3>
          <p className="text-xs text-[#64748B]">Available days per category</p>
          <div className="mt-5 space-y-4">
            {(data?.balances || []).map((b) => {
              const pct = b.allocated_days > 0 ? Math.min(100, (b.remaining_days / b.allocated_days) * 100) : 0;
              return (
                <div key={b.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#0F172A]">{b.leave_type_name}</span>
                    <span className="text-xs font-semibold text-[#4F46E5]">
                      {b.remaining_days} / {b.allocated_days} days
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#4F46E5] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {!data?.balances?.length && (
              <p className="text-sm text-[#64748B]">No leave balances found.</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Requests */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-[#0F172A]">Recent Leave Requests</h3>
          <Link
            to="/employee/requests"
            className="text-xs font-semibold text-[#4F46E5] hover:underline"
          >
            View all
          </Link>
        </div>
        {loading && !data ? (
          <TableSkeleton rows={4} />
        ) : (
          <LeaveTable
            items={data?.recent_requests || []}
            currentUserId={user?.id}
            onView={setSelectedRequest}
            emptyTitle="No leave requests yet"
            emptyDescription="Submit your first leave request using the Apply for Leave button."
          />
        )}
      </div>

      <LeaveDetailModal
        isOpen={Boolean(selectedRequest)}
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
      />
    </div>
  );
}
