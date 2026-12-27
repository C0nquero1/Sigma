import os
import math
import sqlite3
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence

logger = logging.getLogger("StreetAI.Covariance")


def _pearson(xs: Sequence[float], ys: Sequence[float]) -> Optional[float]:
    n = min(len(xs), len(ys))
    if n < 3:
        return None
    mx = sum(xs[:n]) / n
    my = sum(ys[:n]) / n
    num = sum((xs[i] - mx) * (ys[i] - my) for i in range(n))
    dx = sum((xs[i] - mx) ** 2 for i in range(n))
    dy = sum((ys[i] - my) ** 2 for i in range(n))
    if dx <= 1e-12 or dy <= 1e-12:
        return None
    return max(-1.0, min(1.0, num / math.sqrt(dx * dy)))


def _zscore_by_group(rows: List[Dict[str, Any]], key: str) -> List[float]:
    """Within-currency z-score so pooled cross-border FX magnitudes do not distort correlation."""
    groups: Dict[str, List[float]] = {}
    for r in rows:
        g = str(r.get("local_currency") or "USD")
        groups.setdefault(g, []).append(float(r.get(key) or 0.0))
    stats: Dict[str, tuple] = {}
    for g, vals in groups.items():
        m = sum(vals) / len(vals)
        var = sum((v - m) ** 2 for v in vals) / max(1, len(vals))
        sd = math.sqrt(var)
        stats[g] = (m, sd if sd > 1e-9 else 1.0)
    out: List[float] = []
    for r in rows:
        g = str(r.get("local_currency") or "USD")
        m, sd = stats[g]
        out.append((float(r.get(key) or 0.0) - m) / sd)
    return out


