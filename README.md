# Paper Organizer

Paper Organizer is a production-oriented, local-first research library for managing nested research fields, papers, reusable authors and keywords, comments, and editable mind maps. The interface is English, left-to-right, responsive, and uses a restrained neutral palette. All data remains in a local SQLite database; no account, cloud service, AI API, or permanent internet connection is required after installation.

## Features

- Unlimited research-field nesting with add, edit, move, accessible reorder controls, safe deletion, and cycle prevention
- Paper CRUD with an exact Date, a flexible Publication Date label (for example `May 2025`), Record Type, structured research sections, ordered custom fields, multi-category assignment, authors, keywords, status, priority, filters, and sorting
- Root-category overview and URL-backed category workspace with direct subcategories on the left and directly assigned papers on the right
- Compact navigation menu with dedicated All Papers, Search, and Backup & Restore routes
- Stable paper routes at `/articles/:id`
- React Flow mind maps with optional node fields, custom reusable types, sanitized rich text, full auto-sized content, connections, drag positioning, zoom/pan, undo/redo, and JSON import/export
- Preview-first article JSON import with field selection, conflict controls, unknown-field mapping, and matching article JSON export
- Threaded comments with editing, deletion, search, one-level replies, and optional node links
- Grouped, bookmarkable search across categories, paper metadata, structured sections, custom fields, authors, keywords, and comments
- Accessible collapsible Abstract, Scope, Key Claims, Limitations, Future Work, Interesting to Me, and Mind Map sections
- Versioned JSON backup with v1 compatibility, custom fields, full preflight validation, confirmation, and transactional restore
- Realistic English seed library and automated service tests

## Stack and architecture

React 18, TypeScript, Vite, React Router, React Flow, Express 5, Prisma 6, SQLite, Zod, Vitest, and plain token-driven CSS. The requested Tailwind visual goals are implemented through a compact CSS token system rather than Tailwind because the project needed a single-purpose neutral design system and no pre-existing component library was present. Frontend and backend share Zod schemas and strict TypeScript configuration.

The backend is organized into routes, services, database access, schemas, and centralized errors. Multi-relationship paper writes and restores use Prisma transactions. Category deletion supports moving children to the parent or explicitly deleting the branch while preserving papers. Paper-owned custom fields, comments, and mind-map data cascade on paper deletion; node-linked comments become unlinked if their node is removed.

## Migration and backward compatibility

The migrations preserve every existing record. The legacy `shortTitle` and `venue` columns remain as compatibility data, while existing `personalSummary` storage is exposed through the canonical `summary` field. Existing venue values are copied into `recordType`. A known `publicationDate` remains the exact Date; `publicationDateText` supports human-readable values such as `May 2025`. Records with only a legacy year display that year explicitly without inventing a month or day. Mind-map node title and type columns are nullable, and old plain-text node content is converted safely when rendered.

## Prerequisites

- Node.js 20 or newer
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

Choose **Export Article as JSON** for the canonical version 1 format. The exported file can be imported back into Paper Organizer. See [the complete example](docs/article-import-example.json). Canonical article keys are `title`, `authors`, `recordType`, `date`, `publicationDate`, `doi`, `url`, `abstract`, `summary`, `keywords`, `categories`, `readingStatus`, `priority`, `notes`, `scope`, `keyClaims`, `limitations`, `futureWork`, `interestingToMe`, and `customFields`. Matching is case-insensitive and ignores spaces, hyphens, and underscores, so aliases such as `future_work`, `Future Work`, and `futureWorks` are accepted.

Dates accept `YYYY-MM-DD` or a legacy year-only `YYYY`; a year-only import remains year-only. Authors may be strings or objects containing `name`. Categories may be IDs or unambiguous names. Missing keys never clear data. Selected `null`, empty strings, and empty arrays are displayed as explicit clears before confirmation. Files remain local and are never sent to an external service.

## Backup and restore

Open **Backup & Restore** from the navigation menu. Export downloads a version 2 JSON snapshot including custom fields and all new article data. Restore accepts both version 1 and version 2 files, validates the entire file, and shows record counts. After explicit confirmation, replacement runs in one SQLite transaction; any failure rolls back the full restore.

## Project structure

```text
prisma/              schema, migrations, and realistic seed data
src/client/          React application, pages, components, API client, styles
src/server/          Express application, routes, services, errors, Prisma client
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
