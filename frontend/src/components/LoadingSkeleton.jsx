export function CardSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-24 rounded bg-slate-200" />
            <div className="h-10 w-10 rounded-lg bg-slate-200" />
          </div>
          <div className="mt-3 h-7 w-16 rounded bg-slate-200" />
          <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden animate-pulse">
      <div className="h-11 bg-slate-50 border-b border-slate-200" />
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center gap-4 px-5 py-4">
            <div className="h-4 w-1/4 rounded bg-slate-200" />
            <div className="h-4 w-1/5 rounded bg-slate-100" />
            <div className="h-4 w-1/6 rounded bg-slate-100" />
            <div className="h-5 w-16 rounded-full bg-slate-200 ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FullPageLoader({ label = 'Loading LeaveFlow...' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-slate-200 border-t-[#4F46E5]" />
      <p className="text-sm font-medium text-[#64748B]">{label}</p>
    </div>
  );
}
