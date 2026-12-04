# Paper Organizer agent guide

Paper Organizer is a local-first research library with a React and TypeScript frontend, an Express API, Prisma with SQLite, and an Electron desktop shell. The desktop app uses the same frontend and API as the web app.

## Find the code

| Area | Entry points |
| --- | --- |
| App routes and navigation | `src/client/main.tsx`, `src/client/components/AppHeader.tsx` |
| Library and collections | `src/client/pages/AllPapersPage.tsx`, `src/client/pages/library/`, `src/server/services/paperCatalog.ts` |
| Papers and reports | `src/client/pages/ArticlePage.tsx`, `src/client/pages/RecentlyAddedPage.tsx`, `src/client/pages/PaperReportsPage.tsx`, `src/server/routes/articles/`, `src/server/services/paperDetails.ts` |
| Mind maps | `src/client/components/MindMap.tsx`, `src/client/components/MindMapWorkspace.tsx`, `src/shared/libraryMindMap.ts` |
| Zotero | `src/client/components/zotero/`, `src/server/routes/zotero.ts`, `src/server/services/zotero/` |
| Data and desktop startup | `prisma/schema.prisma`, `prisma/migrations/`, `desktop/main.mjs`, `desktop/runtime.mjs`, `electron-builder.yml` |

## Develop and verify

- Use `npm ci` to install dependencies. `.env.example` documents local web settings. Vite serves port 5173 and proxies `/api` to the Express server on port 3001.
- Run `npm run dev` for web development. Run `npm run typecheck`, `npm run lint`, and relevant existing checks after edits. Use `npm run build` for a web build and `npm run desktop:build` for the desktop runtime.
- See the desktop installation section in `README.md` for packaging commands. Installers are generated in `release/desktop/` and excluded from Git. The `Desktop installers` GitHub workflow builds the native targets.

## Project conventions

- Keep pages focused on presentation and routing. Put reusable data logic in services and maintain shared API types and Zod schemas in `src/shared/`.
- Use CSS tokens from `src/client/workspace.css` and existing UI patterns. Check narrow desktop windows and realistic records with long titles and author lists. In grid or flex layouts, let the text column shrink so metadata stays within the page.
- Preserve existing SQLite records and backup compatibility when changing data shapes. The desktop app migrates the database in its user data directory on startup. Use a disposable database for development that needs seeded or reset data.
- Use the unified paper catalog for views that include both local and Zotero papers. Keep Zotero references bound to their account and preserve Zotero's original added date when a paper gets a local workspace. Keep API keys server-side.
- Keep changes scoped to the task. Use short comments for behavior a reader could easily miss, such as compatibility, persistence, or layout constraints.
