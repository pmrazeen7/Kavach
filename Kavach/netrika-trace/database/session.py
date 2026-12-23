"""SQLAlchemy Session Factory supporting PostgreSQL and SQLite dual-engine."""

import os
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from database.models import Base

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///data/netrika.db")


def get_engine(url: str | None = None):
    db_url = url or os.getenv("DATABASE_URL", "sqlite:///data/netrika.db")
    connect_args = {}
    
    if db_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        return create_engine(db_url, echo=False, connect_args=connect_args)
    else:
        # PostgreSQL / MySQL configuration with pooling
        return create_engine(
            db_url,
            echo=False,
            pool_size=10,
            max_overflow=20,
            pool_pre_ping=True,
        )


_engine = get_engine()
_SessionLocal = sessionmaker(bind=_engine, autocommit=False, autoflush=False)


def get_session() -> Session:
    """Return a new database session."""
    return _SessionLocal()


def init_database(url: str | None = None) -> None:
    """Initialize database tables."""
    engine = get_engine(url)
    Base.metadata.create_all(engine)
    _add_missing_columns(engine)
    engine.dispose()


# Columns added after first release. create_all() never alters an existing table,
# so add them in place (works on SQLite and PostgreSQL).
_NEW_COLUMNS = {"incidents": [("block_reason", "TEXT"), ("reasons_json", "TEXT"), ("snippets_json", "TEXT")]}


def _add_missing_columns(engine) -> None:
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    for table, cols in _NEW_COLUMNS.items():
        if not inspector.has_table(table):
            continue
        have = {c["name"] for c in inspector.get_columns(table)}
        for name, ddl in cols:
            if name not in have:
                with engine.begin() as conn:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))


def ensure_data_dir() -> None:
    """Create data directory if using SQLite."""
    db_url = os.getenv("DATABASE_URL", "sqlite:///data/netrika.db")
    if db_url.startswith("sqlite"):
        os.makedirs("data", exist_ok=True)
