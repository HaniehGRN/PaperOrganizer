import { AppHeader } from '../components/AppHeader';
import { ZoteroLibrary } from '../components/ZoteroLibrary';

export function ZoteroPage() {
  return <div>
    <AppHeader />
    <main className="standard-page settings-page"><ZoteroLibrary /></main>
  </div>;
}
