from __future__ import annotations

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text

from .models import Base, engine_for
from .paths import database_path, resource_path


def migrate(path: Path | None = None):
    """Upgrade a new database and safely adopt databases made by older releases."""
    target = path or database_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    engine = engine_for(target)
    config = Config(str(resource_path("alembic.ini")))
    config.set_main_option("script_location", str(resource_path("alembic")))
    config.set_main_option("sqlalchemy.url", f"sqlite:///{target}")
    tables = set(inspect(engine).get_table_names())
    if "Article" in tables and "alembic_version" not in tables:
        # The former web edition used the same SQLite table names. Preserve it,
        # add desktop-only columns, create any missing tables, then adopt it.
        with engine.begin() as connection:
            node_columns = {row[1] for row in connection.execute(text("PRAGMA table_info('MindMapNode')"))}
            if "colorToken" not in node_columns:
                connection.execute(text("ALTER TABLE MindMapNode ADD COLUMN colorToken VARCHAR NOT NULL DEFAULT 'default'"))
        Base.metadata.create_all(engine)
        command.stamp(config, "head")
    else:
        command.upgrade(config, "head")
    from sqlalchemy.orm import sessionmaker

    return sessionmaker(engine, expire_on_commit=False)
