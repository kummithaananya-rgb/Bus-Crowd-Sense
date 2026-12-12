from collections.abc import Generator

from fastapi import HTTPException, status
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.exc import ArgumentError, SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.models.base import Base


DATABASE_CONNECTION_ERROR = (
    "MySQL is unavailable. Verify that the server is running and that "
    "DATABASE_URL points to the correct database with valid credentials."
)


class DatabaseUnavailableError(RuntimeError):
    """Raised with a safe message when MySQL cannot be reached."""


def _create_engine() -> tuple[Engine | None, str | None]:
    database_url = get_settings().database_url
    if not database_url:
        return None, "DATABASE_URL is not configured. Set it in backend/.env."

    try:
        url = make_url(database_url)
    except (ArgumentError, ValueError):
        return None, "DATABASE_URL is invalid. Check its format in backend/.env."

    if url.get_backend_name() != "mysql":
        return None, "DATABASE_URL must point to a MySQL database."

    try:
        engine = create_engine(
            url.set(drivername="mysql+pymysql"),
            pool_pre_ping=True,
        )
    except (ArgumentError, ImportError):
        return None, "Unable to initialize the MySQL driver. Verify PyMySQL is installed."

    return engine, None


engine, _engine_configuration_error = _create_engine()
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


def check_database_connection() -> None:
    if engine is None:
        raise DatabaseUnavailableError(
            _engine_configuration_error
            or "MySQL database connection is not configured."
        )

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1")).scalar_one()
    except SQLAlchemyError:
        raise DatabaseUnavailableError(DATABASE_CONNECTION_ERROR) from None


def get_db() -> Generator[Session, None, None]:
    if engine is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                _engine_configuration_error
                or "MySQL database connection is not configured."
            ),
        )

    session = SessionLocal()
    try:
        session.connection()
        yield session
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=DATABASE_CONNECTION_ERROR,
        ) from None
    finally:
        session.close()
