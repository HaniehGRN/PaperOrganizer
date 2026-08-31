# Paper Organizer

Paper Organizer is a production-oriented, local-first research library for managing nested research fields, papers, reusable authors and keywords, comments, and editable mind maps. The interface is English, left-to-right, responsive, and uses a restrained neutral palette. All data remains in a local SQLite database; no account, cloud service, AI API, or permanent internet connection is required after installation.

## Features

- Unlimited research-field nesting with add, edit, move, accessible reorder controls, safe deletion, and cycle prevention
- Paper CRUD with an exact Date, a flexible Publication Date label (for example `May 2025`), Record Type, structured research sections, ordered custom fields, multi-category assignment, authors, keywords, status, priority, filters, and sorting
- Root-category overview and URL-backed category workspace with direct subcategories on the left and directly assigned papers on the right
- Compact navigation menu with dedicated All Papers, Search, and Backup & Restore routes
- Stable paper routes at `/articles/:id`
- React Flow mind maps with nodes, connections, drag positioning, zoom/pan, fit view, selection, full screen, undo/redo, auto-layout, debounced persistence, retry state, and JSON import/export
- Threaded comments with editing, deletion, search, one-level replies, and optional node links
- Grouped, bookmarkable search across categories, paper metadata, structured sections, custom fields, authors, keywords, and comments
- Accessible collapsible Abstract, Scope, Key Claims, Limitations, Future Work, Interesting to Me, and Mind Map sections
- Versioned JSON backup with v1 compatibility, custom fields, full preflight validation, confirmation, and transactional restore
- Realistic English seed library and automated service tests

## Stack and architecture

React 18, TypeScript, Vite, React Router, React Flow, Express 5, Prisma 6, SQLite, Zod, Vitest, and plain token-driven CSS. The requested Tailwind visual goals are implemented through a compact CSS token system rather than Tailwind because the project needed a single-purpose neutral design system and no pre-existing component library was present. Frontend and backend share Zod schemas and strict TypeScript configuration.

The backend is organized into routes, services, database access, schemas, and centralized errors. Multi-relationship paper writes and restores use Prisma transactions. Category deletion supports moving children to the parent or explicitly deleting the branch while preserving papers. Paper-owned custom fields, comments, and mind-map data cascade on paper deletion; node-linked comments become unlinked if their node is removed.

## Migration and backward compatibility

The migrations are additive and preserve every existing record. The legacy `shortTitle`, `venue`, `publicationYear`, and `personalSummary` columns remain in SQLite as deprecated compatibility data but are removed from normal article API and UI contracts. Existing venue values are copied into `recordType`. A known `publicationDate` remains the exact Date; `publicationDateText` supports human-readable values such as `May 2025`. Records with only a legacy year display that year explicitly without inventing a month or day. New structured sections default to empty, and the normalized `ArticleCustomField` table is added without modifying existing relationships, comments, or mind maps.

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

Each node needs a unique string `id` and a non-empty `title`. Positions are finite numbers. Valid `nodeType` values are `MAIN_TOPIC`, `KEY_IDEA`, `METHOD`, `FINDING`, `CONCLUSION`, `LIMITATION`, and `QUESTION`. Valid `styleVariant` values are `ROOT` and `STANDARD`. Each edge must refer to two nodes included in the file; valid `edgeType` values are `SMOOTHSTEP`, `STRAIGHT`, and `BEZIER`. `content`, `width`, and `height` are optional. Files may contain up to 500 nodes and 1,000 edges.

Standard React Flow JSON is also accepted. Use node `position: { "x": 0, "y": 0 }` and `data: { "title": "...", "content": "...", "nodeType": "...", "styleVariant": "..." }`; use edge `source` and `target` fields. Missing positions receive an automatic grid position. The import is validated before the current map is replaced.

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
