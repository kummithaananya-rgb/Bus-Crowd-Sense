from sqlalchemy import inspect
from sqlalchemy.exc import SQLAlchemyError

from app.database import Base, engine
from app.models import AlertRead, Bus, HistoricalRecord, Route


MODELS = (Route, Bus, HistoricalRecord, AlertRead)
EXPECTED_TABLES = {model.__tablename__ for model in MODELS}


def main() -> int:
    if engine is None:
        print(
            "Database engine is not configured. Check backend/.env "
            "and the PyMySQL installation."
        )
        return 1

    registered_tables = set(Base.metadata.tables)
    if not EXPECTED_TABLES.issubset(registered_tables):
        missing = sorted(EXPECTED_TABLES - registered_tables)
        print(f"ORM models are not registered with Base.metadata: {', '.join(missing)}")
        return 1

    try:
        existing_tables = set(inspect(engine).get_table_names())
        Base.metadata.create_all(bind=engine)
        available_tables = set(inspect(engine).get_table_names())
    except SQLAlchemyError:
        print(
            "Database initialization failed. Check that MySQL is running, "
            "DATABASE_URL targets the intended database, and the account can "
            "create tables. Database credentials are not displayed."
        )
        return 1

    for table_name in sorted(EXPECTED_TABLES):
        if table_name in existing_tables:
            print(f"Already present (left unchanged): {table_name}")
        elif table_name in available_tables:
            print(f"Created: {table_name}")
        else:
            print(f"Table was not found after initialization: {table_name}")
            return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
