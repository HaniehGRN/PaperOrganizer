import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AllPapersPage } from './pages/AllPapersPage';
import { ArticlePage } from './pages/ArticlePage';
import { HomePage } from './pages/HomePage';
import { LibraryMindMapPage } from './pages/LibraryMindMapPage';
import { PaperReportsPage } from './pages/PaperReportsPage';
import { RecentlyAddedPage } from './pages/RecentlyAddedPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { ZoteroArticlePage } from './pages/ZoteroArticlePage';
import { ZoteroPage } from './pages/ZoteroPage';
import './styles.css';
import './workspace.css';
import './paper-tools.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/papers" element={<AllPapersPage />} />
        <Route path="/articles/:id" element={<ArticlePage />} />
        <Route path="/added" element={<RecentlyAddedPage />} />
        <Route path="/reports" element={<PaperReportsPage />} />
        <Route path="/mind-map" element={<LibraryMindMapPage />} />
        <Route path="/mind-map/:id" element={<LibraryMindMapPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/zotero" element={<ZoteroPage />} />
        <Route path="/zotero/items/:key" element={<ZoteroArticlePage />} />
        <Route path="/backup" element={<SettingsPage />} />
        <Route path="/settings" element={<Navigate to="/backup" replace />} />
        <Route path="*" element={<div className="center-state">Page not found. <a href="/">Return home</a></div>} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
