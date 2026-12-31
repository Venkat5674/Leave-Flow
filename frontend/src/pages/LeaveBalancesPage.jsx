import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Wallet } from 'lucide-react';
import {
  fetchMyBalances,
  selectLeavesError,
  selectLeavesLoading,
  selectMyBalances,
} from '../features/leaves/leaveSlice';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import { CardSkeleton } from '../components/LoadingSkeleton';
import { formatDate } from '../utils/dateUtils';

export default function LeaveBalancesPage() {
  const dispatch = useDispatch();
  const balances = useSelector(selectMyBalances);
  const loading = useSelector(selectLeavesLoading);
  const error = useSelector(selectLeavesError);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  useEffect(() => {
    dispatch(fetchMyBalances(year));
  }, [dispatch, year]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Leave Balances</h2>
          <p className="text-sm text-[#64748B]">
            Detailed annual leave entitlements, usage, and remaining days.
          </p>
        </div>
        <select
          aria-label="Select year"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#0F172A]"
        >
          {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <ErrorBanner message={error} onRetry={() => dispatch(fetchMyBalances(year))} />

      {loading ? (
        <CardSkeleton count={3} />
      ) : !balances.length ? (
        <EmptyState
          icon={Wallet}
          title={`No leave balances allocated for ${year}`}
          description="Contact your HR administrator to allocate your annual leave entitlements."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {balances.map((b) => {
              const usedPct =
                b.allocated_days > 0 ? Math.min(100, Math.round((b.used_days / b.allocated_days) * 100)) : 0;
              return (
                <div
                  key={b.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-[#0F172A]">{b.leave_type_name}</h3>
                      <p className="text-xs text-[#64748B]">Year {b.year}</p>
                    </div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5]">
                      {b.remaining_days} left
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-xs text-[#64748B]">Allocated</p>
                      <p className="mt-0.5 text-lg font-bold text-[#0F172A]">{b.allocated_days}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#64748B]">Used</p>
                      <p className="mt-0.5 text-lg font-bold text-[#D97706]">{b.used_days}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#64748B]">Remaining</p>
                      <p className="mt-0.5 text-lg font-bold text-[#16A34A]">{b.remaining_days}</p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-[#64748B]">
                      <span>Utilisation</span>
                      <span className="font-medium text-[#0F172A]">{usedPct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4F46E5]"
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Leave Type</th>
                  <th className="px-5 py-3">Allocated</th>
                  <th className="px-5 py-3">Used</th>
                  <th className="px-5 py-3">Remaining</th>
                  <th className="px-5 py-3">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {balances.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-[#0F172A]">{b.leave_type_name}</td>
                    <td className="px-5 py-3.5 text-slate-700">{b.allocated_days} days</td>
                    <td className="px-5 py-3.5 text-slate-700">{b.used_days} days</td>
                    <td className="px-5 py-3.5 font-semibold text-[#16A34A]">{b.remaining_days} days</td>
                    <td className="px-5 py-3.5 text-[#64748B]">{formatDate(b.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
