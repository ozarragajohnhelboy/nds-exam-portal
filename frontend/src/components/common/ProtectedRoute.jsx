import { Navigate, Outlet, useLocation } from 'react-router-dom';

const ProtectedRoute = ({ user, allowedRoles, children }) => {
  const location = useLocation();

  // 1. If no user is logged in, redirect to login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 2. Role-based check
  // If no specific roles are required (just login), allow access
  // Otherwise, check if the user's role is in the allowed list
  const hasAccess = !allowedRoles || allowedRoles.includes(user.role);

  if (!hasAccess) {
    // Redirect to a safe home base if they try to access something forbidden
    return <Navigate to="/unauthorized" replace />;
  }

  // 3. Render logic
  // If used as a wrapper: return children
  // If used as a Layout component: return <Outlet />
  return children ? children : <Outlet />;
};

export default ProtectedRoute;