# CrowdSense Backend

The backend is a modular FastAPI application using SQLAlchemy 2.x, Pydantic, MySQL, and the
PyMySQL driver. Configuration is read from `backend/.env`; database credentials are not stored in
the application source. The React/Vite frontend uses the versioned API under `/api/v1`.

Predictions and recommendations are simulated heuristic functionality, not trained machine
learning. Scikit-learn is included for future work; the current estimator in `app/ml/model.py` is
unfitted. Passenger counts are values stored in MySQL and updated through management operations;
there is no live sensor integration.

## Requirements

- Python 3.10 or newer
- MySQL Server, with a database named `crowdsense_db`
- PowerShell on Windows

If the database has not already been created, create it using MySQL Workbench or MySQL Command Line:

```sql
CREATE DATABASE crowdsense_db;
```

## Configure the database

From this `backend/` directory, create a local environment file from the safe example:

```powershell
Copy-Item .env.example .env
```

Edit `backend/.env` locally and set `DATABASE_URL` to your MySQL connection URL. The example is
intentionally blank; do not commit `.env` or put real credentials in documentation. The application
uses the existing shared SQLAlchemy engine and session configuration. `CORS_ORIGINS` accepts a
JSON array and defaults to the Vite development origins shown in `.env.example`.

## Create and activate the Python environment

Run these commands from `backend/`. If `venv/` already exists, skip the first command:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

## Initialize tables

After MySQL is running, create only missing ORM tables:

```powershell
python -m app.create_tables
```

This uses SQLAlchemy `Base.metadata.create_all`; it does not drop, truncate, or modify existing
tables or records. It does not create the MySQL database itself.

## Seed the sample records (optional)

The existing seed script represents five routes, twelve buses, and 84 historical records based on
the frontend sample data. It inserts only missing records and aborts on conflicting existing IDs.
A normal run is a dry run and does not commit changes:

```powershell
python -m app.seed_data
```

To explicitly apply the inserts:

```powershell
python -m app.seed_data --apply
```

Run the seed script only after creating the tables and configuring the database. It does not delete
or overwrite existing records.

## Start the API

From `backend/`, with the virtual environment activated:

```powershell
python -m uvicorn app.main:app --reload
```

Alternatively, run without activating the environment:

```powershell
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

The local API is available at `http://127.0.0.1:8000`. Health check:

```text
http://127.0.0.1:8000/health
```

Interactive API documentation (Swagger UI):

```text
http://127.0.0.1:8000/docs
```

## API areas

- `/api/v1/buses` and `/api/v1/routes`: fleet and route reads and CRUD.
- `/api/v1/passengers`: update stored passenger counts.
- `/api/v1/historical-records`: read stored historical records.
- `/api/v1/predictions`: simulated heuristic crowd predictions.
- `/api/v1/recommendations`: heuristic comparisons of compatible buses.
- `/api/v1/alerts`: derived fleet alerts and persisted read status.
- `/api/v1/analytics`: summaries of stored fleet and historical data.

The backend allows `http://localhost:3000` and `http://127.0.0.1:3000` by default. Change
`CORS_ORIGINS` in the local `.env` if the frontend uses a different origin.
