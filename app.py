"""Run with python -m uvicorn app:app."""
import os
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import Response
from functools import lru_cache
import json

from src import dashboard

Grid = Literal["cal", "pak"]
app = FastAPI(title="Grid RVF")
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(CORSMiddleware, allow_origins=os.getenv(
    "FRONTEND_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(","),
    allow_methods=["GET"])


@lru_cache(maxsize=8)
def payload(fn, *args):
    return json.dumps(fn(*args), allow_nan=False, separators=(",", ":")).encode()


@app.get("/data/summary.json")
def overview():
    return Response(payload(dashboard.summary), media_type="application/json")


@app.get("/data/{grid}.json")
def telemetry(grid: Grid):
    return Response(payload(dashboard.telemetry, grid), media_type="application/json")


@app.get("/data/{grid}/mstl.json")
def decomposition(grid: Grid):
    return Response(payload(dashboard.decomposition, grid), media_type="application/json")


@app.get("/data/{grid}/{origin}.json")
def simulate(grid: Grid, origin: int):
    try:
        return dashboard.forecast(grid, origin)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
