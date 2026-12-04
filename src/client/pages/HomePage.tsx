import { Navigate, useLocation } from 'react-router-dom';

export function HomePage() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '/papers', search, hash }} replace />;
}
