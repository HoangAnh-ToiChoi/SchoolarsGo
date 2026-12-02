import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import { selectAuthLoading, selectIsAuthenticated } from '~/store/slices/authSlice';
import PageLoader from '~/components/common/pageLoader';
import { ROUTES } from '~/utils/routes';

const ProtectedRoute = ({ children }) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isLoading = useSelector(selectAuthLoading);
  const location = useLocation();

  if (isLoading) return <PageLoader />;

  if (!isAuthenticated) {
    return <Navigate to={`${ROUTES.login}?redirect=${encodeURIComponent(`${location.pathname}${location.search}${location.hash}`)}`} replace />;
  }

  return children;
};

export default ProtectedRoute;
