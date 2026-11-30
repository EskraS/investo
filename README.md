# Project Meridian — SMA Strategy Backtester

A full-stack long-only Simple Moving Average (SMA) crossover backtester built with **FastAPI**, **yfinance**, **SQLite**, **React**, **Vite**, **Tailwind CSS v4**, and **TradingView Lightweight Charts**.

Designed by EskraS.

---

## Project Structure

```text
.
├── backend/                 # FastAPI API, SMA crossover engine, metrics, SQLite cache & tests
│   ├── data.py              # Yahoo Finance OHLCV fetcher (10y daily), 7-day SQLite cache, quotes
│   ├── engine.py            # Long-only SMA crossover simulator, next-day open fills, Buy & Hold curve
│   ├── metrics.py           # Total return, CAGR, max drawdown, Sharpe ratio, win rate
│   ├── main.py              # FastAPI endpoints & request validation
│   ├── pytest.ini
│   ├── requirements.txt
│   └── tests/
│       └── test_engine.py   # Hand-verified engine, metrics, and API endpoint tests
└── frontend/                # React + Vite + Tailwind CSS v4 interactive terminal UI
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── svgs/
    └── src/
        ├── App.jsx
        ├── api.js
        ├── main.jsx
        ├── previewData.js
        ├── candleSim.js
        ├── style.css
        └── components/
```

---

## Local Setup & Running

Run the backend and frontend in two terminals from the repository root.

### 1. Backend (`http://localhost:8000`)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Verify the server is running at `http://localhost:8000/api/health` (`{"status": "ok"}`). No Yahoo Finance API key is required; historical daily bars are fetched via `yfinance` and cached for 7 days in `backend/data/cache.db`.

### 2. Frontend (`http://localhost:5173`)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (port pinned in `frontend/vite.config.js` to match CORS in `backend/main.py`).

---

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check (`{"status": "ok"}`) |
| `GET` | `/api/tickers` | List of 10 supported US equities/ETFs (`aapl.us`–`jpm.us`) |
| `GET` | `/api/quotes` | Latest close, daily change, high/low, and 8-point sparkline per ticker |
| `POST` | `/api/backtest` | Run SMA crossover simulation (`ticker`, `fast`, `slow`, `commission_pct`, `position_pct`, `initial_capital`, `start_date`, `end_date`) |
| `POST` | `/api/contact` | Persist contact form submissions to `backend/data/contact.db` |

---

## Verification

```powershell
# Backend unit & API tests
cd backend
.\venv\Scripts\python.exe -m pytest -v

# Frontend production build
cd frontend
npm run build
```
