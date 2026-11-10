import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/auth';
import { Screen, Spinner } from '../../ui-kit';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Screen centered>
        <Spinner label="Loading your account" />
      </Screen>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
