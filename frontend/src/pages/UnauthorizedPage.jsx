import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../features/auth/authSlice';
import { getDefaultRouteForRole } from '../utils/formatters';

export default function UnauthorizedPage() {
  const user = useSelector(selectCurrentUser);
  const backPath = user ? getDefaultRouteForRole(user.role) : '/login';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-2xl font-bold text-[#0F172A]">Access Restricted</h1>
      <p className="mt-2 max-w-md text-sm text-[#64748B]">
        Your current role does not have permission to view this page. Contact HR if you believe this
        is an error.
      </p>
      <Link
        to={backPath}
        className="mt-6 rounded-lg bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] transition-colors"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
