import re
import json
import math
import logging
from urllib.parse import quote_plus
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple
from engine.llm_router import llm_router

logger = logging.getLogger("StreetAI.CardOrchestrator")


def _fmt_money(amount: float, currency: str) -> str:
    val = float(amount or 0.0)
    if abs(val) >= 1_000_000_000:
        return f"{currency} {val / 1_000_000_000:,.2f}B"
    if abs(val) >= 1_000_000:
        return f"{currency} {val / 1_000_000:,.2f}M"
    if abs(val) >= 10_000:
        return f"{currency} {val:,.0f}"
    return f"{currency} {val:,.2f}"


class DynamicCardOrchestrator:
    """
    Catalog-Constrained Generative UI Orchestrator, Reality Delta Engine & Commercial Action Engine.
    - Dynamically selects the optimal 6 cards from a 12-component typed catalog for ANY prompt.
    - Guarantees Card 1 directly answers the prompt and Card 6 is always `strategic_playbook`.
    - Hydrates EVERY card (1..6) with `visual_spec` + `data_breakdown` + `sensor_receipt` + card-specific `ai_synthesis`.
    - Computes `reality_delta` (Static Reports vs. Live Physical Ground Truth) and 4 portable `commercial_actions`.
    """

    CARD_CATALOG_META: Dict[str, Dict[str, str]] = {
        "macro_velocity_hero": {
            "chart_type": "kpi_delta_hero",
            "default_title": "Live Cash Velocity & Market Pulse",
        },
        "demand_spike_causal": {
            "chart_type": "causal_driver_waterfall",
            "default_title": "Why Demand Is Moving Right Now",
        },
        "weather_env_impact": {
            "chart_type": "weather_impact_matrix",
            "default_title": "Weather & Environmental Impact",
        },
        "seven_day_ledger": {
            "chart_type": "7d_sparkline_bar",
            "default_title": "7-Day Demand, Trade & Cashflow",
        },
        "live_active_buyers": {
            "chart_type": "live_gauge_funnel",
            "default_title": "Live Active Buyers & Conversion",
        },
        "flow_channel_split": {
            "chart_type": "stacked_channel_bar",
            "default_title": "Active Flow Channel Split",
        },
        "peak_low_windows": {
            "chart_type": "24h_heatmap",
            "default_title": "Peak Times, Low Times & Why",
        },
        "location_leaderboard": {
            "chart_type": "ranked_location_bars",
            "default_title": "Highest-Velocity Sub-Locations",
        },
        "commodity_leaderboard": {
            "chart_type": "sector_treemap_bars",
            "default_title": "Highest-Demand Commodities & Sectors",
        },
        "micro_zone_hotspot": {
            "chart_type": "micro_zone_map",
            "default_title": "Top Cashflow & Traffic Hotspots",
        },
        "reality_delta_card": {
            "chart_type": "static_vs_live_delta_bar",
            "default_title": "Static Reports vs. Live Ground Truth",
        },
        "strategic_playbook": {
            "chart_type": "action_checklist",
            "default_title": "What To Do Right Now",
        },
    }

    @staticmethod
    def _detect_prompt_signals(raw_prompt: str, commodity: str, intent_type: str) -> Dict[str, bool]:
        p = (raw_prompt or "").lower()
        is_specific_commodity = (commodity or "").strip().lower() not in (
            "", "general_merchandise", "general", "all", "market", "cashflow"
        )
        return {
            "is_causal_spike": bool(
                re.search(
                    r"\b(why|spike|spiking|surge|surging|drop|dropping|sudden|reason|causing|affecting|driving|impact)\b",
                    p,
                )
            ),
            "mentions_weather": bool(
                re.search(
                    r"\b(weather|rain|raining|storm|flood|heat|hot|wind|climate|temperature|humidity|forecast)\b",
                    p,
                )
            ),
            "wants_location_ranking": bool(
                re.search(
                    r"\b(which\s+(?:location|market|area|street|place)s?|where\s+(?:to\s+sell|has\s+the\s+highest|sells?\s+most)|"
                    r"highest\s+sale|list\s+locations|best\s+(?:locations|markets|places))\b",
                    p,
                )
            ),
            "wants_commodity_ranking": bool(
                re.search(
                    r"\b(which\s+(?:commodit|product|business|good|item)|what\s+(?:sells?|has\s+the\s+highest|business\s+to)|"
                    r"highest\s+(?:physical\s+)?demand|list\s+commodit|top\s+(?:products|commodit|sectors|businesses))\b",
                    p,
                )
            ),
            "wants_micro_zone": bool(
                re.search(
                    r"\b(where\s+in|where\s+inside|which\s+(?:block|corner|part|section|lane)|hotspot|most\s+traffic\s+and\s+cashflow)\b",
                    p,
                )
            ),
            "wants_reality_delta": bool(
                re.search(
                    r"\b(compare|static|report|official|real[- ]?time\s+vs|missing|drift|spread|parallel)\b",
                    p,
                )
            ),
            "is_specific_commodity": is_specific_commodity,
            "is_pricing_intent": str(intent_type or "").lower() == "commodity_pricing",
        }

    @classmethod
    def _select_optimal_six_cards(
        cls,
        raw_prompt: str,
        commodity: str,
        intent_type: str,
        rain_mm: float,
        congestion_ratio: float,
        fx_spread_pct: float,
        social_pulse_mult: float,
    ) -> Tuple[List[str], Dict[str, Any]]:
        """
        Selects 6 unique cards from the 12-card catalog:
          - Card 1: Directly answers the primary prompt question.
          - Cards 2..5: Explicit prompt triggers -> Live sensor anomalies -> Archetype recipe defaults.
          - Card 6: Always `strategic_playbook`.
        """
        sig = cls._detect_prompt_signals(raw_prompt, commodity, intent_type)
        promoted_anomalies: List[str] = []

        # Determine Archetype & Card 1 Anchor
        if sig["is_causal_spike"]:
            archetype = "CAUSAL_SPIKE_DIAGNOSTIC"
            card_1 = "demand_spike_causal"
            archetype_defaults = [
                "seven_day_ledger",
                "live_active_buyers",
                "peak_low_windows",
                "flow_channel_split",
            ]
        elif sig["wants_location_ranking"]:
            archetype = "LOCATION_LEADERBOARD"
            card_1 = "location_leaderboard"
            archetype_defaults = [
                "live_active_buyers",
                "seven_day_ledger",
                "peak_low_windows",
                "flow_channel_split",
            ]
        elif sig["wants_commodity_ranking"]:
            archetype = "COMMODITY_DEMAND_LEADERBOARD"
            card_1 = "commodity_leaderboard"
            archetype_defaults = [
                "live_active_buyers",
                "seven_day_ledger",
                "peak_low_windows",
                "flow_channel_split",
            ]
        elif sig["is_specific_commodity"] and sig["mentions_weather"]:
            archetype = "COMMODITY_WEATHER_IMPACT"
            card_1 = "macro_velocity_hero"
            archetype_defaults = [
                "weather_env_impact",
                "seven_day_ledger",
                "live_active_buyers",
                "peak_low_windows",
            ]
        elif sig["wants_micro_zone"]:
            archetype = "LOCATION_VELOCITY_HOTSPOT"
            card_1 = "macro_velocity_hero"
            archetype_defaults = [
                "seven_day_ledger",
                "live_active_buyers",
                "peak_low_windows",
                "micro_zone_hotspot",
            ]
        else:
            archetype = "CORE_CASH_VELOCITY_BRIEF"
            card_1 = "macro_velocity_hero"
            archetype_defaults = [
                "seven_day_ledger",
                "live_active_buyers",
                "flow_channel_split",
                "peak_low_windows",
            ]

        selected: List[str] = [card_1]
        explicit_triggers: List[str] = []

        def _try_add(cid: str, reason: Optional[str] = None):
            if cid != "strategic_playbook" and cid not in selected and len(selected) < 5:
                selected.append(cid)
                if reason:
                    promoted_anomalies.append(reason)

        # Priority 1: Explicit prompt modifiers always win Slots 2..5 first
        if sig["mentions_weather"]:
            explicit_triggers.append("weather_env_impact")
            _try_add("weather_env_impact")
        if sig["wants_micro_zone"]:
            explicit_triggers.append("micro_zone_hotspot")
            _try_add("micro_zone_hotspot")
        if sig["wants_reality_delta"]:
            explicit_triggers.append("reality_delta_card")
            _try_add("reality_delta_card")
        if sig["wants_commodity_ranking"] and card_1 != "commodity_leaderboard":
            explicit_triggers.append("commodity_leaderboard")
            _try_add("commodity_leaderboard")

        # Priority 2: Live physical anomalies auto-promote if severe on the ground right now
        if rain_mm >= 2.0 and "weather_env_impact" not in selected:
            _try_add("weather_env_impact", f"Active rain ({rain_mm:.1f}mm/hr)")
        if abs(fx_spread_pct) >= 5.0 and "reality_delta_card" not in selected and len(selected) <= 3:
            _try_add("reality_delta_card", f"Street FX drift ({fx_spread_pct:+.1f}%)")
        if social_pulse_mult >= 1.12 and "demand_spike_causal" not in selected and len(selected) <= 3:
            _try_add("demand_spike_causal", f"14d event/social pulse ({social_pulse_mult:.2f}x)")

        # Priority 3: Fill remaining middle slots from archetype recipe defaults
        for cid in archetype_defaults:
            _try_add(cid)

        # Safety backstop in case deduplication left < 5
        for fallback_cid in (
            "seven_day_ledger",
            "live_active_buyers",
            "flow_channel_split",
            "peak_low_windows",
            "micro_zone_hotspot",
            "reality_delta_card",
        ):
            _try_add(fallback_cid)

        # Invariant: Card 6 is ALWAYS the strategic execution playbook
        selected.append("strategic_playbook")

        routing_meta = {
            "archetype": archetype,
            "selected_card_ids": selected,
            "explicit_prompt_triggers": explicit_triggers,
            "sensor_promoted_cards": promoted_anomalies,
            "catalog_size": len(cls.CARD_CATALOG_META),
        }
        return selected, routing_meta

    @staticmethod
    def _compute_reality_delta(
        local_currency: str,
        metrics_payload: Dict[str, Any],
        pricing_payload: Dict[str, Any],
        forex_payload: Dict[str, Any],
        temporal_payload: Dict[str, Any],
        crowd_payload: Dict[str, Any],
        empirical_scope: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Quantifies the exact gap between Static Published Reports / Official Baselines
        and Sigma's Live Physical Ground Truth right now ("What Static Data Misses").
        """
        raw_crowd = (crowd_payload or {}).get("raw_physical_telemetry", {})
        planet = (temporal_payload or {}).get("planetary_physics", {})

        _show_otc_fx = str(local_currency or "").strip().upper() in {"NGN"}
        official_fx = float(forex_payload.get("official_spot_rate", 0.0) or 0.0)
        street_fx = float(forex_payload.get("effective_rate", 0.0) or 0.0)
        fx_drift_pct = (
            round(((street_fx - official_fx) / official_fx) * 100.0, 2)
            if (_show_otc_fx and official_fx > 0 and street_fx > 0)
            else 0.0
        )

        static_ref_spend = float((empirical_scope or {}).get("typical_visitor_spend_local", 0.0) or 0.0)
        buys_per_vis = max(1.0, float(metrics_payload.get("purchases_per_visitor", 1.0) or 1.0))
        live_spend = float(metrics_payload.get("average_visitor_spend_local", 0.0) or 0.0)
        live_ticket = float(metrics_payload.get("average_stall_ticket_local", 0.0) or 0.0) or (live_spend / buys_per_vis if live_spend > 0 else 0.0)
        _live_cov = float(pricing_payload.get("live_data_coverage_pct", 0.0) or 0.0)
        _ver_pts = int(pricing_payload.get("verified_data_points", 0) or 0)
        if _ver_pts > 0 and _live_cov > 0 and static_ref_spend > 0 and live_ticket > 0 and (0.2 <= (live_ticket / static_ref_spend) <= 5.0):
            price_drift_pct = round(((live_ticket - static_ref_spend) / static_ref_spend) * 100.0, 1)
        else:
            price_drift_pct = 0.0

        free_spd = float(raw_crowd.get("free_flow_vehicular_velocity_kmh", 0.0) or 0.0)
        live_spd = float(raw_crowd.get("live_vehicular_velocity_kmh", 0.0) or 0.0)
        cong_ratio = float(raw_crowd.get("live_perimeter_congestion_ratio", 1.0) or 1.0)
        traffic_slowdown_pct = (
            round(((free_spd - live_spd) / free_spd) * 100.0, 1)
            if (free_spd > 0 and live_spd > 0)
            else 0.0
        )

        is_open = bool(metrics_payload.get("is_physically_open_now", True))
        phase = str(metrics_payload.get("realtime_market_phase", "ACTIVE_TRADING"))
        local_hr = int(planet.get("local_hour", 12))
        rain_mm = float(planet.get("precipitation_mm", 0.0) or 0.0)
        trading_hr_vel = float(metrics_payload.get("verified_velocity_floor_local", 0.0) or 0.0)
        live_hr_vel = float(metrics_payload.get("live_instantaneous_velocity_local", 0.0) or 0.0)
        clock_drift_pct = (
            round(((live_hr_vel - trading_hr_vel) / trading_hr_vel) * 100.0, 1)
            if trading_hr_vel > 0
            else 0.0
        )

        deltas: List[Dict[str, Any]] = []
        if _show_otc_fx:
            deltas.append({
                "dimension": "FX Settlement Rate",
                "static_baseline": f"{official_fx:,.2f} {local_currency}/USD (Official Spot)",
                "live_reality": f"{street_fx:,.2f} {local_currency}/USD (Live P2P OTC)",
                "drift_pct": fx_drift_pct,
                "severity": "HIGH" if abs(fx_drift_pct) >= 5.0 else ("MODERATE" if abs(fx_drift_pct) >= 1.5 else "LOW"),
            })
        deltas.extend([
            {
                "dimension": "Single-Transaction Ticket",
                "static_baseline": (
                    f"{_fmt_money(static_ref_spend, local_currency)} (Published Corpus Ref)"
                    if static_ref_spend > 0
                    else "No Static Benchmark"
                ),
                "live_reality": (
                    f"{_fmt_money(live_ticket, local_currency)} ({_ver_pts} live listings)"
                    if (_ver_pts > 0 and _live_cov >= 100.0)
                    else (
                        f"{_fmt_money(live_ticket, local_currency)} (blended · {_live_cov:.0f}% live, {_ver_pts} listings)"
                        if (_ver_pts > 0 and _live_cov > 0)
                        else f"{_fmt_money(live_ticket, local_currency)} (no live listings · modeled fallback)"
                    )
                ),
                "drift_pct": price_drift_pct,
                "severity": "HIGH" if abs(price_drift_pct) >= 20.0 else ("MODERATE" if abs(price_drift_pct) >= 8.0 else "LOW"),
            },
            {
                "dimension": "Street Access & Logistics",
                "static_baseline": f"{free_spd:.1f} km/h Free-Flow Baseline",
                "live_reality": f"{live_spd:.1f} km/h ({cong_ratio:.2f}x congestion, {int(raw_crowd.get('tomtom_incidents_count', 0) or 0)} incidents)",
                "drift_pct": -traffic_slowdown_pct,
                "severity": "HIGH" if cong_ratio >= 1.6 else ("MODERATE" if cong_ratio >= 1.25 else "LOW"),
            },
            {
                "dimension": "Clock-Hour Trading State",
                "static_baseline": f"{_fmt_money(trading_hr_vel, local_currency)}/hr (Static Average)",
                "live_reality": f"{_fmt_money(live_hr_vel, local_currency)}/hr ({phase} @ {local_hr:02d}:00 local, {rain_mm:.1f}mm rain)",
                "drift_pct": clock_drift_pct,
                "severity": "HIGH" if not is_open else ("MODERATE" if abs(clock_drift_pct) >= 20.0 else "LOW"),
            },
        ])

        missing_points: List[str] = []
        if not is_open:
            missing_points.append(
                f"Static reports quote daytime averages even though the zone is physically {phase} at {local_hr:02d}:00 local time (0 live flow)."
            )
        if abs(fx_drift_pct) >= 1.5:
            missing_points.append(
                f"Official FX spot misses a {fx_drift_pct:+.2f}% live OTC street clearing spread across {forex_payload.get('active_market_makers_count', 0)} active makers."
            )
        if cong_ratio >= 1.25:
            q_m = int(raw_crowd.get("waze_jam_queue_meters", 0) or 0)
            missing_points.append(
                f"Static maps miss active {cong_ratio:.2f}x congestion ({q_m:,}m queue, {int(raw_crowd.get('tomtom_incidents_count', 0) or 0)} live incidents)."
            )
        if rain_mm > 0.5:
            missing_points.append(
                f"Live precipitation ({rain_mm:.1f}mm) is actively suppressing open-air pedestrian conversion right now."
            )
        if not missing_points:
            missing_points.append(
                "Live street sensors confirm nominal trading conditions aligned with current verified pricing and local clock phase."
            )

        max_entry = max(deltas, key=lambda d: abs(float(d.get("drift_pct", 0.0) or 0.0)), default=None)
        max_drift_signed = round(float(max_entry["drift_pct"]), 1) if max_entry else 0.0
        max_drift = abs(max_drift_signed)
        max_drift_dim = str(max_entry.get("dimension") or "") if max_entry else ""
        return {
            "max_drift_pct": round(max_drift, 1),
            "max_drift_signed_pct": max_drift_signed,
            "max_drift_dimension": max_drift_dim,
            "clock_drift_pct": round(float(clock_drift_pct), 1),
            "headline": (
                f"Live ground truth diverges {max_drift_signed:+.1f}% ({max_drift_dim}) from static published baselines right now."
                if (max_drift_dim and max_drift > 0)
                else f"Live ground truth diverges up to {max_drift:.1f}% from static published baselines right now."
            ),
            "what_static_reports_miss": missing_points,
            "deltas": deltas,
            "captured_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }

    @staticmethod
    def _build_commercial_actions(
        target_location: str,
        commodity: str,
        lat: float,
        lon: float,
        local_currency: str,
        metrics_payload: Dict[str, Any],
        pricing_payload: Dict[str, Any],
        forex_payload: Dict[str, Any],
        temporal_payload: Dict[str, Any],
        crowd_payload: Dict[str, Any],
        gateway_payload: Dict[str, Any],
        capacity_payload: Dict[str, Any],
        empirical_scope: Dict[str, Any],
        spatial_snapshot: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Builds the 4 portable Commercial Action Engine money artifacts directly from verified telemetry
        so business owners, distributors, founders, and local marketers can act outside Sigma immediately.
        """
        raw_crowd = (crowd_payload or {}).get("raw_physical_telemetry", {})
        temp_mob = (temporal_payload or {}).get("mobile_device_telemetry", {})
        planet = (temporal_payload or {}).get("planetary_physics", {})
        treasury = metrics_payload.get("treasury_float_metrics", {})
        basket = pricing_payload.get("basket_price_distribution", {})
        is_open = bool(metrics_payload.get("is_physically_open_now", True))
        phase = str(metrics_payload.get("realtime_market_phase", "ACTIVE_TRADING"))
        social_mult = float(temp_mob.get("live_event_pulse_multiplier", 1.0) or 1.0)

        open_hr = int(empirical_scope.get("open_hour", 8))
        close_hr = int(empirical_scope.get("close_hour", 19))
        peak_start = int(empirical_scope.get("peak_start_hour", 10))
        peak_end = int(empirical_scope.get("peak_end_hour", 15))
        local_hr = int(planet.get("local_hour", 12))
        rain_mm = float(planet.get("precipitation_mm", 0.0) or 0.0)
        temp_c = planet.get("ambient_temperature_c")

        _show_otc_fx = str(local_currency or "").strip().upper() in {"NGN"}
        eff_fx = float(forex_payload.get("effective_rate", 0.0) or 0.0)
        fx_spread = float(treasury.get("parallel_fx_spread_pct", 0.0) or 0.0) if _show_otc_fx else 0.0
        clearing_ticket = float(metrics_payload.get("average_stall_ticket_local", 0.0) or 0.0)
        p25 = basket.get("p25_local")
        p75 = basket.get("p75_local")
        daily_cf = float(metrics_payload.get("projected_daily_cashflow_local", 0.0) or 0.0)
        daily_vis = int(metrics_payload.get("daily_visitors_footfall", 0) or 0)
        trading_buyers = int(metrics_payload.get("trading_benchmark_active_buyers", 0) or 0)
        conv_pct = float(metrics_payload.get("physical_conversion_rate_pct", 0.0) or 0.0)
        cong_ratio = float(raw_crowd.get("live_perimeter_congestion_ratio", 1.0) or 1.0)
        inc_count = int(raw_crowd.get("tomtom_incidents_count", 0) or 0)
        queue_m = int(raw_crowd.get("waze_jam_queue_meters", 0) or 0)
        cico_nodes = int(gateway_payload.get("cico_nodes_count", 0) or 0)
        digital_share_pct = round(float(treasury.get("digital_tender_share_estimate", 0.0) or 0.0) * 100.0, 1)
        dio_days = treasury.get("days_inventory_outstanding_dio")

        catchment = raw_crowd.get("pedestrian_catchment_5m_10m_15m_meters") or {}
        radius_10m = int(catchment.get("10min_m") or 650)

        sub_blocks = list(spatial_snapshot.get("spatial_sub_blocks") or [])
        top_block = sub_blocks[0] if sub_blocks else {
            "sub_block_id": 1,
            "centroid_lat": lat,
            "centroid_lon": lon,
            "verified_nodes_count": int(spatial_snapshot.get("verified_merchants_total", 0) or 0),
            "anchor_merchants": [target_location],
        }
        top_lat = float(top_block.get("centroid_lat", lat))
        top_lon = float(top_block.get("centroid_lon", lon))

        # 1. Site & Lease Viability Pack (Founders / Expanding Chains)
        lease_leverage_points = [
            f"Verified trading window is {open_hr:02d}:00–{close_hr:02d}:00 ({(close_hr - open_hr) if close_hr > open_hr else (24 - open_hr + close_hr)} active hrs/day); push back on leases priced for 24h footfall.",
            f"10-minute pedestrian catchment reaches {radius_10m}m across {cico_nodes} mapped bank/ATM settlement nodes ({digital_share_pct:.0f}% digital tender readiness).",
        ]
        if cong_ratio >= 1.35:
            lease_leverage_points.append(
                f"Current {cong_ratio:.2f}x street congestion ({inc_count} incidents) increases supplier restock lead time — factor into rent negotiation."
            )
        if dio_days is not None:
            lease_leverage_points.append(
                f"Estimated local inventory turnover is {dio_days} days DIO; size backroom storage to match working-capital cycle."
            )

        site_lease_pack = {
            "artifact_type": "SITE_LEASE_VIABILITY_PACK",
            "location": target_location,
            "coordinates": {"lat": lat, "lon": lon},
            "benchmark_daily_visitors": daily_vis,
            "benchmark_daily_cashflow_local": daily_cf,
            "benchmark_active_buyers": trading_buyers,
            "conversion_rate_pct": conv_pct,
            "operating_window": f"{open_hr:02d}:00-{close_hr:02d}:00",
            "pedestrian_10min_reach_m": radius_10m,
            "cico_banking_nodes": cico_nodes,
            "negotiation_leverage_bullets": lease_leverage_points,
        }

        # 2. Morning Floor Brief + Price-Guard Strip (WhatsApp / Slack 1-tap share)
        repricing_buffer_pct = round(max(0.0, fx_spread), 2)
        price_guard_floor = round(clearing_ticket * (1.0 + repricing_buffer_pct / 100.0), 2) if clearing_ticket > 0 else 0.0
        _disp_open_hr = (open_hr - 1) % 24
        _fx_tag = f"FX {eff_fx:,.2f} [{fx_spread:+.1f}%]" if fx_spread > 0 else f"FX {eff_fx:,.2f} (0% spread)"
        _pulse_tag = f" | Pulse {social_mult:.2f}x" if (social_mult >= 1.10 or social_mult <= 0.85) else ""
        if not is_open:
            _hrs_to_open = (open_hr - local_hr) % 24
            _open_eta = "<1h" if _hrs_to_open == 0 else f"~{_hrs_to_open}h"
            _wa_action = (
                f"Market closed — stage stock for {_disp_open_hr:02d}:00–{peak_start:02d}:00 "
                f"ahead of {open_hr:02d}:00 open ({_open_eta})"
                + (f"; confirm detour around {inc_count} active incidents." if (inc_count >= 3 or queue_m >= 500) else ".")
            )
        elif rain_mm >= 3.0:
            _wa_action = f"Pause outdoor push (rain {rain_mm:.1f}mm) and protect perishable stock through {close_hr:02d}:00."
        elif inc_count >= 5 or queue_m >= 1500 or cong_ratio >= 1.35:
            _wa_action = f"Reroute supplier drops around {inc_count} incidents ({queue_m:,}m queue, {cong_ratio:.2f}x traffic)."
        elif repricing_buffer_pct >= 1.5:
            _wa_action = f"Hold margin floor +{repricing_buffer_pct}% for FX replacement cost."
        else:
            _wa_action = f"Anchor near clearing band and focus floor staff for {peak_start:02d}:00–{peak_end:02d}:00 peak."
        whatsapp_lines = [
            f"SIGMA {'LIVE' if is_open else 'PREP'} BRIEF | {target_location} ({commodity})",
            f"• Clock: {local_hr:02d}:00 local ({phase}) | Hours: {open_hr:02d}:00–{close_hr:02d}:00 | Peak: {peak_start:02d}:00–{peak_end:02d}:00",
            f"• Price Guard: Clear {_fmt_money(clearing_ticket, local_currency)} (Floor {_fmt_money(price_guard_floor, local_currency)} | {_fx_tag})",
            f"• Street & Weather: {cong_ratio:.2f}x traffic ({inc_count} incidents, {queue_m:,}m queue) | Rain {rain_mm:.1f}mm" + (f" ({temp_c:.0f}°C)" if temp_c is not None else "") + _pulse_tag,
            f"• Action: {_wa_action}",
        ]
        morning_floor_brief = {
            "artifact_type": "WHATSAPP_MORNING_FLOOR_BRIEF",
            "whatsapp_ready_text": "\n".join(whatsapp_lines),
            "whatsapp_share_url": f"https://wa.me/?text={quote_plus(chr(10).join(whatsapp_lines))}",
            "price_guard_strip": {
                "currency": local_currency,
                "p25_local": p25,
                "clearing_p50_local": clearing_ticket,
                "p75_local": p75,
                "fx_repricing_buffer_pct": repricing_buffer_pct,
                "recommended_margin_floor_local": price_guard_floor,
            },
        }

        # 3. Pin-to-Maps Route Packet + Supplier Leverage Card (Distributors / Field Sales)
        route_stops: List[Dict[str, Any]] = []
        for blk in sub_blocks[:3]:
            b_lat = float(blk.get("centroid_lat", lat))
            b_lon = float(blk.get("centroid_lon", lon))
            route_stops.append({
                "sub_block_id": blk.get("sub_block_id"),
                "verified_merchants": blk.get("verified_nodes_count", 0),
                "anchors": blk.get("anchor_merchants", []),
                "lat": b_lat,
                "lon": b_lon,
                "google_maps_url": f"https://www.google.com/maps/search/?api=1&query={b_lat:.6f},{b_lon:.6f}",
                "waze_url": f"https://waze.com/ul?ll={b_lat:.6f},{b_lon:.6f}&navigate=yes",
            })

        dispatch_route_pack = {
            "artifact_type": "DISPATCH_ROUTE_AND_SUPPLIER_PACK",
            "primary_pin_google_maps": f"https://www.google.com/maps/search/?api=1&query={top_lat:.6f},{top_lon:.6f}",
            "primary_pin_waze": f"https://waze.com/ul?ll={top_lat:.6f},{top_lon:.6f}&navigate=yes",
            "live_congestion_ratio": cong_ratio,
            "active_incidents": inc_count,
            "active_queue_meters": queue_m,
            "recommended_dispatch_window": (
                f"{_disp_open_hr:02d}:00-{(peak_start if peak_start > _disp_open_hr else (_disp_open_hr + 1) % 24):02d}:00 "
                + (
                    f"(bypass {inc_count} incidents / {queue_m:,}m queue)"
                    if (inc_count >= 3 or queue_m >= 500)
                    else (
                        f"(buffer for {cong_ratio:.2f}x traffic; no active incidents)"
                        if cong_ratio >= 1.35
                        else ("(next-open pre-peak clearance)" if not is_open else "(pre-peak clearance)")
                    )
                )
            ),
            "top_sub_block_stops": route_stops,
            "supplier_leverage_benchmark": {
                "clearing_unit_local": clearing_ticket,
                "p25_wholesale_anchor_local": p25,
                "median_b2b_lot_units": int(capacity_payload.get("median_b2b_lot_size", 0) or 0),
                "stock_liquidity_state": capacity_payload.get("depletion_state", "UNKNOWN"),
            },
        }

        # 4. Geo-Ad Window & Radius Brief (Local Brands / Performance Marketers)
        ad_start_hr = (peak_start - 1) % 24
        ad_end_hr = peak_end % 24
        ad_status = (
            "PAUSED_HEAVY_RAIN"
            if rain_mm >= 3.0
            else (
                "STANDBY_CLOSED"
                if not is_open
                else ("LIVE_PUSH_NOW" if phase in ("PEAK_TRADING_WINDOW", "OPEN_ACTIVE_TRADING") else "WINDING_DOWN")
            )
        )
        geo_ad_brief = {
            "artifact_type": "GEO_AD_WINDOW_AND_RADIUS_BRIEF",
            "pin_coordinates": {"lat": top_lat, "lon": top_lon},
            "recommended_radius_meters": max(500, min(2000, radius_10m)),
            "recommended_ad_window_local": f"{ad_start_hr:02d}:00-{ad_end_hr:02d}:00",
            "ad_status": ad_status,
            "pause_if_rain_mm_gte": 3.0,
            "active_rain_pause_triggered": rain_mm >= 3.0,
            "audience_conversion_anchor": f"{conv_pct:.1f}% physical conversion | {_fmt_money(clearing_ticket, local_currency)} clearing ticket",
        }

        return {
            "site_lease_viability_pack": site_lease_pack,
            "morning_floor_brief_whatsapp": morning_floor_brief,
            "dispatch_route_and_supplier_pack": dispatch_route_pack,
            "geo_ad_window_brief": geo_ad_brief,
        }

    @staticmethod
    def _build_card_payload(
        slot: int,
        card_id: str,
        target_location: str,
        local_currency: str,
        commodity: str,
        metrics_payload: Dict[str, Any],
        pricing_payload: Dict[str, Any],
        forex_payload: Dict[str, Any],
        temporal_payload: Dict[str, Any],
        crowd_payload: Dict[str, Any],
        gateway_payload: Dict[str, Any],
        capacity_payload: Dict[str, Any],
        macro_payload: Dict[str, Any],
        market_share_data: List[Dict[str, Any]],
        historical_7d_chart: List[Dict[str, Any]],
        ml_projections: Dict[str, Any],
        empirical_scope: Dict[str, Any],
        spatial_snapshot: Dict[str, Any],
        pos_receipt_payload: Dict[str, Any],
        reality_delta: Dict[str, Any],
        commercial_actions: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Hydrates a single card from the 12-card catalog strictly from verified sensor payloads."""
        now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        raw_crowd = (crowd_payload or {}).get("raw_physical_telemetry", {})
        temp_mob = (temporal_payload or {}).get("mobile_device_telemetry", {})
        planet = (temporal_payload or {}).get("planetary_physics", {})
        treasury = metrics_payload.get("treasury_float_metrics", {})
        scorecard = metrics_payload.get("empirical_verification_scorecard", {})

        is_open = bool(metrics_payload.get("is_physically_open_now", True))
        phase = str(metrics_payload.get("realtime_market_phase", "ACTIVE_TRADING"))
        local_hr = int(planet.get("local_hour", 12))
        open_hr = int(empirical_scope.get("open_hour", 8))
        close_hr = int(empirical_scope.get("close_hour", 19))
        peak_start = int(empirical_scope.get("peak_start_hour", 10))
        peak_end = int(empirical_scope.get("peak_end_hour", 15))

        live_vel = float(metrics_payload.get("live_instantaneous_velocity_local", 0.0) or 0.0)
        trading_vel = float(metrics_payload.get("verified_velocity_floor_local", 0.0) or 0.0)
        daily_cf = float(metrics_payload.get("projected_daily_cashflow_local", 0.0) or 0.0)
        live_vis = int(metrics_payload.get("hourly_visitors_footfall", 0) or 0)
        trading_vis = int(metrics_payload.get("trading_benchmark_hourly_visitors", 0) or 0)
        daily_vis = int(metrics_payload.get("daily_visitors_footfall", 0) or 0)
        live_buyers = int(metrics_payload.get("active_buyers_live", 0) or 0)
        trading_buyers = int(metrics_payload.get("trading_benchmark_active_buyers", 0) or 0)
        conv_pct = float(metrics_payload.get("physical_conversion_rate_pct", 0.0) or 0.0)
        dwell_m = float(raw_crowd.get("device_dwell_time_minutes", 0.0) or 0.0)
        clearing_ticket = float(metrics_payload.get("average_stall_ticket_local", 0.0) or 0.0)
        visitor_spend = float(metrics_payload.get("average_visitor_spend_local", 0.0) or 0.0)
        rain_mm = float(planet.get("precipitation_mm", 0.0) or 0.0)
        wind_kmh = float(macro_payload.get("live_wind_speed_kmh", 0.0) or 0.0)
        temp_c = planet.get("ambient_temperature_c")
        cong_ratio = float(raw_crowd.get("live_perimeter_congestion_ratio", 1.0) or 1.0)
        inc_cnt = int(raw_crowd.get("tomtom_incidents_count", 0) or 0)
        queue_m = int(raw_crowd.get("waze_jam_queue_meters", 0) or 0)
        social_mult = float(temp_mob.get("live_event_pulse_multiplier", 1.0) or 1.0)
        _show_otc_fx = str(local_currency or "").strip().upper() in {"NGN"}
        fx_spread = float(treasury.get("parallel_fx_spread_pct", 0.0) or 0.0) if _show_otc_fx else 0.0
        is_modeled = bool(metrics_payload.get("is_footfall_sensor_modeled", False))
        flow_badge = (
            "CLOSED_ZERO_LIVE"
            if not is_open
            else ("SENSOR_MODELED" if is_modeled else "CORPUS_BENCHMARK")
        )

        # 1. MACRO VELOCITY HERO
        if card_id == "macro_velocity_hero":
            p25_v = metrics_payload.get("hourly_velocity_p25_local")
            p75_v = metrics_payload.get("hourly_velocity_p75_local")
            return {
                "slot": slot,
                "card_id": card_id,
                "title": f"Cash Velocity — {target_location}",
                "subtitle": f"{commodity} · {phase} @ {local_hr:02d}:00 local",
                "provenance_badge": flow_badge,
                "sensor_receipt": [
                    f"Local Clock: {local_hr:02d}:00 ({phase} | Hours {open_hr:02d}:00–{close_hr:02d}:00)",
                    f"Pricing: {pricing_payload.get('verified_data_points', 0)} live listings ({pricing_payload.get('live_data_coverage_pct', 0)}% coverage)",
                    f"Traffic: {raw_crowd.get('traffic_source', 'UNVERIFIED')} ({cong_ratio:.2f}x)",
                    f"Footfall Source: {scorecard.get('visitor_provenance', 'UNKNOWN')}",
                ],
                "visual_spec": {
                    "chart_type": "kpi_delta_hero",
                    "primary_kpi": {
                        "label": "Live Now Hourly Velocity" if is_open else "Live Now (Market Closed)",
                        "value": live_vel,
                        "formatted": _fmt_money(live_vel, local_currency) + "/hr",
                    },
                    "secondary_kpis": [
                        {"label": "Trading-Hour Benchmark", "value": trading_vel, "formatted": _fmt_money(trading_vel, local_currency) + "/hr"},
                        {"label": "Projected Daily Cashflow", "value": daily_cf, "formatted": _fmt_money(daily_cf, local_currency) + "/day"},
                        {"label": "Clearing Stall Ticket", "value": clearing_ticket, "formatted": _fmt_money(clearing_ticket, local_currency)},
                    ],
                    "range_band": {"p25": p25_v, "median": trading_vel, "p75": p75_v},
                    "is_open_now": is_open,
                    "phase": phase,
                },
                "data_breakdown": {
                    "currency": local_currency,
                    "live_hourly_velocity_local": live_vel,
                    "trading_hourly_benchmark_local": trading_vel,
                    "projected_daily_cashflow_local": daily_cf,
                    "average_stall_ticket_local": clearing_ticket,
                    "average_visitor_spend_local": visitor_spend,
                    "live_price_coverage_pct": pricing_payload.get("live_data_coverage_pct", 0.0),
                    "pos_receipt_anchor_local": pos_receipt_payload.get("observed_basket_total_local"),
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"{target_location} is currently {phase} at {local_hr:02d}:00 local time, generating "
                    f"{_fmt_money(live_vel, local_currency)}/hr right now against a daytime trading benchmark of "
                    f"{_fmt_money(trading_vel, local_currency)}/hr ({_fmt_money(daily_cf, local_currency)}/day). "
                    f"Unit clearing clears at {_fmt_money(clearing_ticket, local_currency)} across "
                    f"{pricing_payload.get('verified_data_points', 0)} live retail listings."
                ),
            }

        # 2. DEMAND SPIKE CAUSAL WATERFALL
        if card_id == "demand_spike_causal":
            rain_delta_pct = round((max(0.45, 1.0 - rain_mm * 0.035) - 1.0) * 100.0, 1)
            event_lift_pct = round(min(5.0, max(0.0, (social_mult - 1.0) * 20.0)), 1)
            traffic_signal_pct = round((cong_ratio - 1.0) * 100.0, 1)
            highlights = list(temp_mob.get("social_highlights") or [])
            return {
                "slot": slot,
                "card_id": card_id,
                "title": f"Causal Demand Drivers — {commodity}",
                "subtitle": f"Multi-sensor decomposition at {target_location}",
                "provenance_badge": "LIVE_SENSOR",
                "sensor_receipt": [
                    f"14d Event Pulse: {social_mult:.2f}x (GDELT: {temp_mob.get('gdelt_articles_14d', 0)}, Bluesky: {temp_mob.get('bluesky_posts_14d', 0)}, News: {temp_mob.get('news_articles_indexed', 0)})",
                    f"Live Street Congestion: {cong_ratio:.2f}x ({inc_cnt} TomTom incidents, {queue_m}m queue)",
                    (f"Live FX Pressure: {fx_spread:+.2f}% OTC vs official spot" if _show_otc_fx else f"FX Basis: Official spot ({local_currency}; P2P OTC excluded)"),
                    f"Live Rain Friction: {rain_mm:.1f}mm ({rain_delta_pct:+.1f}%)",
                ],
                "visual_spec": {
                    "chart_type": "causal_driver_waterfall",
                    "drivers": [
                        {"driver": "News & Social Surge (14d)", "impact_pct": event_lift_pct, "direction": "UP" if event_lift_pct > 0 else "NEUTRAL"},
                        {"driver": "Street Congestion Pressure", "impact_pct": traffic_signal_pct, "direction": "UP" if traffic_signal_pct > 10 else "NEUTRAL"},
                        {"driver": "Parallel FX Cost Spread", "impact_pct": fx_spread, "direction": "UP" if fx_spread > 1 else ("DOWN" if fx_spread < -1 else "NEUTRAL")},
                        {"driver": "Weather / Rain Friction", "impact_pct": rain_delta_pct, "direction": "DOWN" if rain_delta_pct < 0 else "NEUTRAL"},
                    ],
                    "event_headlines": highlights[:4],
                },
                "data_breakdown": {
                    "live_sensor_modulator": metrics_payload.get("live_sensor_modulator", 1.0),
                    "event_pulse_multiplier": social_mult,
                    "local_news_signals_14d": temp_mob.get("news_articles_indexed", 0),
                    "social_posts_14d": temp_mob.get("recent_social_posts_14d", 0),
                    "congestion_ratio": cong_ratio,
                    "parallel_fx_spread_pct": fx_spread,
                    "rain_mm": rain_mm,
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"Current demand pressure for {commodity} at {target_location} reflects a {social_mult:.2f}x 14-day news/social pulse, "
                    f"{cong_ratio:.2f}x live road congestion ({inc_cnt} active incidents)"
                    + (f", and a {fx_spread:+.1f}% street FX spread. " if _show_otc_fx else ". ")
                    + f"Precipitation is {rain_mm:.1f}mm, contributing {rain_delta_pct:+.1f}% weather friction to open-air buyer conversion."
                ),
            }

        # 3. WEATHER & ENVIRONMENTAL IMPACT
        if card_id == "weather_env_impact":
            rain_mult = round(max(0.45, 1.0 - (rain_mm * 0.035)), 3)
            foot_drop_pct = round((1.0 - rain_mult) * 100.0, 1)
            return {
                "slot": slot,
                "card_id": card_id,
                "title": "Weather & Environmental Impact",
                "subtitle": f"{planet.get('weather_source', 'Open-Meteo')} live atmospheric telemetry",
                "provenance_badge": "LIVE_SENSOR",
                "sensor_receipt": [
                    f"Source: {planet.get('weather_source', 'Open-Meteo')} + {macro_payload.get('provenance', 'Live Weather')}",
                    f"Precipitation: {rain_mm:.1f} mm/hr | Wind: {wind_kmh:.1f} km/h | Temp: {temp_c}°C",
                    f"Structural Status: {macro_payload.get('structural_status', 'NOMINAL')}",
                ],
                "visual_spec": {
                    "chart_type": "weather_impact_matrix",
                    "gauges": [
                        {"metric": "Precipitation", "value": rain_mm, "unit": "mm/hr", "status": "HIGH" if rain_mm >= 5 else ("MODERATE" if rain_mm >= 1 else "CLEAR")},
                        {"metric": "Wind Speed", "value": wind_kmh, "unit": "km/h", "status": "HIGH" if wind_kmh >= 30 else "NOMINAL"},
                        {"metric": "Temperature", "value": temp_c, "unit": "°C", "status": "EXTREME" if (temp_c is not None and (temp_c >= 36 or temp_c <= 2)) else "NOMINAL"},
                    ],
                    "footfall_friction_multiplier": rain_mult,
                    "estimated_footfall_impact_pct": -foot_drop_pct,
                },
                "data_breakdown": {
                    "precipitation_mm": rain_mm,
                    "wind_speed_kmh": wind_kmh,
                    "ambient_temperature_c": temp_c,
                    "is_daylight": bool(planet.get("is_day", True)),
                    "rain_friction_multiplier": rain_mult,
                    "structural_weather_status": macro_payload.get("structural_status", "NOMINAL"),
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"Live weather sensors at {target_location} record {rain_mm:.1f}mm/hr precipitation and {wind_kmh:.1f} km/h wind"
                    + (f" at {temp_c:.1f}°C" if temp_c is not None else "")
                    + f", yielding a {rain_mult:.2f}x footfall friction factor ({-foot_drop_pct:+.1f}% conversion drag). "
                    f"{'Open-air stalls face wet-weather slowdown and logistics delays.' if rain_mm >= 1.5 else 'Dry physical conditions allow unobstructed foot traffic and curbside restocking.'}"
                ),
            }

        # 4. SEVEN-DAY DEMAND, TRADE & CASHFLOW LEDGER
        if card_id == "seven_day_ledger":
            _active_hrs_7d = max(1.0, float((empirical_scope or {}).get("active_operating_hours") or 11.0))
            series = []
            for idx, d in enumerate(historical_7d_chart or []):
                _daily_raw = (
                    d.get("daily_cashflow_local")
                    or d.get("daily_cashflow")
                    or d.get("cashflow_local")
                    or d.get("volume")
                )
                if _daily_raw is not None and float(_daily_raw or 0.0) > 0:
                    _cf_local = float(_daily_raw)
                else:
                    _hr_raw = d.get("hourly_velocity_local") or d.get("verified_volume") or 0.0
                    _cf_local = float(_hr_raw or 0.0) * _active_hrs_7d
                _prov_str = str(d.get("provenance") or "DATA_MISSING")
                series.append({
                    "date": str(d.get("date") or d.get("day") or f"D-{idx}"),
                    "cashflow_local": round(_cf_local, 2),
                    "rain_mm": float(d.get("precipitation_mm", 0.0) or 0.0),
                    "recorded_in_ledger": bool(d.get("is_recorded") or _prov_str == "IMMUTABLE_LEDGER_RECORDED"),
                    "provenance": _prov_str,
                })
            vals = [x["cashflow_local"] for x in series if x["cashflow_local"] > 0]
            trend_pct = round(((vals[-1] - vals[0]) / vals[0]) * 100.0, 1) if len(vals) >= 2 and vals[0] > 0 else 0.0
            _ml_r2 = ml_projections.get("r2_goodness_of_fit")
            if _ml_r2 is None:
                _ml_r2 = ml_projections.get("model_r2_score")
            _ml_r2_label = f"{_ml_r2:.3f}" if isinstance(_ml_r2, (int, float)) else "N/A"
            _ml_24h_hr = ml_projections.get("next_24h_projected_hourly_velocity_local")
            if _ml_24h_hr is None:
                _ml_24h_hr = ml_projections.get("predicted_next_24h_hourly_velocity_local")
            _ml_7d_cum = ml_projections.get("projected_7d_cumulative_cashflow_local")
            if _ml_7d_cum is None:
                _ml_7d_cum = ml_projections.get("predicted_7d_cumulative_cashflow_local")
            return {
                "slot": slot,
                "card_id": card_id,
                "title": "7-Day Demand, Trade & Cashflow",
                "subtitle": f"Weather-adjusted 7-day ledger + ML Ridge 24h forecast (R²={_ml_r2_label})",
                "provenance_badge": "CORPUS_BENCHMARK" if not is_modeled else "SENSOR_MODELED",
                "sensor_receipt": [
                    f"7-Day Historical Weather + Ledger Points: {len(series)} days",
                    f"ML Ridge Forecast Next 24h Hourly: {_fmt_money(float(_ml_24h_hr or 0.0), local_currency)}",
                    f"ML 7-Day Forward Cumulative: {_fmt_money(float(_ml_7d_cum or 0.0), local_currency)}",
                ],
                "visual_spec": {
                    "chart_type": "7d_sparkline_bar",
                    "currency": local_currency,
                    "series": series,
                    "trend_7d_pct": trend_pct,
                    "ml_next_24h_hourly": _ml_24h_hr,
                    "ml_r2": _ml_r2,
                },
                "data_breakdown": {
                    "days_populated": len(vals),
                    "trend_7d_pct": trend_pct,
                    "latest_daily_cashflow_local": daily_cf,
                    "predicted_next_24h_hourly_local": _ml_24h_hr,
                    "predicted_7d_cumulative_local": _ml_7d_cum,
                    "ml_r2_score": _ml_r2,
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"Over the trailing 7 days at {target_location}, estimated daily cashflow tracked a {trend_pct:+.1f}% trajectory "
                    f"across {len(vals)} active trading days. Weather-conditioned Ridge regression projects "
                    f"{_fmt_money(float(_ml_24h_hr if _ml_24h_hr is not None else trading_vel), local_currency)}/hr "
                    f"over the next 24h trading window."
                ),
            }

        # 5. LIVE ACTIVE BUYERS & CONVERSION FUNNEL
        if card_id == "live_active_buyers":
            return {
                "slot": slot,
                "card_id": card_id,
                "title": "Live Active Buyers & Dwell Funnel",
                "subtitle": f"Little's Law (L = λ·W) @ {dwell_m:.1f}m dwell · {conv_pct:.1f}% conversion",
                "provenance_badge": flow_badge,
                "sensor_receipt": [
                    f"Clock State: {phase} @ {local_hr:02d}:00 local",
                    f"Dwell Source: {raw_crowd.get('dwell_time_provenance', 'PHYSICAL_CORRIDOR')}",
                    f"RF BSSIDs (WiGLE/Edge): {raw_crowd.get('rf_devices_detected', 0)} | Webcam CV: {raw_crowd.get('public_webcam_person_count')}",
                    f"GBFS Bikes Nearby: {raw_crowd.get('gbfs_bikes_available_nearby')} ({raw_crowd.get('gbfs_system_name')})",
                ],
                "visual_spec": {
                    "chart_type": "live_gauge_funnel",
                    "live_now": {
                        "visitors_hr": live_vis,
                        "active_buyers": live_buyers,
                        "converting_buyers_hr": int(metrics_payload.get("hourly_converting_buyers", 0) or 0),
                    },
                    "trading_benchmark": {
                        "visitors_hr": trading_vis,
                        "active_buyers": trading_buyers,
                        "daily_visitors": daily_vis,
                    },
                    "conversion_rate_pct": conv_pct,
                    "dwell_minutes": dwell_m,
                    "is_open_now": is_open,
                },
                "data_breakdown": {
                    "is_open_now": is_open,
                    "live_active_buyers_now": live_buyers,
                    "trading_benchmark_active_buyers": trading_buyers,
                    "live_visitors_hr": live_vis,
                    "trading_benchmark_visitors_hr": trading_vis,
                    "daily_visitors_benchmark": daily_vis,
                    "conversion_rate_pct": conv_pct,
                    "dwell_time_minutes": dwell_m,
                    "rf_devices_detected": int(raw_crowd.get("rf_devices_detected", 0) or 0),
                    "webcam_persons_detected": raw_crowd.get("public_webcam_person_count"),
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"{'Right now at ' + f'{local_hr:02d}:00' + ' local, the zone is ' + phase + ' with 0 live buyers on the floor; during active hours it sustains ' + f'{trading_buyers:,}' + ' simultaneous buyers.' if not is_open else f'Right now {live_buyers:,} active buyers are converting simultaneously at {target_location} (from {live_vis:,} visitors/hr at {conv_pct:.1f}% conversion and {dwell_m:.1f}-minute dwell).'} "
                    f"Full-day trading traffic benchmarks at {daily_vis:,} visitors/day."
                ),
            }

        # 6. ACTIVE FLOW CHANNEL SPLIT (CASH vs. DIGITAL / OTC)
        if card_id == "flow_channel_split":
            dig_share = round(float(treasury.get("digital_tender_share_estimate", 0.0) or 0.0) * 100.0, 1)
            cash_share = round(max(0.0, 100.0 - dig_share), 1)
            from engine.telco_telemetry import sanitize_cico_rail_names
            rails = sanitize_cico_rail_names(
                list(
                    gateway_payload.get("discovered_local_rails")
                    or forex_payload.get("physical_bank_rails")
                    or forex_payload.get("active_networks_detected")
                    or []
                ),
                limit=10,
            )
            return {
                "slot": slot,
                "card_id": card_id,
                "title": "Active Flow Channel Split",
                "subtitle": f"Physical cash vs. bank/POS/OTC rails ({gateway_payload.get('cico_nodes_count', 0)} CICO nodes)",
                "provenance_badge": "LIVE_SENSOR",
                "sensor_receipt": [
                    f"Mapped Physical Banks/ATMs: {gateway_payload.get('cico_nodes_count', 0)}",
                    f"Switch Latency: {treasury.get('switch_latency_ms', 0)} ms (DSO: {treasury.get('days_sales_outstanding_dso', 0)}d)",
                    f"Live P2P OTC Escrow: {_fmt_money(float(forex_payload.get('zonal_liquidity_local', 0.0) or 0.0), local_currency)} ({forex_payload.get('active_market_makers_count', 0)} makers)",
                ],
                "visual_spec": {
                    "chart_type": "stacked_channel_bar",
                    "segments": [
                        {"channel": "Digital / Bank / POS / Transfer", "pct": dig_share},
                        {"channel": "Physical Cash Tender", "pct": cash_share},
                    ],
                    "verified_rails": rails[:8],
                    "otc_escrow_local": float(forex_payload.get("zonal_liquidity_local", 0.0) or 0.0),
                    "otc_makers": int(forex_payload.get("active_market_makers_count", 0) or 0),
                },
                "data_breakdown": {
                    "digital_tender_share_pct": dig_share,
                    "cash_tender_share_pct": cash_share,
                    "cico_nodes_count": int(gateway_payload.get("cico_nodes_count", 0) or 0),
                    "settlement_window_hours": treasury.get("settlement_window_hours", 24.0),
                    "in_transit_float_local": treasury.get("in_transit_settlement_float_local", 0.0),
                    "otc_liquidity_local": float(forex_payload.get("zonal_liquidity_local", 0.0) or 0.0),
                    "otc_makers_count": int(forex_payload.get("active_market_makers_count", 0) or 0),
                    "top_settlement_rails": rails[:6],
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"Payment flow splits roughly {dig_share:.1f}% digital/transfer vs. {cash_share:.1f}% physical cash, anchored by "
                    f"{gateway_payload.get('cico_nodes_count', 0)} physical bank/ATM nodes and a {treasury.get('settlement_window_hours', 24.0):.1f}h settlement float. "
                    f"Live OTC orderbooks hold {_fmt_money(float(forex_payload.get('zonal_liquidity_local', 0.0) or 0.0), local_currency)} across "
                    f"{forex_payload.get('active_market_makers_count', 0)} active market makers."
                ),
            }

        # 7. PEAK TIMES, LOW TIMES & WHY (24-HOUR HEATMAP)
        if card_id == "peak_low_windows":
            import math as _m
            obs_hist = temp_mob.get("observed_hourly_histogram") or {}
            has_real_hist = len(obs_hist) >= 6
            _span = (close_hr - open_hr) if close_hr > open_hr else (24 - open_hr + close_hr)
            _span = max(2, _span)
            _p_mid = ((peak_start + peak_end) / 2.0) if peak_end >= peak_start else peak_start
            _p_sigma = max(1.6, ((peak_end - peak_start) if peak_end > peak_start else 3.0) * 0.65)
            _bimodal = _span >= 10
            _live_occ = temp_mob.get("observed_live_busyness_pct") or temp_mob.get("observed_protobuf_occupancy_pct")
            _transit_cnt = int(spatial_snapshot.get("transit_nodes_count", 0) or 0)
            _early_skew = -0.35 if _transit_cnt >= 4 else 0.25
            _raw_scores = []
            for h in range(24):
                if str(h) in obs_hist or h in obs_hist:
                    _raw_scores.append((h, float(obs_hist.get(h, obs_hist.get(str(h), 0))), "MEASURED_POPULAR_TIMES"))
                else:
                    in_win = (open_hr <= h < close_hr) if close_hr > open_hr else (h >= open_hr or h < close_hr)
                    if not in_win:
                        _raw_scores.append((h, 0.0, "CLOSED_WINDOW"))
                    else:
                        _pos = (h - open_hr) % 24
                        _env = _m.sin(_m.pi * ((_pos + 0.5) / _span))
                        _g1 = _m.exp(-0.5 * (((h - (_p_mid + _early_skew)) / _p_sigma) ** 2))
                        _g2 = 0.42 * _m.exp(-0.5 * (((h - (close_hr - 2.4)) / 1.9) ** 2)) if _bimodal else 0.0
                        _val = (0.28 * _env) + (0.62 * _g1) + (0.26 * _g2)
                        _raw_scores.append((h, _val, "MODELED_DIURNAL_CURVE"))
            _max_m = max((v for _, v, s in _raw_scores if s == "MODELED_DIURNAL_CURVE"), default=1.0) or 1.0
            hourly_profile: List[Dict[str, Any]] = []
            for h, raw_v, src in _raw_scores:
                if src == "MEASURED_POPULAR_TIMES":
                    intensity = max(0, min(100, int(round(raw_v))))
                elif src == "CLOSED_WINDOW":
                    intensity = 0
                else:
                    intensity = max(18, min(94, int(round(20 + (raw_v / _max_m) * 71))))
                    if h == local_hr and _live_occ is not None and 0 < float(_live_occ) <= 100:
                        intensity = int(round(0.65 * float(_live_occ) + 0.35 * intensity))
                        src = "MODELED_LIVE_ANCHORED"
                hourly_profile.append({
                    "hour": h,
                    "label": f"{h:02d}:00",
                    "intensity_pct": intensity,
                    "is_current_hour": h == local_hr,
                    "source": src,
                })
            _open_bars = [b for b in hourly_profile if b["intensity_pct"] > 0]
            _pk = max(_open_bars, key=lambda b: b["intensity_pct"]) if _open_bars else {"hour": int(_p_mid), "intensity_pct": 0}
            _lw = min(_open_bars, key=lambda b: b["intensity_pct"]) if _open_bars else {"hour": open_hr, "intensity_pct": 0}
            _curve_prov = "MEASURED" if has_real_hist else ("LIVE_ANCHORED_MODEL" if _live_occ else "MODELED_DIURNAL")
            return {
                "slot": slot,
                "card_id": card_id,
                "title": "Peak Times, Low Times & Why",
                "subtitle": f"Operating {open_hr:02d}:00–{close_hr:02d}:00 | Modeled peak {_pk['hour']:02d}:00 ({_pk['intensity_pct']}%)",
                "provenance_badge": "LIVE_SENSOR" if has_real_hist else "SENSOR_MODELED",
                "sensor_receipt": [
                    f"Local Time: {local_hr:02d}:00 ({phase.replace('_', ' ').title()})",
                    f"Schedule Source: {temp_mob.get('schedule_provenance', 'CORPUS_WINDOW')}",
                    f"Curve Mode: {_curve_prov} ({len(obs_hist)} measured readings)",
                ],
                "visual_spec": {
                    "chart_type": "24h_heatmap",
                    "hourly_bars": hourly_profile,
                    "current_local_hour": local_hr,
                    "peak_hour": _pk["hour"],
                    "peak_pct": _pk["intensity_pct"],
                    "low_open_hour": _lw["hour"],
                    "low_open_pct": _lw["intensity_pct"],
                    "curve_provenance": _curve_prov,
                    "peak_window": f"{peak_start:02d}:00-{peak_end:02d}:00",
                    "low_windows": [
                        w for w in (
                            f"{open_hr:02d}:00-{peak_start:02d}:00" if peak_start != open_hr else "",
                            f"{peak_end:02d}:00-{close_hr:02d}:00" if peak_end != close_hr else "",
                        ) if w
                    ],
                },
                "data_breakdown": {
                    "local_hour_now": local_hr,
                    "open_hour": open_hr,
                    "close_hour": close_hr,
                    "peak_hour": _pk["hour"],
                    "peak_pct": _pk["intensity_pct"],
                    "low_open_hour": _lw["hour"],
                    "low_open_pct": _lw["intensity_pct"],
                    "curve_provenance": _curve_prov,
                    "measured_hours": len(obs_hist),
                    "realtime_phase": phase,
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"Demand at {target_location} builds toward {_pk['hour']:02d}:00 ({_pk['intensity_pct']}% relative activity) "
                    f"within the {open_hr:02d}:00–{close_hr:02d}:00 window"
                    f"{' based on live measured activity.' if has_real_hist else ' (diurnal curve modeled from operating hours and transit density).'} "
                    f"Quietest open hours for restocking or fast errands fall near {_lw['hour']:02d}:00 ({_lw['intensity_pct']}%)."
                ),
            }

        # 8. LOCATION LEADERBOARD (HIGHEST-VELOCITY SUB-LOCATIONS / ZONES)
        if card_id == "location_leaderboard":
            sub_blocks = list(spatial_snapshot.get("spatial_sub_blocks") or [])
            total_nodes = sum(int(b.get("verified_nodes_count", 0) or 0) for b in sub_blocks) or 1
            ranked_locs = []
            for idx, blk in enumerate(sub_blocks[:5]):
                n_cnt = int(blk.get("verified_nodes_count", 0) or 0)
                share = n_cnt / total_nodes
                anchors = blk.get("anchor_merchants") or []
                label = anchors[0] if anchors else f"Commercial Cluster #{idx + 1}"
                ranked_locs.append({
                    "rank": idx + 1,
                    "location_name": label,
                    "anchors": anchors[:3],
                    "verified_nodes": n_cnt,
                    "estimated_share_pct": round(share * 100.0, 1),
                    "live_cashflow_hr_local": round(live_vel * share, 2),
                    "daily_cashflow_local": round(daily_cf * share, 2),
                    "lat": blk.get("centroid_lat"),
                    "lon": blk.get("centroid_lon"),
                })
            return {
                "slot": slot,
                "card_id": card_id,
                "title": f"Highest-Velocity Zones — {commodity}",
                "subtitle": f"Top physical clusters ranked by merchant density & cashflow in {target_location}",
                "provenance_badge": "LIVE_SENSOR" if ranked_locs else "SENSOR_MODELED",
                "sensor_receipt": [
                    f"Spatial Clusters Mapped: {len(sub_blocks)} verified sub-blocks",
                    f"Total Physical Merchants: {spatial_snapshot.get('verified_merchants_total', 0)}",
                    f"Market Share Distribution: {len(market_share_data or [])} spatial tiers",
                ],
                "visual_spec": {
                    "chart_type": "ranked_location_bars",
                    "currency": local_currency,
                    "items": ranked_locs,
                    "market_share_tiers": market_share_data or [],
                },
                "data_breakdown": {
                    "top_zone_name": ranked_locs[0]["location_name"] if ranked_locs else target_location,
                    "top_zone_daily_cashflow_local": ranked_locs[0]["daily_cashflow_local"] if ranked_locs else daily_cf,
                    "clusters_ranked": len(ranked_locs),
                    "total_daily_cashflow_local": daily_cf,
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"Within {target_location}, commercial density concentrates in "
                    f"{ranked_locs[0]['location_name'] if ranked_locs else 'the primary core'} "
                    f"({ranked_locs[0]['estimated_share_pct'] if ranked_locs else 100.0}% of mapped storefronts, "
                    f"~{_fmt_money(ranked_locs[0]['daily_cashflow_local'] if ranked_locs else daily_cf, local_currency)}/day). "
                    f"Positioning distribution or retail inventory inside the top two clusters captures the majority of verified buyer flow."
                ),
            }

        # 9. COMMODITY / SECTOR DEMAND LEADERBOARD
        if card_id == "commodity_leaderboard":
            sec_list = sorted(
                list(metrics_payload.get("sector_velocity_breakdown") or []),
                key=lambda s: float(s.get("daily_cashflow_local", 0.0) or 0.0),
                reverse=True,
            )
            return {
                "slot": slot,
                "card_id": card_id,
                "title": f"Highest-Demand Sectors — {target_location}",
                "subtitle": f"Live sector cashflow decomposition ({local_currency})",
                "provenance_badge": "LIVE_SENSOR" if float(pricing_payload.get("live_data_coverage_pct", 0.0) or 0.0) >= 75.0 else ("MIXED_TELEMETRY" if float(pricing_payload.get("live_data_coverage_pct", 0.0) or 0.0) > 0 else "CORPUS_BENCHMARK"),
                "sensor_receipt": [
                    f"Resolved Ecosystem: {pricing_payload.get('resolved_commodity', commodity)}",
                    f"Live Verified Price Points: {pricing_payload.get('verified_data_points', 0)}",
                    f"Sectors Ranked: {len(sec_list)}",
                ],
                "visual_spec": {
                    "chart_type": "sector_treemap_bars",
                    "currency": local_currency,
                    "sectors": [
                        {
                            "sector_name": s.get("sector_name"),
                            "weight_pct": round(float(s.get("weight", 0.0) or 0.0) * 100.0, 1),
                            "daily_cashflow_local": s.get("daily_cashflow_local", 0.0),
                            "live_hourly_local": s.get("live_instantaneous_velocity_local", 0.0),
                            "clearing_price_local": s.get("median_clearing_price_local", 0.0),
                            "price_verified": bool(s.get("is_price_empirically_verified", False)),
                        }
                        for s in sec_list
                    ],
                },
                "data_breakdown": {
                    "top_sector": sec_list[0].get("sector_name") if sec_list else commodity,
                    "top_sector_daily_cashflow_local": sec_list[0].get("daily_cashflow_local", 0.0) if sec_list else daily_cf,
                    "sector_count": len(sec_list),
                    "live_price_coverage_pct": pricing_payload.get("live_data_coverage_pct", 0.0),
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"{sec_list[0].get('sector_name') if sec_list else commodity} leads physical demand at {target_location}, "
                    f"representing {round(float(sec_list[0].get('weight', 1.0)) * 100.0, 1) if sec_list else 100.0}% of total zone velocity "
                    f"({_fmt_money(float(sec_list[0].get('daily_cashflow_local', daily_cf) if sec_list else daily_cf), local_currency)}/day). "
                    f"Live retail scraping verified {pricing_payload.get('live_data_coverage_pct', 0.0)}% of the active sector basket."
                ),
            }

        # 10. MICRO-ZONE HOTSPOT MAP
        if card_id == "micro_zone_hotspot":
            sub_blocks = list(spatial_snapshot.get("spatial_sub_blocks") or [])
            catchment = raw_crowd.get("pedestrian_catchment_5m_10m_15m_meters") or {}
            return {
                "slot": slot,
                "card_id": card_id,
                "title": "Micro-Zone Traffic & Cashflow Hotspots",
                "subtitle": f"Top physical clusters + {catchment.get('10min_m', 650)}m 10-min walk reach",
                "provenance_badge": "LIVE_SENSOR",
                "sensor_receipt": [
                    f"Sub-Blocks Clustered: {len(sub_blocks)} (140m radius)",
                    f"FOSSGIS Foot Speed: {raw_crowd.get('foot_velocity_kmh', 0)} km/h | Tortuosity: {raw_crowd.get('street_grid_tortuosity', 1.0)}x",
                    f"Transit Hubs: {raw_crowd.get('transit_hubs_in_catchment', 0)} | Crossings: {raw_crowd.get('pedestrian_crossings_in_catchment', 0)}",
                ],
                "visual_spec": {
                    "chart_type": "micro_zone_map",
                    "center": {"lat": spatial_snapshot.get("lat"), "lon": spatial_snapshot.get("lon")},
                    "catchment_radii_m": catchment,
                    "sub_blocks": sub_blocks,
                    "market_share_tiers": market_share_data or [],
                },
                "data_breakdown": {
                    "sub_blocks_count": len(sub_blocks),
                    "primary_hub_share_pct": (market_share_data[0]["value"] if market_share_data else None),
                    "foot_velocity_kmh": raw_crowd.get("foot_velocity_kmh", 0.0),
                    "catchment_10min_m": catchment.get("10min_m"),
                    "transit_hubs": int(raw_crowd.get("transit_hubs_in_catchment", 0) or 0),
                    "pedestrian_crossings": int(raw_crowd.get("pedestrian_crossings_in_catchment", 0) or 0),
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": (
                    f"Physical storefront clustering identifies {len(sub_blocks)} active commercial sub-blocks inside {target_location}, "
                    f"served by {raw_crowd.get('transit_hubs_in_catchment', 0)} transit hubs and {raw_crowd.get('pedestrian_crossings_in_catchment', 0)} crossings. "
                    f"Pedestrians cover {catchment.get('10min_m', 650)}m in 10 minutes, making Block #1 the highest-density capture zone."
                ),
            }

        # 11. REALITY DELTA CARD (STATIC REPORTS VS. LIVE PHYSICAL TRUTH)
        if card_id == "reality_delta_card":
            return {
                "slot": slot,
                "card_id": card_id,
                "title": "What Static Reports Miss Right Now",
                "subtitle": reality_delta["headline"],
                "provenance_badge": "LIVE_SENSOR",
                "sensor_receipt": [
                    f"Max Live-vs-Static Drift: {reality_delta['max_drift_pct']}%",
                    f"Dimensions Audited: {len(reality_delta['deltas'])} live vs. static benchmarks",
                ],
                "visual_spec": {
                    "chart_type": "static_vs_live_delta_bar",
                    "deltas": reality_delta["deltas"],
                    "max_drift_pct": reality_delta["max_drift_pct"],
                },
                "data_breakdown": {
                    "max_drift_pct": reality_delta["max_drift_pct"],
                    "what_static_reports_miss": reality_delta["what_static_reports_miss"],
                    "deltas": reality_delta["deltas"],
                    "timestamp_utc": now_utc,
                },
                "ai_synthesis": " ".join(reality_delta["what_static_reports_miss"][:2]),
            }

        # 12. STRATEGIC PLAYBOOK (ALWAYS CARD 6 — REAL-TIME, SIGNAL-DRIVEN)
        price_guard = commercial_actions["morning_floor_brief_whatsapp"]["price_guard_strip"]
        dispatch = commercial_actions["dispatch_route_and_supplier_pack"]
        geo_ad = commercial_actions["geo_ad_window_brief"]

        _live_price_cov = float(pricing_payload.get("live_data_coverage_pct", 0.0) or 0.0)
        _verified_pts = int(pricing_payload.get("verified_data_points", 0) or 0)
        _fx_makers = int(forex_payload.get("active_market_makers_count", 0) or 0)
        _traffic_src = str(raw_crowd.get("traffic_source") or "UNVERIFIED")
        _has_live_traffic = _traffic_src.upper() not in ("", "UNVERIFIED", "NONE", "UNKNOWN")
        _dio_days = treasury.get("days_inventory_outstanding_dio")
        _p25 = price_guard.get("p25_local")
        _p75 = price_guard.get("p75_local")
        _disp_start = (open_hr - 1) % 24
        _hrs_until_open = (open_hr - local_hr) % 24
        _hrs_until_close = (close_hr - local_hr) % 24
        _open_eta = "<1h" if _hrs_until_open == 0 else f"~{_hrs_until_open}h"
        _close_eta = "<1h" if _hrs_until_close == 0 else f"~{_hrs_until_close}h"
        _live_vs_bench_pct = round((live_vel / trading_vel) * 100.0, 1) if (is_open and trading_vel > 0) else 0.0

        _URG_RANK = {"CRITICAL": 0, "NOW": 1, "HIGH": 2, "PRE-OPEN": 3, "WATCH": 4}
        candidates: List[Dict[str, Any]] = []
        active_signals: List[str] = []

        # Signal A: Active traffic incidents / road disruption / congestion
        if inc_cnt >= 3 or queue_m >= 500 or cong_ratio >= 1.25:
            _is_severe_trf = inc_cnt >= 5 or queue_m >= 1500 or cong_ratio >= 1.40
            _trf_trig = f"{inc_cnt} inc · {queue_m:,}m q" if queue_m > 0 else f"{cong_ratio:.2f}x traffic"
            active_signals.append(f"TRAFFIC:{_trf_trig}")
            _in = "incident" if inc_cnt == 1 else "incidents"
            _qp = f"{queue_m:,}m queue, " if queue_m > 0 else ""
            _ta = (f"Pre-route next-morning supplier drops around {inc_cnt} active {_in} ({_qp}{cong_ratio:.2f}x traffic) ahead of the {_disp_start:02d}:00 dispatch window." if not is_open else f"Reroute active supplier drops around {inc_cnt} live {_in} ({_qp}{cong_ratio:.2f}x perimeter congestion) using the Block #1 navigation pin.") if inc_cnt > 0 else (f"Stage next-morning supplier drops with buffer for {cong_ratio:.2f}x perimeter traffic (no active incidents reported) ahead of the {_disp_start:02d}:00 dispatch window." if not is_open else f"Add dispatch buffer for {cong_ratio:.2f}x perimeter congestion (no active incidents reported) and prioritize the Block #1 drop-off pin.")
            candidates.append({"urgency": "CRITICAL" if _is_severe_trf else "HIGH", "category": "TRAFFIC_REROUTE", "trigger": _trf_trig, "action": _ta})

        # Signal B: Live weather hazards (rain / wind / thermal stress)
        if rain_mm >= 3.0 or wind_kmh >= 30.0:
            _wx_trig = f"Rain {rain_mm:.1f}mm" if rain_mm >= 3.0 else f"Wind {wind_kmh:.0f} km/h"
            active_signals.append(f"WEATHER:{_wx_trig}")
            candidates.append({
                "urgency": "CRITICAL" if (is_open and rain_mm >= 5.0) else ("NOW" if is_open else "HIGH"),
                "category": "WEATHER_PAUSE",
                "trigger": _wx_trig,
                "action": (
                    f"Pause outdoor geo-ads and cover open stalls — live {_wx_trig.lower()} is active; "
                    f"shift promo spend to indoor pickup/delivery until conditions clear."
                ),
            })
        elif rain_mm >= 1.0:
            active_signals.append(f"WEATHER:Light rain {rain_mm:.1f}mm")
            candidates.append({
                "urgency": "WATCH",
                "category": "WEATHER_WATCH",
                "trigger": f"Rain {rain_mm:.1f}mm",
                "action": (
                    f"Monitor light rain ({rain_mm:.1f}mm); hold outdoor banners on standby and keep rain-cover stock accessible."
                ),
            })
        elif temp_c is not None and (temp_c >= 36.0 or temp_c <= 2.0):
            _th_trig = f"{temp_c:.0f}°C thermal"
            active_signals.append(f"WEATHER:{_th_trig}")
            candidates.append({
                "urgency": "WATCH",
                "category": "THERMAL_ADJUST",
                "trigger": _th_trig,
                "action": (
                    f"Account for extreme ambient temperature ({temp_c:.0f}°C) in cold-chain staging and midday footfall timing."
                ),
            })

        # Signal C: 14-day event / social pulse surge or slump
        if social_mult >= 1.15:
            _pct_up = round((social_mult - 1.0) * 100.0)
            active_signals.append(f"PULSE:+{_pct_up}% ({social_mult:.2f}x)")
            candidates.append({
                "urgency": "NOW" if is_open else "HIGH",
                "category": "DEMAND_SURGE",
                "trigger": f"Pulse {social_mult:.2f}x (+{_pct_up}%)",
                "action": (
                    f"Stage extra fast-moving stock and floor staff — 14d local news/social pulse is running "
                    f"{social_mult:.2f}x (+{_pct_up}% above baseline)."
                ),
            })
        elif social_mult <= 0.85:
            _pct_dn = round((1.0 - social_mult) * 100.0)
            active_signals.append(f"PULSE:-{_pct_dn}% ({social_mult:.2f}x)")
            candidates.append({
                "urgency": "WATCH",
                "category": "SOFT_DEMAND",
                "trigger": f"Pulse {social_mult:.2f}x (-{_pct_dn}%)",
                "action": (
                    f"Trim perishable over-orders — 14d local news/social pulse is soft at {social_mult:.2f}x (-{_pct_dn}% vs baseline)."
                ),
            })

        # Signal D: Live phase-specific execution directive (always 1 core operational step)
        if not is_open:
            _open_label = f"Opens {open_hr:02d}:00 ({_open_eta})"
            active_signals.append(f"CLOSED:{_open_eta}")
            candidates.append({
                "urgency": "PRE-OPEN" if _hrs_until_open <= 4 else "HIGH",
                "category": "OPENING_PREP",
                "trigger": _open_label,
                "action": (
                    f"Queue replenishment for {dispatch['recommended_dispatch_window']} "
                    f"and keep geo-ads scheduled for {geo_ad['recommended_ad_window_local']} within {geo_ad['recommended_radius_meters']}m."
                ),
            })
        elif phase == "CLOSING_HOUR":
            _eff_close_hr = int(metrics_payload.get("effective_close_hour") or close_hr)
            if local_hr >= close_hr:
                active_signals.append("EXTENDED_EVENING_OPEN")
                candidates.append({
                    "urgency": "NOW",
                    "category": "CLOSING_SWEEP",
                    "trigger": "Extended evening open",
                    "action": (
                        f"Nominal {close_hr:02d}:00 close has passed (live OSM schedules still active): reconcile active POS/cash drawers, "
                        f"push end-of-day perishables, and lock tomorrow's {_disp_start:02d}:00 restock quantities."
                    ),
                })
            else:
                active_signals.append(f"CLOSING:{_close_eta}")
                candidates.append({
                    "urgency": "NOW",
                    "category": "CLOSING_SWEEP",
                    "trigger": f"Closes {close_hr:02d}:00 ({_close_eta})",
                    "action": (
                        f"Run closing-hour sweep before {close_hr:02d}:00 local: reconcile POS/cash drawers, push end-of-day perishables, "
                        f"and lock tomorrow's {_disp_start:02d}:00 restock quantities."
                    ),
                })
        elif phase == "PEAK_TRADING_WINDOW":
            active_signals.append(f"PEAK:{_live_vs_bench_pct:.0f}% run-rate")
            candidates.append({
                "urgency": "NOW",
                "category": "DEMAND_CAPTURE",
                "trigger": f"LIVE PEAK · {live_buyers} buyers",
                "action": (
                    f"Capture active peak now ({_fmt_money(live_vel, local_currency)}/hr vs {_fmt_money(trading_vel, local_currency)}/hr benchmark, "
                    f"{conv_pct:.1f}% conv) — push reps & geo-promos within {geo_ad['recommended_radius_meters']}m of Block #1."
                    if rain_mm < 3.0
                    else f"Keep checkout velocity high for {live_buyers} active buyers ({_fmt_money(live_vel, local_currency)}/hr live) with indoor fulfillment."
                ),
            })
        elif local_hr >= peak_end:
            _eff_close_hr = int(metrics_payload.get("effective_close_hour") or close_hr)
            candidates.append({
                "urgency": "HIGH",
                "category": "DEMAND_CAPTURE",
                "trigger": f"Post-peak · Closes {_eff_close_hr:02d}:00",
                "action": (
                    f"Market is open ({_fmt_money(live_vel, local_currency)}/hr live); today's {peak_start:02d}:00–{peak_end:02d}:00 peak has passed. "
                    f"Focus on evening turnover until {_eff_close_hr:02d}:00 and stage replenishment ahead of tomorrow's {peak_start:02d}:00 peak."
                ),
            })
        else:
            candidates.append({
                "urgency": "HIGH",
                "category": "DEMAND_CAPTURE",
                "trigger": f"Peak {peak_start:02d}:00–{peak_end:02d}:00",
                "action": (
                    f"Market is open ({_fmt_money(live_vel, local_currency)}/hr live). Front-load replenishment before {peak_start:02d}:00 "
                    f"and activate geo-promos within {geo_ad['recommended_radius_meters']}m during {geo_ad['recommended_ad_window_local']}."
                ),
            })

        # Signal E: Pricing & FX spread honesty
        _fx_buf = float(price_guard["fx_repricing_buffer_pct"] or 0.0)
        _band_txt = (
            f" (observed band {_fmt_money(_p25, local_currency)}–{_fmt_money(_p75, local_currency)})"
            if isinstance(_p25, (int, float)) and isinstance(_p75, (int, float)) and _p25 > 0 and _p75 > 0
            else ""
        )
        if _fx_buf >= 1.5:
            active_signals.append(f"FX:+{_fx_buf:.1f}%")
            candidates.append({
                "urgency": "CRITICAL" if _fx_buf >= 5.0 else "HIGH",
                "category": "FX_PRICING",
                "trigger": f"FX spread +{_fx_buf:.1f}%",
                "action": (
                    f"Defend {_fmt_money(price_guard['recommended_margin_floor_local'], local_currency)} unit floor "
                    f"(clearing {_fmt_money(clearing_ticket, local_currency)} + {_fx_buf:.1f}% FX replacement buffer{_band_txt})."
                ),
            })
        else:
            candidates.append({
                "urgency": "PRE-OPEN" if not is_open else ("HIGH" if _fx_buf >= 0.5 else "WATCH"),
                "category": "PRICING_FLOOR",
                "trigger": "FX 0% spread" if _fx_buf == 0 else f"FX +{_fx_buf:.1f}%",
                "action": (
                    f"Anchor unit pricing near {_fmt_money(clearing_ticket, local_currency)}{_band_txt} — "
                    + (
                        "zero FX spread detected; compete on fulfillment speed, not FX markup."
                        if _fx_buf == 0
                        else f"minimal {_fx_buf:.1f}% FX buffer; hold clearing band."
                    )
                ),
            })

        # Signal F: Fast/Slow Inventory Turnover (DIO)
        if _dio_days is not None and float(_dio_days) <= 2.0:
            candidates.append({
                "urgency": "HIGH",
                "category": "INVENTORY_PACE",
                "trigger": f"DIO {float(_dio_days):.1f}d turn",
                "action": (
                    f"Rapid stock turn ({float(_dio_days):.1f}d DIO) — keep safety buffer stocked before "
                    f"{peak_start:02d}:00–{peak_end:02d}:00 to prevent stockouts."
                ),
            })
        elif _dio_days is not None and float(_dio_days) >= 30.0:
            candidates.append({
                "urgency": "WATCH",
                "category": "INVENTORY_PACE",
                "trigger": f"DIO {float(_dio_days):.0f}d slow",
                "action": (
                    f"Slow inventory turn ({float(_dio_days):.0f}d DIO) — favor small-batch replenishment over bulk tie-up."
                ),
            })

        # Signal G: Low live price coverage warning
        if _live_price_cov < 40.0:
            active_signals.append(f"LOW_COV:{_live_price_cov:.0f}%")
            candidates.append({
                "urgency": "HIGH",
                "category": "DATA_CAUTION",
                "trigger": f"Price cov {_live_price_cov:.0f}%",
                "action": (
                    f"Verify physical quotes on-site before committing large POs — only {_live_price_cov:.0f}% "
                    f"live price coverage ({_verified_pts} verified listings)."
                ),
            })

        candidates.sort(key=lambda s: _URG_RANK.get(s["urgency"], 9))
        steps = [
            {"priority": i + 1, **item}
            for i, item in enumerate(candidates[:4])
        ]

        def _find_obs_occ(o):
            if not isinstance(o, dict): return None
            for k in ("observed_current_hour_occupancy_pct","observed_trading_window_occupancy_pct","observed_live_busyness_pct"):
                if o.get(k) is not None: return o.get(k)
            for v in o.values():
                if isinstance(v, dict):
                    r = _find_obs_occ(v)
                    if r is not None: return r
        _obs_occ_val = _find_obs_occ(temporal_payload)
        _has_obs_occ = _obs_occ_val is not None
        _pb_badge_val = "LIVE_SENSOR" if (_has_live_traffic and _has_obs_occ and _live_price_cov >= 75.0) else ("MIXED_TELEMETRY" if (_has_live_traffic or _live_price_cov > 0) else "CORPUS_BENCHMARK")
        if not is_open:
            _pb_title = "Pre-Open Prep Playbook" if _hrs_until_open <= 4 else "Next-Session Playbook"
            _pb_subtitle = f"Closed @ {local_hr:02d}:00 local · Opens {open_hr:02d}:00 ({_open_eta}) · {target_location}"
            _pb_badge = "CLOSED_PREP_MODE"
        elif phase == "CLOSING_HOUR":
            _pb_title = "Extended Evening Playbook" if local_hr >= close_hr else "Closing-Hour Execution"
            _pb_subtitle = (
                f"LIVE @ {local_hr:02d}:00 local · Past nominal {close_hr:02d}:00 close (OSM active) · {_fmt_money(live_vel, local_currency)}/hr"
                if local_hr >= close_hr
                else f"LIVE @ {local_hr:02d}:00 local · Closes {close_hr:02d}:00 ({_close_eta}) · {_fmt_money(live_vel, local_currency)}/hr"
            )
            _pb_badge = _pb_badge_val
        elif phase == "PEAK_TRADING_WINDOW":
            _pb_title = "Live Peak Playbook"
            _pb_subtitle = f"PEAK @ {local_hr:02d}:00 local · {_fmt_money(live_vel, local_currency)}/hr · Closes {close_hr:02d}:00 ({_close_eta})"
            _pb_badge = _pb_badge_val
        else:
            _eff_c = int(metrics_payload.get("effective_close_hour") or close_hr)
            _pb_title = "Live Trading Playbook"
            _pb_subtitle = (
                f"OPEN @ {local_hr:02d}:00 local · {_fmt_money(live_vel, local_currency)}/hr · Post-peak (next peak {"tomorrow " if peak_start <= local_hr else ""}{peak_start:02d}:00, closes {_eff_c:02d}:00)"
                if local_hr >= peak_end
                else f"OPEN @ {local_hr:02d}:00 local · {_fmt_money(live_vel, local_currency)}/hr · Peak {peak_start:02d}:00–{peak_end:02d}:00"
            )
            _pb_badge = _pb_badge_val

        _lead_action = steps[0]["action"] if steps else ""
        if not is_open:
            _det_syn = (
                f"{target_location} is currently closed at {local_hr:02d}:00 local (opens {open_hr:02d}:00, {_open_eta}). "
                f"{_lead_action}"
            )
        else:
            _det_syn = (
                f"Live at {local_hr:02d}:00 local ({phase}): {_fmt_money(live_vel, local_currency)}/hr "
                f"against {_fmt_money(trading_vel, local_currency)}/hr benchmark. {_lead_action}"
            )

        return {
            "slot": slot,
            "card_id": "strategic_playbook",
            "title": _pb_title,
            "subtitle": _pb_subtitle,
            "provenance_badge": _pb_badge,
            "sensor_receipt": [
                f"Clock: {local_hr:02d}:00 local ({phase} | Hours {open_hr:02d}:00–{close_hr:02d}:00)",
                f"Traffic ({_traffic_src}): {cong_ratio:.2f}x congestion | {inc_cnt} incidents | {queue_m:,}m queue",
                f"Pricing: {_verified_pts} live listings ({_live_price_cov:.0f}% coverage) | FX spread {fx_spread:+.1f}% ({_fx_makers} live OTC makers)",
                f"Weather: {rain_mm:.1f}mm rain" + (f", {temp_c:.0f}°C" if temp_c is not None else "") + f" | 14d Pulse: {social_mult:.2f}x",
            ],
            "visual_spec": {
                "chart_type": "action_checklist",
                "is_open_now": is_open,
                "realtime_phase": phase,
                "local_hour": local_hr,
                "active_signals": active_signals,
                "steps": steps,
                "available_exports": [
                    "site_lease_viability_pack",
                    "morning_floor_brief_whatsapp",
                    "dispatch_route_and_supplier_pack",
                    "geo_ad_window_brief",
                ],
            },
            "data_breakdown": {
                "is_open_now": is_open,
                "realtime_phase": phase,
                "local_hour": local_hr,
                "operating_window": f"{open_hr:02d}:00–{close_hr:02d}:00",
                "hours_until_open": _hrs_until_open if not is_open else 0,
                "hours_until_close": _hrs_until_close if is_open else 0,
                "live_hourly_velocity_local": live_vel,
                "trading_benchmark_hourly_local": trading_vel,
                "live_vs_benchmark_pct": _live_vs_bench_pct,
                "congestion_ratio": cong_ratio,
                "tomtom_incidents_count": inc_cnt,
                "queue_meters": queue_m,
                "traffic_source": _traffic_src,
                "precipitation_mm": rain_mm,
                "ambient_temperature_c": temp_c,
                "wind_speed_kmh": wind_kmh,
                "event_pulse_multiplier": social_mult,
                "fx_spread_pct": fx_spread,
                "fx_live_makers_count": _fx_makers,
                "clearing_ticket_local": clearing_ticket,
                "recommended_margin_floor_local": price_guard["recommended_margin_floor_local"],
                "live_price_coverage_pct": _live_price_cov,
                "dio_days": _dio_days,
                "recommended_dispatch_window": dispatch["recommended_dispatch_window"],
                "recommended_ad_window": geo_ad["recommended_ad_window_local"],
                "recommended_radius_m": geo_ad["recommended_radius_meters"],
                "active_signals": active_signals,
                "steps": steps,
                "timestamp_utc": now_utc,
            },
            "ai_synthesis": _det_syn,
        }

    async def _hydrate_batched_card_synthesis(
        self,
        raw_prompt: str,
        target_location: str,
        commodity: str,
        cards: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """
        Runs ONE batched LLM call to generate sharp, non-repetitive, card-specific `ai_synthesis`
        for ALL 6 cards grounded strictly in each card's deterministic `data_breakdown`.
        """
        compact_cards = [
            {
                "slot": c["slot"],
                "card_id": c["card_id"],
                "title": c["title"],
                "provenance_badge": c["provenance_badge"],
                "data_breakdown": c["data_breakdown"],
            }
            for c in cards
        ]
        prompt = (
            "You are Sigma's Physical Reality Intelligence Analyst.\n"
            f"User Prompt: {raw_prompt}\n"
            f"Target: {target_location} | Commodity: {commodity}\n\n"
            "Below are 6 verified telemetry cards. Write a distinct, sharp 2-3 sentence `ai_synthesis` "
            "for EVERY single card (all 6). STRICT RULES:\n"
            "1. Only reference numbers that appear inside that specific card's `data_breakdown`.\n"
            "2. Never invent statistics, never repeat Card 1's summary on other cards, and if `is_open_now` is false, state clearly the market is currently closed. For `strategic_playbook`, tie urgency strictly to `local_hour`, `realtime_phase`, and `active_signals`, and never mention FX spread protection when `fx_spread_pct` is 0.\n"
            "3. Directly tie each card's explanation back to the user's prompt.\n"
            "4. Never use the word 'article' or 'articles' — always refer to them as 'news' or 'socials'.\n\n"
            f"Cards JSON:\n{json.dumps(compact_cards, ensure_ascii=False)}\n\n"
            "Return strictly valid JSON in this exact format:\n"
            '{"syntheses": {"<card_id>": "2-3 sentence analysis...", ...}}'
        )

        llm_out = await llm_router.complete_json(prompt, max_tokens=1100, cache_ttl_seconds=1800)
        syn_map = llm_out.get("syntheses") if isinstance(llm_out, dict) else None

        for c in cards:
            cid = c["card_id"]
            if isinstance(syn_map, dict) and isinstance(syn_map.get(cid), str) and len(syn_map[cid].strip()) >= 25:
                cleaned_syn = re.sub(r"\bnews\s+articles\b", "news signals", syn_map[cid].strip(), flags=re.IGNORECASE)
                cleaned_syn = re.sub(r"\barticles\b", "news signals", cleaned_syn, flags=re.IGNORECASE)
                cleaned_syn = re.sub(r"\barticle\b", "news signal", cleaned_syn, flags=re.IGNORECASE)
                c["ai_synthesis"] = cleaned_syn
                c["synthesis_source"] = "LLM_GROUNDED"
            else:
                c["synthesis_source"] = "DETERMINISTIC_GROUNDED"
        return cards

    async def orchestrate_cards_and_actions(
        self,
        raw_prompt: str,
        intent_type: str,
        target_location: str,
        city_name: str,
        country_name: str,
        lat: float,
        lon: float,
        h3_cell: str,
        local_currency: str,
        commodity: str,
        metrics_payload: Dict[str, Any],
        pricing_payload: Dict[str, Any],
        forex_payload: Dict[str, Any],
        temporal_payload: Dict[str, Any],
        crowd_payload: Dict[str, Any],
        gateway_payload: Dict[str, Any],
        capacity_payload: Dict[str, Any],
        macro_payload: Dict[str, Any],
        market_share_data: List[Dict[str, Any]],
        historical_7d_chart: List[Dict[str, Any]],
        ml_projections: Dict[str, Any],
        empirical_scope: Dict[str, Any],
        spatial_snapshot: Dict[str, Any],
        pos_receipt_payload: Dict[str, Any],
    ) -> Dict[str, Any]:
        raw_crowd = (crowd_payload or {}).get("raw_physical_telemetry", {})
        temp_mob = (temporal_payload or {}).get("mobile_device_telemetry", {})
        planet = (temporal_payload or {}).get("planetary_physics", {})
        treasury = metrics_payload.get("treasury_float_metrics", {})

        _show_otc_fx = str(local_currency or "").strip().upper() in {"NGN"}
        rain_mm = float(planet.get("precipitation_mm", 0.0) or 0.0)
        cong_ratio = float(raw_crowd.get("live_perimeter_congestion_ratio", 1.0) or 1.0)
        fx_spread = float(treasury.get("parallel_fx_spread_pct", 0.0) or 0.0) if _show_otc_fx else 0.0
        social_mult = float(temp_mob.get("live_event_pulse_multiplier", 1.0) or 1.0)

        selected_ids, routing_meta = self._select_optimal_six_cards(
            raw_prompt=raw_prompt,
            commodity=commodity,
            intent_type=intent_type,
            rain_mm=rain_mm,
            congestion_ratio=cong_ratio,
            fx_spread_pct=fx_spread,
            social_pulse_mult=social_mult,
        )

        reality_delta = self._compute_reality_delta(
            local_currency=local_currency,
            metrics_payload=metrics_payload,
            pricing_payload=pricing_payload,
            forex_payload=forex_payload,
            temporal_payload=temporal_payload,
            crowd_payload=crowd_payload,
            empirical_scope=empirical_scope,
        )

        commercial_actions = self._build_commercial_actions(
            target_location=target_location,
            commodity=commodity,
            lat=lat,
            lon=lon,
            local_currency=local_currency,
            metrics_payload=metrics_payload,
            pricing_payload=pricing_payload,
            forex_payload=forex_payload,
            temporal_payload=temporal_payload,
            crowd_payload=crowd_payload,
            gateway_payload=gateway_payload,
            capacity_payload=capacity_payload,
            empirical_scope=empirical_scope,
            spatial_snapshot=spatial_snapshot,
        )

        cards = [
            self._build_card_payload(
                slot=idx + 1,
                card_id=cid,
                target_location=target_location,
                local_currency=local_currency,
                commodity=commodity,
                metrics_payload=metrics_payload,
                pricing_payload=pricing_payload,
                forex_payload=forex_payload,
                temporal_payload=temporal_payload,
                crowd_payload=crowd_payload,
                gateway_payload=gateway_payload,
                capacity_payload=capacity_payload,
                macro_payload=macro_payload,
                market_share_data=market_share_data,
                historical_7d_chart=historical_7d_chart,
                ml_projections=ml_projections,
                empirical_scope=empirical_scope,
                spatial_snapshot=spatial_snapshot,
                pos_receipt_payload=pos_receipt_payload,
                reality_delta=reality_delta,
                commercial_actions=commercial_actions,
            )
            for idx, cid in enumerate(selected_ids)
        ]

        cards = await self._hydrate_batched_card_synthesis(
            raw_prompt=raw_prompt,
            target_location=target_location,
            commodity=commodity,
            cards=cards,
        )

        logger.info(
            f"🧩 Dynamic 6-Card Brief Locked [{routing_meta['archetype']}]: {selected_ids} | "
            f"Max Reality Delta: {reality_delta['max_drift_pct']}%"
        )

        return {
            "cards": cards,
            "routing_meta": routing_meta,
            "reality_delta": reality_delta,
            "commercial_actions": commercial_actions,
        }


card_orchestrator = DynamicCardOrchestrator()