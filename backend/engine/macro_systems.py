import math
import httpx
import logging
from typing import Dict, Any
from engine.port_registry import find_nearest_commercial_port

logger = logging.getLogger("StreetAI.MacroSystems")


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    dlat, dlon = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return R * (2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)))


class MacroSystemsEngine:
    """
    100% Physical Reality Macro Engine.
    Multi-sensor meteorological physics (Open-Meteo + MET Norway + wttr.in)
    and deterministic verified commercial seaport lookup (`port_registry`).
    """
    def __init__(self):
        self.weather_url = "https://api.open-meteo.com/v1/forecast"
        self.metno_url = "https://api.met.no/weatherapi/locationforecast/2.0/compact"
        self.headers = {"User-Agent": "StreetAI-Macro-Node/6.0 (contact@streetai.io)"}

    async def evaluate_systemic_friction(self, lat: float, lon: float) -> Dict[str, Any]:
        # Sensor 1: Open-Meteo Live Planetary Telemetry
        try:
            params = {"latitude": lat, "longitude": lon, "current": "precipitation,wind_speed_10m"}
            async with httpx.AsyncClient(timeout=8.0, headers=self.headers) as client:
                res = await client.get(self.weather_url, params=params)
                if res.status_code == 200:
                    data = res.json().get("current", {})
                    if data:
                        rain_mm = float(data.get("precipitation", 0.0))
                        wind_kmh = float(data.get("wind_speed_10m", 0.0))
                        return {
                            "live_precipitation_mm": rain_mm,
                            "live_wind_speed_kmh": wind_kmh,
                            "structural_status": "SEVERE_FRICTION" if rain_mm > 15.0 else "NOMINAL",
                            "provenance": "Open-Meteo Live Satellite/Station Telemetry",
                        }
        except Exception as e:
            logger.debug(f"Open-Meteo degraded for {lat},{lon}: {e}")

        # Sensor 2: MET Norway (Norwegian Meteorological Institute) Global Atmospheric Physics
        try:
            params = {"lat": round(lat, 4), "lon": round(lon, 4)}
            async with httpx.AsyncClient(timeout=8.0, headers=self.headers) as client:
                res = await client.get(self.metno_url, params=params)
                if res.status_code == 200:
                    ts = res.json().get("properties", {}).get("timeseries", [])
                    if ts:
                        instant = ts[0].get("data", {}).get("instant", {}).get("details", {})
                        next_1h = ts[0].get("data", {}).get("next_1_hours", {}).get("details", {})
                        wind_ms = float(instant.get("wind_speed", 0.0))
                        rain_mm = float(next_1h.get("precipitation_amount", 0.0))
                        wind_kmh = round(wind_ms * 3.6, 2)
                        return {
                            "live_precipitation_mm": rain_mm,
                            "live_wind_speed_kmh": wind_kmh,
                            "structural_status": "SEVERE_FRICTION" if rain_mm > 15.0 else "NOMINAL",
                            "provenance": "MET Norway Global Atmospheric Telemetry",
                        }
        except Exception as e:
            logger.debug(f"MET Norway degraded for {lat},{lon}: {e}")

        # Sensor 3: wttr.in Live Weather Station JSON
        try:
            url = f"https://wttr.in/{lat},{lon}?format=j1"
            async with httpx.AsyncClient(timeout=8.0, headers=self.headers) as client:
                res = await client.get(url)
                if res.status_code == 200:
                    curr = res.json().get("current_condition", [{}])[0]
                    rain_mm = float(curr.get("precipMM", 0.0))
                    wind_kmh = float(curr.get("windspeedKmph", 0.0))
                    return {
                        "live_precipitation_mm": rain_mm,
                        "live_wind_speed_kmh": wind_kmh,
                        "structural_status": "SEVERE_FRICTION" if rain_mm > 15.0 else "NOMINAL",
                        "provenance": "wttr.in Surface Weather Station",
                    }
        except Exception as e:
            logger.debug(f"wttr.in degraded for {lat},{lon}: {e}")

        logger.warning(f"⚠️ All 3 meteorological sensors unreachable at {lat},{lon}; continuing with neutral weather friction 1.0.")
        return {
            "live_precipitation_mm": 0.0,
            "live_wind_speed_kmh": 0.0,
            "precipitation_mm": 0.0,
            "wind_speed_kmh": 0.0,
            "weather_friction_multiplier": 1.0,
            "structural_status": "NOMINAL",
            "weather_verified": False,
            "provenance": "WEATHER_OFFLINE_NEUTRAL",
        }

    async def get_nearest_physical_port(self, lat: float, lon: float) -> Dict[str, Any]:
        port_match = find_nearest_commercial_port(lat, lon, max_coastal_km=65.0)
        if port_match["is_coastal_port_access"]:
            logger.info(
                f"⚓ Maritime Port Locked: {port_match['port_name']} "
                f"({port_match['distance_km']}km from {lat:.6f},{lon:.6f})"
            )
            return {
                "port_name": port_match["port_name"],
                "un_locode": port_match["un_locode"],
                "lat": port_match["port_lat"],
                "lon": port_match["port_lon"],
                "distance_km": port_match["distance_km"],
                "tier": port_match["tier"],
                "provenance": port_match["source"],
            }

        logger.info(
            f"Maritime Access: Verified inland logistics corridor (>65km from coast; "
            f"nearest gateway {port_match['nearest_gateway_port']} @ "
            f"{port_match['nearest_gateway_distance_km']}km) for {lat:.6f},{lon:.6f}."
        )
        return {
            "port_name": "INLAND_DRY_PORT_CORRIDOR",
            "distance_km": -1,
            "nearest_gateway_port": port_match["nearest_gateway_port"],
            "nearest_gateway_distance_km": port_match["nearest_gateway_distance_km"],
            "status": "VERIFIED_INLAND_LOGISTICS",
            "provenance": port_match["source"],
        }