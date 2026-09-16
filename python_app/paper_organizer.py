#!/usr/bin/env python3
"""Paper Organizer local-first Python application server.

Uses only Python's standard library, stores data in SQLite under Application
Support, serves the bundled React client, and opens it in the default browser.
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import os
import shutil
import signal
import sqlite3
import sys
import threading
import time
import uuid
import webbrowser
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

APP_NAME = "Paper Organizer"
COLOR_TOKENS = {"default", "white", "gray", "slate", "charcoal", "muted-blue", "muted-green", "muted-amber", "muted-rose"}
ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "client"
STARTER_DB = ROOT / "starter.db"


def now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def new_id() -> str:
    return uuid.uuid4().hex


def app_database() -> Path:
    override = os.environ.get("PAPER_ORGANIZER_DB")
    if override:
        target = Path(override).expanduser().resolve()
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            if not STARTER_DB.exists(): raise RuntimeError(f"Bundled starter database is missing: {STARTER_DB}")
            shutil.copy2(STARTER_DB, target)
        return target
    support = Path.home() / "Library" / "Application Support" / APP_NAME
    support.mkdir(parents=True, exist_ok=True)
    target = support / "paper-organizer.db"
    if not target.exists():
        if not STARTER_DB.exists():
            raise RuntimeError(f"Bundled starter database is missing: {STARTER_DB}")
        shutil.copy2(STARTER_DB, target)
    return target


class Store:
    def __init__(self, path: Path):
        self.path = path
        self.lock = threading.RLock()

    def connect(self):
        connection = sqlite3.connect(self.path, timeout=20)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA journal_mode=WAL")
        return connection

    def run(self, sql: str, values=()):
        with self.lock, self.connect() as db:
            return db.execute(sql, values).fetchall()

    @staticmethod
    def dictionaries(rows):
        return [dict(row) for row in rows]

    def fields(self):
        rows = self.run('SELECT f.*, (SELECT COUNT(*) FROM "ArticleField" af WHERE af.fieldId=f.id) articles, (SELECT COUNT(*) FROM "ResearchField" c WHERE c.parentId=f.id) children FROM "ResearchField" f ORDER BY f.parentId, f.displayOrder, f.name')
        return [{**dict(row), "_count": {"articles": row["articles"], "children": row["children"]}} for row in rows]

    def article(self, article_id: str, complete=True):
        rows = self.run('SELECT * FROM "Article" WHERE id=?', (article_id,))
        if not rows:
            return None
        article = dict(rows[0])
        article["summary"] = article.pop("personalSummary", None)
        article.pop("shortTitle", None); article.pop("venue", None)
        article["fields"] = [{"field": dict(row)} for row in self.run('SELECT f.* FROM "ResearchField" f JOIN "ArticleField" af ON af.fieldId=f.id WHERE af.articleId=? ORDER BY f.displayOrder', (article_id,))]
        article["authors"] = [{"displayOrder": row["displayOrder"], "author": {"id": row["id"], "name": row["name"]}} for row in self.run('SELECT a.id,a.name,aa.displayOrder FROM "Author" a JOIN "ArticleAuthor" aa ON aa.authorId=a.id WHERE aa.articleId=? ORDER BY aa.displayOrder', (article_id,))]
        article["keywords"] = [{"keyword": dict(row)} for row in self.run('SELECT k.id,k.name FROM "Keyword" k JOIN "ArticleKeyword" ak ON ak.keywordId=k.id WHERE ak.articleId=? ORDER BY k.name', (article_id,))]
        article["customFields"] = self.dictionaries(self.run('SELECT * FROM "ArticleCustomField" WHERE articleId=? ORDER BY displayOrder', (article_id,)))
        counts = self.run('SELECT (SELECT COUNT(*) FROM "Comment" WHERE articleId=?) comments, (SELECT COUNT(*) FROM "MindMapNode" WHERE articleId=?) nodes', (article_id, article_id))[0]
        article["_count"] = dict(counts)
        if complete:
            article["nodes"] = self.dictionaries(self.run('SELECT * FROM "MindMapNode" WHERE articleId=? ORDER BY createdAt', (article_id,)))
            article["edges"] = self.dictionaries(self.run('SELECT * FROM "MindMapEdge" WHERE articleId=?', (article_id,)))
            comments = self.dictionaries(self.run('SELECT * FROM "Comment" WHERE articleId=? ORDER BY createdAt', (article_id,)))
            titles = {row["id"]: row["title"] for row in article["nodes"]}
            for comment in comments:
                comment["node"] = {"id": comment["nodeId"], "title": titles.get(comment["nodeId"])} if comment.get("nodeId") else None
            article["comments"] = comments
        return article

    def articles(self, query):
        clauses, values = [], []
        if query.get("fieldId"):
            clauses.append('EXISTS(SELECT 1 FROM "ArticleField" af WHERE af.articleId=a.id AND af.fieldId=?)'); values.append(query["fieldId"])
        if query.get("author"):
            clauses.append('EXISTS(SELECT 1 FROM "ArticleAuthor" aa JOIN "Author" au ON au.id=aa.authorId WHERE aa.articleId=a.id AND au.name LIKE ?)'); values.append(f'%{query["author"]}%')
        if query.get("keyword"):
            clauses.append('EXISTS(SELECT 1 FROM "ArticleKeyword" ak JOIN "Keyword" k ON k.id=ak.keywordId WHERE ak.articleId=a.id AND k.name LIKE ?)'); values.append(f'%{query["keyword"]}%')
        if query.get("status"):
            clauses.append('a.readingStatus=?'); values.append(query["status"])
        if query.get("priority") not in (None, ""):
            clauses.append('a.priority=?'); values.append(int(query["priority"]))
        date = query.get("date") or query.get("year")
        if date:
            clauses.append('(a.publicationDate LIKE ? OR CAST(a.publicationYear AS TEXT)=?)'); values.extend([f'{date}%', str(date)[:4]])
        sort = query.get("sort", "updatedAt")
        if sort not in {"title", "publicationDate", "createdAt", "updatedAt"}: sort = "updatedAt"
        direction = "ASC" if query.get("direction") == "asc" else "DESC"
        ids = [row["id"] for row in self.run(f'SELECT a.id FROM "Article" a {"WHERE " + " AND ".join(clauses) if clauses else ""} ORDER BY a.{sort} {direction}', values)]
        return [self.article(article_id, False) for article_id in ids]

    def save_article(self, payload, article_id=None):
        if not str(payload.get("title", "")).strip(): raise ValueError("Title is required.")
        article_id = article_id or new_id(); stamp = now()
        scalar = ["title", "publicationDate", "publicationDateText", "publicationYear", "recordType", "doi", "externalUrl", "localPdfPath", "abstract", "readingStatus", "priority", "generalNotes", "scope", "keyClaims", "limitations", "futureWork", "interestingToMe"]
        with self.lock, self.connect() as db:
            exists = db.execute('SELECT 1 FROM "Article" WHERE id=?', (article_id,)).fetchone()
            values = {key: payload.get(key) for key in scalar}; values["personalSummary"] = payload.get("summary")
            values["readingStatus"] = values["readingStatus"] or "UNREAD"; values["priority"] = int(values["priority"] or 0)
            if exists:
                assignments = ",".join(f'"{key}"=?' for key in values)
                db.execute(f'UPDATE "Article" SET {assignments},updatedAt=? WHERE id=?', (*values.values(), stamp, article_id))
                for table in ("ArticleField", "ArticleAuthor", "ArticleKeyword", "ArticleCustomField"):
                    db.execute(f'DELETE FROM "{table}" WHERE articleId=?', (article_id,))
            else:
                columns = ["id", *values.keys(), "createdAt", "updatedAt"]
                db.execute(f'INSERT INTO "Article" ({",".join(columns)}) VALUES ({",".join("?" for _ in columns)})', (article_id, *values.values(), stamp, stamp))
            for field_id in dict.fromkeys(payload.get("fieldIds", [])):
                db.execute('INSERT INTO "ArticleField"(articleId,fieldId) VALUES (?,?)', (article_id, field_id))
            for order, entry in enumerate(payload.get("authors", [])):
                name = str(entry.get("name", "")).strip(); author_id = entry.get("id")
                if not author_id:
                    row = db.execute('SELECT id FROM "Author" WHERE name=?', (name,)).fetchone(); author_id = row[0] if row else new_id()
                    if not row: db.execute('INSERT INTO "Author"(id,name,createdAt,updatedAt) VALUES (?,?,?,?)', (author_id, name, stamp, stamp))
                db.execute('INSERT INTO "ArticleAuthor"(articleId,authorId,displayOrder) VALUES (?,?,?)', (article_id, author_id, order))
            for entry in payload.get("keywords", []):
                name = str(entry.get("name", "")).strip(); keyword_id = entry.get("id")
                if not keyword_id:
                    row = db.execute('SELECT id FROM "Keyword" WHERE name=?', (name,)).fetchone(); keyword_id = row[0] if row else new_id()
                    if not row: db.execute('INSERT INTO "Keyword"(id,name,createdAt,updatedAt) VALUES (?,?,?)', (keyword_id, name, stamp, stamp))
                db.execute('INSERT INTO "ArticleKeyword"(articleId,keywordId) VALUES (?,?)', (article_id, keyword_id))
            for order, entry in enumerate(payload.get("customFields", [])):
                db.execute('INSERT INTO "ArticleCustomField"(id,articleId,name,content,displayOrder,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?)', (entry.get("id") or new_id(), article_id, entry.get("name"), entry.get("content"), order, stamp, stamp))
        return self.article(article_id, False)


class Handler(BaseHTTPRequestHandler):
    server_version = "PaperOrganizerPython/1.0"

    @property
    def store(self): return self.server.store

    def log_message(self, fmt, *args):
        if os.environ.get("PAPER_ORGANIZER_DEBUG"): super().log_message(fmt, *args)

    def body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length > 10 * 1024 * 1024: raise ValueError("Request is too large.")
        return json.loads(self.rfile.read(length) or b"{}")

    def send_json(self, data=None, status=200, error=None, headers=None):
        payload = {"error": {"message": error}} if error else {"success": True, "data": data}
        encoded = json.dumps(payload, default=str, separators=(",", ":")).encode()
        self.send_response(status); self.send_header("Content-Type", "application/json; charset=utf-8"); self.send_header("Content-Length", str(len(encoded)))
        for key, value in (headers or {}).items(): self.send_header(key, value)
        self.end_headers(); self.wfile.write(encoded)

    def no_content(self): self.send_response(204); self.end_headers()

    def route(self):
        parsed = urlparse(self.path); path = parsed.path; query = {key: values[-1] for key, values in parse_qs(parsed.query).items()}
        parts = [unquote(item) for item in path.strip("/").split("/")]
        method = self.command
        if path == "/api/health" and method == "GET": return self.send_json({"status": "ok", "runtime": "python"})
        if path == "/api/fields":
            if method == "GET": return self.send_json(self.store.fields())
            if method == "POST": return self.create_field(self.body())
        if path == "/api/fields/reorder" and method == "POST": return self.reorder_fields(self.body())
        if len(parts) == 3 and parts[:2] == ["api", "fields"]:
            if method == "PATCH": return self.update_field(parts[2], self.body())
            if method == "DELETE": return self.delete_field(parts[2], query)
        if path == "/api/articles":
            if method == "GET": return self.send_json(self.store.articles(query))
            if method == "POST": return self.send_json(self.store.save_article(self.body()), 201)
        if len(parts) == 3 and parts[:2] == ["api", "articles"]:
            article_id = parts[2]
            if method == "GET":
                article = self.store.article(article_id); return self.send_json(article) if article else self.send_json(status=404, error="Paper not found.")
            if method == "PUT": return self.send_json(self.store.save_article(self.body(), article_id))
            if method == "DELETE":
                with self.store.connect() as db: db.execute('DELETE FROM "Article" WHERE id=?', (article_id,))
                return self.no_content()
        if len(parts) == 4 and parts[:2] == ["api", "articles"] and parts[3] == "mind-map" and method == "PUT": return self.save_map(parts[2], self.body())
        if len(parts) == 4 and parts[:2] == ["api", "articles"] and parts[3] == "comments" and method == "POST": return self.create_comment(parts[2], self.body())
        if len(parts) == 5 and parts[:2] == ["api", "articles"] and parts[3] == "comments":
            if method == "PATCH": return self.update_comment(parts[2], parts[4], self.body())
            if method == "DELETE":
                with self.store.connect() as db: db.execute('DELETE FROM "Comment" WHERE id=? AND articleId=?', (parts[4], parts[2]))
                return self.no_content()
        if path in ("/api/authors", "/api/keywords") and method == "GET":
            table = "Author" if path.endswith("authors") else "Keyword"; term = query.get("q", "")
            return self.send_json(self.store.dictionaries(self.store.run(f'SELECT * FROM "{table}" WHERE name LIKE ? ORDER BY name LIMIT 30', (f"%{term}%",))))
        if path == "/api/search" and method == "GET": return self.search(query.get("q", ""))
        if path == "/api/backup":
            if method == "GET": return self.backup()
        if path == "/api/backup/validate" and method == "POST": return self.validate_backup(self.body())
        if path == "/api/backup/restore" and method == "POST": return self.restore_backup(self.body())
        if path.startswith("/api/"): return self.send_json(status=404, error="Route not found.")
        return self.static(path)

    def create_field(self, payload):
        name = str(payload.get("name", "")).strip()
        if not name: raise ValueError("Field name is required.")
        parent = payload.get("parentId"); field_id = new_id(); stamp = now()
        with self.store.connect() as db:
            duplicate = db.execute('SELECT 1 FROM "ResearchField" WHERE parentId IS ? AND lower(name)=lower(?)', (parent, name)).fetchone()
            if duplicate: return self.send_json(status=409, error="A category with this name already exists at the selected level.")
            order = payload.get("displayOrder"); order = order if order is not None else db.execute('SELECT COUNT(*) FROM "ResearchField" WHERE parentId IS ?', (parent,)).fetchone()[0]
            db.execute('INSERT INTO "ResearchField"(id,name,description,parentId,displayOrder,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?)', (field_id, name, payload.get("description"), parent, order, stamp, stamp))
        return self.send_json(next(field for field in self.store.fields() if field["id"] == field_id), 201)

    def update_field(self, field_id, payload):
        allowed = {key: payload[key] for key in ("name", "description", "parentId", "displayOrder") if key in payload}
        if allowed:
            with self.store.connect() as db: db.execute(f'UPDATE "ResearchField" SET {",".join(f"{key}=?" for key in allowed)},updatedAt=? WHERE id=?', (*allowed.values(), now(), field_id))
        field = next((item for item in self.store.fields() if item["id"] == field_id), None)
        return self.send_json(field) if field else self.send_json(status=404, error="Research field not found.")

    def reorder_fields(self, payload):
        with self.store.connect() as db:
            for order, field_id in enumerate(payload.get("ids", [])): db.execute('UPDATE "ResearchField" SET displayOrder=?,updatedAt=? WHERE id=?', (order, now(), field_id))
        return self.send_json(None)

    def delete_field(self, field_id, query):
        with self.store.connect() as db:
            field = db.execute('SELECT parentId FROM "ResearchField" WHERE id=?', (field_id,)).fetchone()
            if not field: return self.send_json(status=404, error="Research field not found.")
            if query.get("strategy") == "move": db.execute('UPDATE "ResearchField" SET parentId=? WHERE parentId=?', (field[0], field_id))
            if query.get("strategy") == "branch":
                pending = [field_id]
                while pending:
                    current = pending.pop(); pending.extend(row[0] for row in db.execute('SELECT id FROM "ResearchField" WHERE parentId=?', (current,))); db.execute('DELETE FROM "ArticleField" WHERE fieldId=?', (current,)); db.execute('DELETE FROM "ResearchField" WHERE id=?', (current,))
                return self.no_content()
            db.execute('DELETE FROM "ArticleField" WHERE fieldId=?', (field_id,)); db.execute('DELETE FROM "ResearchField" WHERE id=?', (field_id,))
        return self.no_content()

    def save_map(self, article_id, payload):
        nodes, edges = payload.get("nodes", []), payload.get("edges", []); ids = {node.get("id") for node in nodes}
        if any(edge.get("sourceNodeId") not in ids or edge.get("targetNodeId") not in ids for edge in edges): raise ValueError("Every edge must reference nodes included in the mind map.")
        stamp = now()
        with self.store.connect() as db:
            db.execute(f'UPDATE "Comment" SET nodeId=NULL WHERE articleId=? AND nodeId NOT IN ({",".join("?" for _ in ids) or "NULL"})', (article_id, *ids))
            db.execute('DELETE FROM "MindMapEdge" WHERE articleId=?', (article_id,)); db.execute('DELETE FROM "MindMapNode" WHERE articleId=?', (article_id,))
            for node in nodes:
                color = node.get("colorToken", "default")
                if color not in COLOR_TOKENS: raise ValueError(f"Unknown node color: {color}")
                db.execute('INSERT INTO "MindMapNode"(id,articleId,nodeType,title,content,positionX,positionY,styleVariant,colorToken,width,height,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', (node["id"], article_id, node.get("nodeType") or None, node.get("title") or None, node.get("content") or None, float(node.get("positionX", 0)), float(node.get("positionY", 0)), node.get("styleVariant", "STANDARD"), color, node.get("width"), node.get("height"), stamp, stamp))
            for edge in edges: db.execute('INSERT INTO "MindMapEdge"(id,articleId,sourceNodeId,targetNodeId,edgeType) VALUES (?,?,?,?,?)', (edge["id"], article_id, edge["sourceNodeId"], edge["targetNodeId"], edge.get("edgeType", "SMOOTHSTEP")))
        return self.send_json(payload)

    def create_comment(self, article_id, payload):
        comment_id, stamp = new_id(), now(); body = str(payload.get("body", "")).strip()
        if not body: raise ValueError("Comment text is required.")
        with self.store.connect() as db: db.execute('INSERT INTO "Comment"(id,articleId,parentId,nodeId,body,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?)', (comment_id, article_id, payload.get("parentId"), payload.get("nodeId"), body, stamp, stamp))
        return self.send_json(self.store.dictionaries(self.store.run('SELECT * FROM "Comment" WHERE id=?', (comment_id,)))[0], 201)

    def update_comment(self, article_id, comment_id, payload):
        allowed = {key: payload[key] for key in ("body", "nodeId") if key in payload}
        with self.store.connect() as db:
            if allowed: db.execute(f'UPDATE "Comment" SET {",".join(f"{key}=?" for key in allowed)},updatedAt=? WHERE id=? AND articleId=?', (*allowed.values(), now(), comment_id, article_id))
        rows = self.store.dictionaries(self.store.run('SELECT * FROM "Comment" WHERE id=? AND articleId=?', (comment_id, article_id)))
        return self.send_json(rows[0]) if rows else self.send_json(status=404, error="Comment not found.")

    def search(self, term):
        if not term.strip(): raise ValueError("Enter a search term.")
        like = f"%{term}%"
        fields = self.store.dictionaries(self.store.run('SELECT * FROM "ResearchField" WHERE name LIKE ? OR description LIKE ? LIMIT 12', (like, like)))
        article_ids = [row["id"] for row in self.store.run('SELECT id FROM "Article" WHERE title LIKE ? OR recordType LIKE ? OR abstract LIKE ? OR generalNotes LIKE ? LIMIT 20', (like, like, like, like))]
        articles = [self.store.article(item, False) for item in article_ids]
        authors = self.store.dictionaries(self.store.run('SELECT * FROM "Author" WHERE name LIKE ? LIMIT 8', (like,)))
        keywords = self.store.dictionaries(self.store.run('SELECT * FROM "Keyword" WHERE name LIKE ? LIMIT 8', (like,)))
        comments = self.store.dictionaries(self.store.run('SELECT c.*,a.title articleTitle FROM "Comment" c JOIN "Article" a ON a.id=c.articleId WHERE c.body LIKE ? LIMIT 12', (like,)))
        for item in authors: item["articles"] = self.store.dictionaries(self.store.run('SELECT articleId FROM "ArticleAuthor" WHERE authorId=? LIMIT 4', (item["id"],)))
        for item in keywords: item["articles"] = self.store.dictionaries(self.store.run('SELECT articleId FROM "ArticleKeyword" WHERE keywordId=? LIMIT 4', (item["id"],)))
        for item in comments: item["article"] = {"title": item.pop("articleTitle")}
        return self.send_json({"fields": fields, "articles": articles, "authors": authors, "keywords": keywords, "comments": comments})

    def backup_data(self):
        tables = {"fields":"ResearchField","articles":"Article","authors":"Author","articleAuthors":"ArticleAuthor","keywords":"Keyword","articleKeywords":"ArticleKeyword","articleFields":"ArticleField","nodes":"MindMapNode","edges":"MindMapEdge","comments":"Comment","customFields":"ArticleCustomField"}
        return {key: self.store.dictionaries(self.store.run(f'SELECT * FROM "{table}"')) for key, table in tables.items()}

    def backup(self):
        filename = f'paper-organizer-backup-{datetime.now().date().isoformat()}.json'
        encoded = json.dumps({"version": 2, "exportedAt": now(), "data": self.backup_data()}, default=str, separators=(",", ":")).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json; charset=utf-8"); self.send_header("Content-Disposition", f'attachment; filename="{filename}"'); self.send_header("Content-Length", str(len(encoded))); self.end_headers(); self.wfile.write(encoded)

    def validate_backup(self, payload):
        data = payload.get("data") if isinstance(payload, dict) else None
        required = ("fields", "articles", "authors", "articleAuthors", "keywords", "articleKeywords", "articleFields", "nodes", "edges", "comments")
        if payload.get("version") not in (1, 2) or not isinstance(data, dict) or any(not isinstance(data.get(key), list) for key in required): return self.send_json(status=400, error="This is not a valid Paper Organizer backup.")
        return self.send_json({"fields":len(data["fields"]),"papers":len(data["articles"]),"authors":len(data["authors"]),"keywords":len(data["keywords"]),"comments":len(data["comments"]),"nodes":len(data["nodes"]),"customFields":len(data.get("customFields", []))})

    def restore_backup(self, payload):
        data = payload.get("data", {}); tables = [("Comment","comments"),("MindMapEdge","edges"),("MindMapNode","nodes"),("ArticleCustomField","customFields"),("ArticleKeyword","articleKeywords"),("ArticleAuthor","articleAuthors"),("ArticleField","articleFields"),("Article","articles"),("Keyword","keywords"),("Author","authors"),("ResearchField","fields")]
        with self.store.lock, self.store.connect() as db:
            db.execute("PRAGMA defer_foreign_keys=ON")
            for table, _ in tables: db.execute(f'DELETE FROM "{table}"')
            for table, key in reversed(tables):
                for row in data.get(key, []):
                    if table == "MindMapNode": row = {"colorToken":"default", **row}
                    columns = list(row); db.execute(f'INSERT INTO "{table}" ({",".join(columns)}) VALUES ({",".join("?" for _ in columns)})', tuple(row.values()))
        return self.send_json({"message":"Backup restored successfully."})

    def static(self, path):
        relative = unquote(path).lstrip("/") or "index.html"; target = (STATIC / relative).resolve()
        if STATIC.resolve() not in target.parents or not target.is_file(): target = STATIC / "index.html"
        if not target.is_file(): return self.send_json(status=503, error="The web client has not been built.")
        content = target.read_bytes(); self.send_response(200); self.send_header("Content-Type", mimetypes.guess_type(target.name)[0] or "application/octet-stream"); self.send_header("Content-Length", str(len(content))); self.end_headers(); self.wfile.write(content)

    def do_GET(self): self.dispatch()
    def do_POST(self): self.dispatch()
    def do_PUT(self): self.dispatch()
    def do_PATCH(self): self.dispatch()
    def do_DELETE(self): self.dispatch()
    def dispatch(self):
        try: self.route()
        except (ValueError, KeyError, json.JSONDecodeError) as error: self.send_json(status=400, error=str(error))
        except sqlite3.IntegrityError as error: self.send_json(status=409, error=f"The requested change conflicts with existing data: {error}")
        except Exception as error:
            if os.environ.get("PAPER_ORGANIZER_DEBUG"): raise
            self.send_json(status=500, error=f"Paper Organizer could not complete the request: {error}")


def main():
    parser = argparse.ArgumentParser(description="Run Paper Organizer")
    parser.add_argument("--host", default="127.0.0.1"); parser.add_argument("--port", type=int, default=0); parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args(); database = app_database()
    server = ThreadingHTTPServer((args.host, args.port), Handler); server.store = Store(database)
    url = f"http://{args.host}:{server.server_port}/"
    print(f"Paper Organizer is running at {url}\nDatabase: {database}", flush=True)
    if not args.no_browser: threading.Timer(.5, lambda: webbrowser.open(url)).start()
    signal.signal(signal.SIGTERM, lambda *_: threading.Thread(target=server.shutdown, daemon=True).start())
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()


if __name__ == "__main__": main()
