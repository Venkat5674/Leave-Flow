# LeaveFlow — Resume Bullet Points

Three concise, ATS-friendly bullet points based strictly on implemented functionality:

- **Engineered LeaveFlow**, a full-stack employee leave management application using **FastAPI, PyMongo, MongoDB Atlas, React, Redux Toolkit, and Tailwind CSS**, implementing role-based workflows for Employees, Managers, and HR Administrators with interactive Swagger documentation.
- **Built transactional leave approval and balance-management APIs** using MongoDB multi-document transactions, conditional `find_one_and_update` transitions, compound unique indexing, O(1) weekday duration calculation, and inclusive date-overlap detection to prevent duplicate deductions and conflicting requests.
- **Implemented secure authentication and state management** featuring bcrypt password hashing, HttpOnly JWT cookie sessions with double-submit CSRF protection, backend RBAC/IDOR checks, four Redux Toolkit slices with async thunks, and Recharts dashboards for real-time balance and utilisation tracking.
