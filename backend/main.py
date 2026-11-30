"""FastAPI app. Run from backend/:  uvicorn main:app --reload

Prove the process is up first: GET /api/health -> {"status": "ok"}.
"""

import sqlite3
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import data as market_data
from data import TICKER_META, TICKERS, get_ohlcv
from engine import run_backtest

CONTACT_DB_PATH = Path(__file__).parent / "data" / "contact.db"

app = FastAPI()

# Local dev only — this is the Vite port. Day 12: add the Vercel origin. Never "*".
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class BacktestRequest(BaseModel):
    ticker: str
    fast: int
    slow: int
    commission_pct: float = Field(default=0.05)
    position_pct: float = Field(default=5.0)
    initial_capital: float = Field(default=10_000.0)
    start_date: str | None = Field(default=None)
    end_date: str | None = Field(default=None)


class ContactRequest(BaseModel):
    email: str
    message: str


def _parse_iso_date(value: str, field_name: str) -> pd.Timestamp:
    try:
        parsed = datetime.strptime(value, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(400, f"{field_name} must be formatted as YYYY-MM-DD")
    return pd.Timestamp(parsed)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/tickers")
def list_tickers():
    return {"tickers": list(TICKER_META.values())}


@app.get("/api/quotes")
def list_quotes():
    return {"quotes": market_data.get_quotes()}


@app.post("/api/contact")
def submit_contact(req: ContactRequest):
    email = req.email.strip()
    message = req.message.strip()
    if not email or "@" not in email or "." not in email.split("@")[-1] or len(email) > 254:
        raise HTTPException(400, "Enter a valid email address")
    if not message or len(message) > 2000:
        raise HTTPException(400, "Message must be between 1 and 2000 characters")

    CONTACT_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    created_at = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(CONTACT_DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS contact_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        cur = conn.execute(
            "INSERT INTO contact_messages (email, message, created_at) VALUES (?, ?, ?)",
            (email, message, created_at),
        )
        row_id = cur.lastrowid

    return {"status": "saved", "id": row_id, "created_at": created_at}


@app.post("/api/backtest")
def backtest(req: BacktestRequest):
    if req.ticker not in TICKERS:
        raise HTTPException(400, f"Unknown ticker. Allowed: {', '.join(TICKERS)}")
    if req.fast < 2:
        raise HTTPException(400, "fast must be at least 2")
    if req.slow > 200:
        raise HTTPException(400, "slow must be at most 200")
    if req.fast >= req.slow:
        raise HTTPException(400, "fast must be < slow")
    if req.position_pct < 1 or req.position_pct > 100:
        raise HTTPException(400, "position_pct must be between 1 and 100")
    if req.commission_pct < 0 or req.commission_pct > 1:
        raise HTTPException(400, "commission_pct must be between 0 and 1")
    if req.initial_capital < 100 or req.initial_capital > 100_000_000:
        raise HTTPException(400, "initial_capital must be between 100 and 100,000,000")

    start_ts = _parse_iso_date(req.start_date, "start_date") if req.start_date else None
    end_ts = _parse_iso_date(req.end_date, "end_date") if req.end_date else None
    if start_ts is not None and end_ts is not None and start_ts >= end_ts:
        raise HTTPException(400, "start_date must be before end_date")

    df = get_ohlcv(req.ticker)
    if start_ts is not None:
        df = df[df["date"] >= start_ts]
    if end_ts is not None:
        df = df[df["date"] <= end_ts]
    df = df.reset_index(drop=True)

    if len(df) <= req.slow:
        raise HTTPException(
            400,
            f"Selected date range has {len(df)} bars; need more than {req.slow} for Slow SMA",
        )

    result = run_backtest(
        df, req.fast, req.slow, req.commission_pct, req.position_pct, req.initial_capital
    )
    # Wrap the engine dict so the body matches the contract in PLAN.md.
    return {
        "ticker": req.ticker,
        "params": {
            "fast": req.fast,
            "slow": req.slow,
            "commission_pct": req.commission_pct,
            "position_pct": req.position_pct,
            "initial_capital": req.initial_capital,
            "start_date": req.start_date,
            "end_date": req.end_date,
        },
        **result,
    }
