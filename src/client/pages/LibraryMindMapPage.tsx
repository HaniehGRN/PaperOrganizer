import { ArrowLeft } from 'lucide-react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { MindMapWorkspace } from '../components/MindMapWorkspace';

export function LibraryMindMapPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const papersSearch = typeof state?.papersSearch === 'string' && state.papersSearch.startsWith('?') ? state.papersSearch : '';
  if (!id) return <Navigate to="/papers" replace />;
  return <div>
    <AppHeader />
    <main className="standard-page library-map-page">
      <Link className="back-link" to={`/papers${papersSearch}`}><ArrowLeft size={17} /> Back to library</Link>
      <MindMapWorkspace key={id} id={id} />
    </main>
  </div>;
}
