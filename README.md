# Paper Organizer

Paper Organizer is a production-oriented, local-first research library for managing nested research fields, papers, reusable authors and keywords, comments, and editable mind maps. The interface is English, left-to-right, responsive, and uses a restrained neutral palette. All data remains in a local SQLite database; no account, cloud service, AI API, or permanent internet connection is required after installation.

## Desktop installation

The desktop edition opens the current Paper Organizer workspace in its own window. It includes the web interface, local server, SQLite and PDF text extraction. Users can run the packaged app without installing Docker, Node.js or Poppler.

Download from the [latest desktop release](https://github.com/HaniehGRN/PaperOrganizer/releases/latest).

| Platform | Download | Install |
| --- | --- | --- |
| Windows x64 | [.exe](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Windows-x64.exe) | Run the installer and open Paper Organizer from Start. |
| macOS Apple Silicon | [.dmg](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-macOS-arm64.dmg) | Open the image and drag Paper Organizer into Applications. |
| macOS Intel | [.dmg](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-macOS-x64.dmg) | Open the image and drag Paper Organizer into Applications. |
| Linux x64 | [AppImage](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-x64.AppImage) · [.deb](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-x64.deb) | Make the AppImage executable or install the Debian package. |
| Linux ARM64 | [AppImage](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-arm64.AppImage) · [.deb](https://github.com/HaniehGRN/PaperOrganizer/releases/latest/download/Paper-Organizer-Linux-arm64.deb) | Make the AppImage executable or install the Debian package. |

The app keeps the database, including attached PDFs, in the Paper Organizer folder inside your operating system’s user application data directory. It applies database migrations on startup. To move records from a web installation, use **Backup & Restore**. JSON backups exclude PDF attachments.

To build an installer for the current machine, use Node.js 24 and run:

```bash
npm ci
npm run desktop:package
```

Installers are written to `release/desktop/`. Use **Actions → Desktop installers → Run workflow** on GitHub to build all supported targets. The workflow tests the app on each platform and puts the installers in the run’s artifacts. Push a version tag matching `package.json` (such as `v1.1.6`) to publish the installers to Releases after all platform builds pass. For signed distribution, set the signing secrets referenced in the workflow. macOS notarization uses the configured Apple account and Developer ID signing credentials.

Open **Menu → Zotero → Connect with an API key** in the desktop app. The app verifies the key, finds your Zotero account, and starts the first sync. Advanced settings for automatic OAuth authorization can be placed in `zotero.env` next to `library.db`, with the registered loopback callback `http://127.0.0.1:3001/api/zotero/callback`.

## Quick start with Docker

With Docker running and Docker Compose installed, run this from the project directory:

```bash
docker compose up
```

Open [Paper Organizer](http://localhost:3001) after startup. On the first run, Compose builds the image and the container applies the SQLite migrations automatically. Your library is stored in the `paper-organizer-data` Docker volume and persists across container restarts.

## Add a paper from PDF

In **Add Paper**, choose a PDF up to 7 MB. PaperOrganizer reads the text, first-page layout, and metadata locally. It previews the title, authors, abstract, results, limitations, and future work when identifiable. Empty fields in the form are filled automatically after extraction. Review and edit before saving. Use **Add a field** to include optional sections. Extracted content for an optional section is filled when you add it. Research fields contain source excerpts. Missing information requires manual entry. The attachment is saved with the article. Scanned PDFs can be attached, but extraction requires a text layer.

Attached PDFs are stored in SQLite. Keep a copy of the SQLite database to preserve PDFs because JSON backups contain article records without the attached files.

## Research mind map

Open a map in **All Papers**, or choose **New mind map** from the library or collection actions. Add local or synced Zotero papers by title, then add notes with your explanations. Drag between node handles to connect them and select a connection to name its relationship. Select a paper node and choose **Open paper** to return to its record.

Each research map saves locally and is included in JSON backups. You can also export the map on its own as JSON or PNG.

Open a project from the combined list of folders, mind maps, and papers, or from its collection in the sidebar. The editor opens in the current view. Use **Manage project collections** to place a project in one or more local or synced Zotero collections. Creating a map from a selected collection places it there automatically. Project placements are saved in PaperOrganizer and included in JSON backups.

Paper nodes show authors, DOI, and date added when available. Select a paper node to see its summary, keywords, and bibliographic details. If there is no summary, the available abstract is shown.

## Recently added and reports

**Recently added** groups papers by calendar day in your time zone. Choose a day in the timeline to jump to that day's papers. PaperOrganizer uses the local creation date for local papers and the original Zotero date for synced papers, including papers you have already opened in PaperOrganizer.

Open **Reports**, select the papers to include, and choose the table columns. Reports support local and synced Zotero papers, including any custom fields on the selected records. Preview the table and use **Download CSV** to open it in a spreadsheet app.

## Paper collections

Open **All Papers** to browse the collection tree. Create and manage local collections from the library and collection actions, then use the folder action next to a paper to assign it to one or more local collections. A collection shows its direct subfolders, papers, and mind maps. When you add a new paper while viewing a local collection, the form preselects that collection.

Select a paper in the sidebar tree or collection contents to open it in the library. Choose **Full page** to open the standalone article view.

After **Sync from Zotero**, the sidebar also shows your Zotero collections with their original nesting and memberships. Manage those collections in Zotero, then sync again to see the changes in PaperOrganizer.

## Zotero sync

Open **Menu → Zotero** and use [Create key in Zotero](https://www.zotero.org/settings/keys/new). Give the key read access to your personal library, paste it into PaperOrganizer, and choose **Connect and sync**. PaperOrganizer verifies the key and extracts your account ID before saving the connection. Each installation keeps one active account. You can replace the key in PaperOrganizer or revoke it in Zotero’s account settings.

Administrators can optionally set `ZOTERO_USER_ID` and `ZOTERO_API_KEY` as a default connection. To enable **Authorize in Zotero**, register a client in [Zotero OAuth Applications](https://www.zotero.org/oauth/apps) and set `ZOTERO_CLIENT_KEY` and `ZOTERO_CLIENT_SECRET`. The default web callback is `http://localhost:3001/api/zotero/callback`. Use `ZOTERO_CALLBACK_URL` for another registered origin.

Sync refreshes bibliographic records from your personal library. Opening a Zotero paper creates a persistent workspace with the same sections, editor, PDF attachment, mind map, comments, and JSON tools as local papers. A Zotero badge identifies its source. Edits are saved locally. Sync updates source fields that still match their previous Zotero values and preserves locally changed fields. Records removed in Zotero disappear from this view on the next successful sync. The Zotero section and the editable local library are separate. Attachments, notes, and group libraries are outside this sync. Opened Zotero workspaces are included in JSON backups. The synced collection snapshot can be downloaded again. PDF attachments require a SQLite backup.

## Features

- Unlimited research-field nesting with add, edit, move, accessible reorder controls, safe deletion, and cycle prevention
- Paper CRUD with an exact Date, a flexible Publication Date label (for example `May 2025`), Record Type, structured research sections, ordered custom fields, multi-category assignment, authors, keywords, status, priority, filters, and sorting
- Unified library workspace with URL-backed collections, mind map projects, paper search, filters, and sorting
- Dedicated Search for paper records, including synced Zotero papers, and matches in collections, authors, keywords, and comments
- Stable paper routes at `/articles/:id`
- React Flow mind maps with optional node fields, custom reusable types, sanitized rich text, full auto-sized content, connections, drag positioning, zoom/pan, undo/redo, and JSON import/export
- Preview-first article JSON import with field selection, conflict controls, unknown-field mapping, and matching article JSON export
- Threaded comments with editing, deletion, search, one-level replies, and optional node links
- Grouped, bookmarkable search across categories, paper metadata, structured sections, custom fields, authors, keywords, and comments
- Article sections stay open when they have content. Add missing sections from the article page.
- Versioned JSON backup with v1 compatibility, custom fields, full preflight validation, confirmation, and transactional restore
- Realistic English seed library and automated service tests

## Stack and architecture

React 18, TypeScript, Vite, React Router, React Flow, Express 5, Prisma 6, SQLite, Zod, Vitest, and plain token-driven CSS. The requested Tailwind visual goals are implemented through a compact CSS token system rather than Tailwind because the project needed a single-purpose neutral design system and no pre-existing component library was present. Frontend and backend share Zod schemas and strict TypeScript configuration.

The backend is organized into routes, services, database access, schemas, and centralized errors. Multi-relationship paper writes and restores use Prisma transactions. Category deletion supports moving children to the parent or explicitly deleting the branch while preserving papers. Paper-owned custom fields, comments, and mind-map data cascade on paper deletion; node-linked comments become unlinked if their node is removed.

## Migration and backward compatibility

The migrations preserve every existing record. The legacy `shortTitle` and `venue` columns remain as compatibility data, and existing `personalSummary` values are preserved in backups. Existing venue values are copied into `recordType`. A known `publicationDate` remains the exact Date; `publicationDateText` supports human-readable values such as `May 2025`. Records with only a legacy year display that year explicitly without inventing a month or day. Mind-map node title and type columns are nullable, and old plain-text node content is converted safely when rendered.

## Prerequisites

- Node.js 22.13 or newer. Use Node.js 24 to build desktop installers.
- npm 10 or newer

## Install and run

```bash
cp .env.example .env
npm install
npm run db:migrate -- --name init
npm run db:seed
npm run dev
```

Open `http://localhost:5173`. The root command starts Vite and the API together. The API listens on port 3001 and Vite proxies `/api` during development.

Environment variables:

- `DATABASE_URL`: Prisma SQLite URL; default `file:./dev.db`, resolved relative to `prisma/schema.prisma`
- `PORT`: production/API port, default `3001`
- `VITE_API_URL`: browser API base, normally `/api`

The physical development database is `prisma/dev.db`. Database files and `.env` are excluded from Git.

## Database commands

```bash
npm run db:migrate -- --name descriptive_name
npm run db:deploy
npm run db:seed
npm run db:reset
```

Seed is intentionally repeatable and replaces local data. Do not run it against a library you want to keep; export a backup first.

## Verification and production

```bash
npm run typecheck
npm run lint
npm test
npm run build
NODE_ENV=production npm start
```

The production server hosts both the API and `dist/client` on `http://localhost:3001`.

## Mind-map JSON import format

In a paper's **Mind map** section, choose **JSON format** to view this specification and download a ready-to-edit example. Choose **Import JSON** after saving the file with a `.json` extension.

```json
{
  "version": 1,
  "nodes": [
    {
      "id": "main-topic",
      "nodeType": "MAIN_TOPIC",
      "title": "Main topic",
      "content": "Optional details about the central topic",
      "positionX": 350,
      "positionY": 60,
      "styleVariant": "ROOT"
    },
    {
      "id": "key-idea",
      "nodeType": "KEY_IDEA",
      "title": "Key idea",
      "content": "A supporting explanation",
      "positionX": 350,
      "positionY": 240,
      "styleVariant": "STANDARD"
    }
  ],
  "edges": [
    {
      "id": "edge-1",
      "sourceNodeId": "main-topic",
      "targetNodeId": "key-idea",
      "edgeType": "SMOOTHSTEP"
    }
  ]
}
```

Each node needs a unique string `id`; positions are finite numbers. `title`, `nodeType`, and `content` are optional and may be empty or `null`. Type can be one of `MAIN_TOPIC`, `KEY_IDEA`, `METHOD`, `FINDING`, `CONCLUSION`, `LIMITATION`, and `QUESTION`, or any custom text value. Content accepts sanitized HTML containing paragraphs, bold text, line breaks, and nested bullet lists. Plain text remains supported. Valid `styleVariant` values are `ROOT` and `STANDARD`. Each edge must refer to two nodes included in the file; valid `edgeType` values are `SMOOTHSTEP`, `STRAIGHT`, and `BEZIER`. Files may contain up to 500 nodes and 1,000 edges.

Standard React Flow JSON is also accepted. Use node `position: { "x": 0, "y": 0 }` and `data: { "title": "...", "content": "...", "nodeType": "...", "styleVariant": "..." }`; use edge `source` and `target` fields. Missing positions receive an automatic grid position. The import is validated before the current map is replaced.

## Article JSON import and export

On a paper page, choose **Import Article from JSON** to select a local `.json` file (maximum 1 MB) or paste JSON. Nothing is written until parsing, preview, field selection, conflict choices, and explicit confirmation are complete. Scalar fields can be kept or replaced; authors, keywords, and categories can be kept, replaced, or merged without case-insensitive duplicates; custom fields can be merged by name. Unknown fields are shown and can be ignored or named and imported as custom fields. Invalid fields are skipped with an explanation. The final update uses one database transaction.

Choose **Export Article as JSON** for the canonical version 1 format. The exported file can be imported back into Paper Organizer. See [the complete example](docs/article-import-example.json). Canonical article keys are `title`, `authors`, `recordType`, `date`, `publicationDate`, `doi`, `url`, `abstract`, `keywords`, `categories`, `readingStatus`, `priority`, `notes`, `scope`, `keyClaims`, `limitations`, `futureWork`, `interestingToMe`, and `customFields`. Matching is case-insensitive and ignores spaces, hyphens, and underscores, so aliases such as `future_work`, `Future Work`, and `futureWorks` are accepted.

Dates accept `YYYY-MM-DD` or a legacy year-only `YYYY`; a year-only import remains year-only. Authors may be strings or objects containing `name`. Categories may be IDs or unambiguous names. Missing keys never clear data. Selected `null`, empty strings, and empty arrays are displayed as explicit clears before confirmation. Files remain local and are never sent to an external service.

## Backup and restore

Open **Backup & Restore** from the navigation menu. Export downloads a version 2 JSON snapshot including custom fields and all new article data. Restore accepts both version 1 and version 2 files, validates the entire file, and shows record counts. After explicit confirmation, replacement runs in one SQLite transaction; any failure rolls back the full restore.

## Project structure

```text
prisma/              schema, migrations, and realistic seed data
desktop/             Electron entry point, windows, SQLite startup, and packaging checks
src/client/          React interface, routes, and shared UI
src/client/pages/library/  Catalog loading, URL navigation, and the collection tree
src/client/components/zotero/  Zotero setup, sync state, and cached library view
src/server/          Express application, routes, services, errors, Prisma client
src/server/routes/articles/  Attachments, comments, research sections, and collection membership
src/server/services/zotero/  API transport, account validation, OAuth, and snapshots
src/shared/          shared Zod validation and TypeScript contracts
src/test/            test environment setup
```

## Data model

`ResearchField` self-references through `parentId`. `ArticleField`, `ArticleAuthor`, and `ArticleKeyword` normalize many-to-many assignments; `ArticleAuthor.displayOrder` preserves author order. `ArticleCustomField` stores ordered per-paper names and multiline content. `MindMapNode` stores exact position and style and `MindMapEdge` validates paper-owned endpoints. `Comment` self-references for replies and can optionally reference a map node. Unique constraints prevent duplicate author and keyword names, DOI values, custom-field positions, and relationship assignments.

## Common problems

- **Prisma cannot find the database:** copy `.env.example` to `.env`, then run the migration command.
- **Port already in use:** change `PORT`; if changing the development API port, update the Vite proxy in `vite.config.ts` too.
- **Prisma client is stale:** run `npx prisma generate` after schema changes.
- **Restore rejected:** version 1 and version 2 Paper Organizer JSON exports are accepted. Do not edit exported IDs or relationships.
- **Map says “Save failed”:** the unsaved browser state remains visible. Restore API connectivity and use the save button to retry.

Article pages fill available empty research sections from their attached PDF. Each section has an Add information or Edit section action. Personal notes and unsupported claims need manual entry. Use Edit to attach or replace a PDF.
