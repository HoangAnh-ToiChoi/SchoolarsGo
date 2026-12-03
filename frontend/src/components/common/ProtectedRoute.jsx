import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import { selectAuthLoading, selectIsAuthenticated } from '~/store/slices/authSlice';
import PageLoader from '~/components/common/pageLoader';
import { buildLoginPath } from '~/utils/session';

const ProtectedRoute = ({ children }) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isLoading = useSelector(selectAuthLoading);
  const location = useLocation();

  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) {
    return <Navigate to={buildLoginPath(location.pathname, location.search, location.hash)} replace />;
  }

  return children;
};

export default ProtectedRoute;
