# 🚌 CrowdSense
### Smart College Bus Crowd Prediction & Route Recommendation System

CrowdSense is a smart college transportation system designed to monitor and predict passenger occupancy in college buses. It analyses passenger counts, bus routes, travel timings and historical data to estimate upcoming crowd levels and recommend less crowded buses to students.

The project aims to reduce overcrowding, improve student convenience and make college transportation more efficient through data-driven predictions.

---

## 🎯 Objectives

- Monitor passenger occupancy in college buses.
- Predict upcoming bus crowd levels using historical data.
- Classify buses based on their occupancy percentage.
- Recommend less crowded buses serving similar routes.
- Identify peak travel hours and overcrowded routes.
- Help administrators improve bus utilization.

---

## ✨ Key Features

### 1. Bus & Route Management
- Maintain bus details, routes and seating capacity.
- Add, update and manage bus information.

### 2. Occupancy Monitoring
- Display passenger counts and bus capacity.
- Calculate occupancy percentages.
- Classify buses into different crowd levels.

### 3. Crowd Prediction
- Analyse historical passenger records.
- Predict expected passenger occupancy.
- Display estimated crowd levels for upcoming trips.

### 4. Smart Bus Recommendation
- Compare buses serving similar routes.
- Identify less crowded alternatives.
- Help students make informed travel decisions.

### 5. Admin Analytics Dashboard
- View overall bus occupancy statistics.
- Identify peak travel hours.
- Analyse passenger trends and bus utilization.

### 6. Alerts & Notifications
- Highlight highly crowded and full buses.
- Notify users about less crowded alternatives.

---

## 📊 Crowd Classification

| Occupancy | Crowd Level |
|---|---|
| Below 40% | 🟢 Low |
| 40–75% | 🟡 Moderate |
| 75–90% | 🟠 High |
| Above 90% | 🔴 Full |

---

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, CSS |
| Backend | Python, FastAPI |
| Machine Learning | Scikit-learn |
| Database | MySQL |
| Data Visualization | Chart.js |
| Development Tools | VS Code, Git, GitHub |

---

## ⚙️ System Workflow

1. Student selects a bus route and travel time.
2. System retrieves available passenger and historical data.
3. The prediction model analyses travel patterns.
4. Expected passenger occupancy is calculated.
5. The system displays the predicted crowd level.
6. Available buses are compared.
7. A less crowded bus is recommended.
8. Administrators can monitor transport statistics through the dashboard.

---

## 🚀 Future Enhancements

- Real-time passenger counting using sensors.
- GPS-based college bus tracking.
- Mobile application integration.
- Automated passenger entry and exit monitoring.
- Advanced machine learning prediction models.
- Notifications for overcrowded buses.
- Integration with college transportation management systems.

---

## 💡 Expected Outcome

CrowdSense aims to provide a convenient and intelligent platform for college transportation management. By predicting bus occupancy and recommending less crowded alternatives, it can help students plan their journeys while assisting administrators in making better transportation decisions.

---

## 👩‍💻 Project Information

**Project Name:** CrowdSense

**Project Type:** Computer Science Engineering Mini Project

**Domain:** Smart Transportation & Data Analytics

**Institution:** Sambhram Institute of Technology

**Developed By:** OOPS

---

### 📌 Note

This project is initially developed as a demonstration prototype using sample data. Real-time passenger monitoring, GPS tracking and actual college transport integration are planned as future enhancements.

## Frontend and Backend Setup

The React, TypeScript, and Vite frontend runs from the repository root. The FastAPI backend is a
separate service in [`backend/`](./backend), with its own dependencies and configuration.

### Frontend

Requirements: Node.js and npm. From the repository root:

```powershell
npm install
npm run dev
```

The frontend uses `http://127.0.0.1:8000` as its default API URL. To override it, copy
[`frontend.env.example`](./frontend.env.example) to `.env.local` in the repository root and set
`VITE_API_BASE_URL`. Vite variables are included in browser code; never put passwords, API keys, or
other secrets in frontend environment variables.

### Backend

The backend requires Python and MySQL. Follow [`backend/README.md`](./backend/README.md) for
backend environment setup, database configuration, and starting the API. Backend dependencies are
listed separately in [`backend/requirements.txt`](./backend/requirements.txt); backend settings
belong in `backend/.env`, based on [`backend/.env.example`](./backend/.env.example), not in the
frontend configuration.

The Vite development server and backend CORS defaults use port 3000 and 8000, respectively.
Predictions are simulated heuristics, passenger counts are stored values rather than live sensor
measurements, and the Student/Admin switch is a demonstration view only—not authentication or
authorization.

## 🧪 Backend Testing

Run these commands from the `backend/` directory with the Python virtual environment activated:

```powershell
python -m unittest discover -s tests -v