class EmpiricalCovarianceEngine:
    """
    Computes a Ledoit-Wolf-style shrinkage correlation matrix directly from
    SQLite `telemetry_observations` (with graceful H3 -> currency cohort ->
    currency-normalized global ledger -> trailing 7d fallback).
    """

    @staticmethod
    def _resolve_db_path(hint: Optional[str] = None) -> Optional[str]:
        candidates = [
            hint,
            "/app/street_ledger.db",
            os.path.join(os.getcwd(), "street_ledger.db"),
            "/app/data/street_ledger.db",
            "/home/azureuser/Sigma/data/street_ledger.db",
            os.path.join(os.getcwd(), "data", "street_ledger.db"),
        ]
        for p in candidates:
            if p and os.path.isfile(p):
                return p
        return None

    @classmethod
    def compute_matrix(
        cls,
        db_path_hint: Optional[str] = None,
        h3_cell: str = "",
        local_currency: str = "USD",
        trailing_7d: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        db_path = cls._resolve_db_path(db_path_hint)
        labels = ["Flow", "Visitors", "Rain", "Traffic"]
        col_keys = ["hourly_velocity_local", "hourly_visitors", "precipitation_mm", "congestion_ratio"]

        rows: List[Dict[str, Any]] = []
        cell_n = 0
        cohort_n = 0
        source_tier = "INSUFFICIENT_HISTORY"
        use_grouped_z = False

        if db_path:
            try:
                con = sqlite3.connect(db_path, timeout=3.0)
                con.row_factory = sqlite3.Row
                all_rows = [
                    dict(r)
                    for r in con.execute(
                        "SELECT h3_cell, observed_at, local_currency, hourly_velocity_local, "
                        "hourly_visitors, clearing_price_local, precipitation_mm, congestion_ratio "
                        "FROM telemetry_observations "
                        "WHERE hourly_velocity_local IS NOT NULL "
                        "ORDER BY observed_at DESC LIMIT 600"
                    ).fetchall()
                ]
                con.close()
                h3_u = str(h3_cell or "").strip()
                cur_u = str(local_currency or "USD").upper()
                cell_rows = [r for r in all_rows if h3_u and str(r.get("h3_cell") or "") == h3_u]
                cohort_rows = [r for r in all_rows if str(r.get("local_currency") or "").upper() == cur_u]
                cell_n = len(cell_rows)
                cohort_n = len(cohort_rows)

                if cell_n >= 8:
                    rows = cell_rows
                    source_tier = "CELL_OBSERVATIONS_SHRINKAGE"
                elif cohort_n >= 8:
                    rows = cohort_rows
                    source_tier = "REGIONAL_COHORT_SHRINKAGE"
                elif len(all_rows) >= 8:
                    rows = all_rows
                    source_tier = "GLOBAL_LEDGER_SHRINKAGE"
                    use_grouped_z = True
            except Exception as e:
                logger.debug(f"Covariance ledger query skipped: {e}")

        if len(rows) >= 8:
            # Prefer currency-safe z-scores when pooling multiple currencies
            vecs: List[List[float]] = []
            for k in col_keys:
                if use_grouped_z and k in ("hourly_velocity_local",):
                    vecs.append(_zscore_by_group(rows, k))
                else:
                    vecs.append([float(r.get(k) or 0.0) for r in rows])

            n = len(rows)
            # Shrinkage intensity shrinks toward identity smoothly at small n
            alpha = round(min(0.65, 6.0 / (n + 6.0)), 3)
            raw_m: List[List[float]] = []
            shrunk_m: List[List[float]] = []
            zero_var_cols: List[str] = []
            for i in range(4):
                vals = vecs[i]
                if max(vals) - min(vals) <= 1e-9:
                    zero_var_cols.append(labels[i])
                rr, sr = [], []
                for j in range(4):
                    if i == j:
                        rr.append(1.0)
                        sr.append(1.0)
                    else:
                        p = _pearson(vecs[i], vecs[j])
                        if p is None:
                            rr.append(0.0)
                            sr.append(0.0)
                        else:
                            rr.append(round(p, 3))
                            sr.append(round((1.0 - alpha) * p, 3))
                raw_m.append(rr)
                shrunk_m.append(sr)

            ts_vals = [float(r.get("observed_at") or 0.0) for r in rows if r.get("observed_at")]
            span_hrs = round((max(ts_vals) - min(ts_vals)) / 3600.0, 1) if len(ts_vals) >= 2 else 0.0
            short_tag = (
                f"{cell_n} CELL OBS"
                if source_tier == "CELL_OBSERVATIONS_SHRINKAGE"
                else (f"{n} COHORT OBS" if source_tier == "REGIONAL_COHORT_SHRINKAGE" else f"{n} LEDGER OBS")
            )
            return {
                "labels": labels,
                "matrix": shrunk_m,
                "raw_matrix": raw_m,
                "sample_count": n,
                "cell_sample_count": cell_n,
                "cohort_sample_count": cohort_n,
                "shrinkage_alpha": alpha,
                "span_hours": span_hrs,
                "zero_variance_features": zero_var_cols,
                "source_tier": source_tier,
                "badge_label": short_tag,
                "badge_tone": "recorded" if source_tier == "CELL_OBSERVATIONS_SHRINKAGE" else "mixed",
                "is_empirical": True,
                "computed_at_utc": now_iso,
            }

        # Fallback: trailing 7d daily rows if SQLite is empty
        t7 = list(trailing_7d or [])
        if len(t7) >= 3:
            v_flow = [float(d.get("projected_daily_cashflow_local") or d.get("daily_cashflow_local") or d.get("hourly_cash_velocity_local") or 0.0) for d in t7]
            v_hr = [float(d.get("hourly_cash_velocity_local") or d.get("velocity") or 0.0) for d in t7]
            v_rain = [float(d.get("precipitation_mm") or 0.0) for d in t7]
            v_temp = [float(d.get("temperature_c") or 0.0) for d in t7]
            d_vecs = [v_flow, v_hr, v_rain, v_temp]
            d_mat = []
            for i in range(4):
                row = []
                for j in range(4):
                    if i == j:
                        row.append(1.0)
                    else:
                        p = _pearson(d_vecs[i], d_vecs[j])
                        row.append(round(p, 3) if p is not None else 0.0)
                d_mat.append(row)
            return {
                "labels": ["Flow", "Hourly", "Rain", "Temp"],
                "matrix": d_mat,
                "raw_matrix": d_mat,
                "sample_count": len(t7),
                "cell_sample_count": cell_n,
                "cohort_sample_count": cohort_n,
                "shrinkage_alpha": 0.0,
                "span_hours": round(len(t7) * 24.0, 1),
                "zero_variance_features": [],
                "source_tier": "DAILY_SERIES_FALLBACK",
                "badge_label": f"{len(t7)}D SERIES",
                "badge_tone": "calibrated",
                "is_empirical": False,
                "computed_at_utc": now_iso,
            }

        return {
            "labels": labels,
            "matrix": [[1.0 if i == j else 0.0 for j in range(4)] for i in range(4)],
            "raw_matrix": [[1.0 if i == j else 0.0 for j in range(4)] for i in range(4)],
            "sample_count": 0,
            "cell_sample_count": cell_n,
            "cohort_sample_count": cohort_n,
            "shrinkage_alpha": 1.0,
            "span_hours": 0.0,
            "zero_variance_features": labels,
            "source_tier": "INSUFFICIENT_HISTORY",
            "badge_label": "CALIBRATED",
            "badge_tone": "calibrated",
            "is_empirical": False,
            "computed_at_utc": now_iso,
        }
