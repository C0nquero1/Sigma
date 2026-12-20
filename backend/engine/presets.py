"""
1ntegr / Sigma — Personalized Business Dashboard & Streamlined Export Presets.

Rules:
- ZERO data removal: every mode retains 100% of underlying corridor telemetry.
- Streamlined lens: personalizes section ordering, KPI emphasis, section headings,
  nav labels, default alert focus, and detailed export structure per business mode.
- Zero-migration compatible: maps all 9 new mode IDs/labels AND all 8 legacy
  BUSINESS_TYPES strings cleanly, falling back to "general" safely.
"""

from __future__ import annotations

from copy import deepcopy
from typing import Any, Dict, List, Optional

PRESET_VERSION = "1.1.0"

ALL_SECTION_IDS: List[str] = ["velocity", "footfall", "fx", "actions"]
ALL_EXPORT_MODULES: List[str] = ["velocity", "demand", "market", "actions"]

MODE_PRESETS: Dict[str, Dict[str, Any]] = {
    "retail_operator": {
        "id": "retail_operator",
        "group": "Core Commercial & Advisory",
        "label": "Retail Operators",
        "short_label": "Retail Ops",
        "description": (
            "Store operators timing stock, staffing, promos, and markdowns "
            "against live walk-in demand."
        ),
        "dashboard": {
            "subtitle": "Storefront demand, peak trading windows & street clearing prices",
            "section_order": ["footfall", "velocity", "fx", "actions"],
            "nav_labels": {
                "velocity": "Storefront Cashflow",
                "footfall": "Walk-In Demand & Peaks",
                "fx": "Street Price & FX",
                "actions": "Stock & Shift Actions",
            },
            "section_tags": {
                "velocity": "CASHFLOW & SPEND VELOCITY",
                "footfall": "WALK-IN DEMAND, DWELL & PEAKS",
                "fx": "LOCAL CLEARING PRICES & FX PASS-THROUGH",
                "actions": "STOCK, STAFFING & MARKDOWN PROTOCOL",
            },
            "section_titles": {
                "velocity": "Live Money Moving Around {businessName}",
                "footfall": "Walk-In Buyers & Peak Shift Windows",
                "fx": "Price Pressure & Clearing Reality Outside Your Door",
                "actions": "Today's Stock, Shift & Pricing Playbook",
            },
            "synthesis_focus": "Prioritize peak shift staffing, stock timing, and markdown pressure.",
            "default_alert_keys": ["peakTime", "clearingDelta", "morningPulse", "congestion", "streetFx"],
        },
        "export": {
            "title_suffix": "Retail Operations & Storefront Demand Brief",
            "module_order": ["demand", "velocity", "market", "actions"],
            "executive_focus": (
                "Lead with walk-in buyer volume, peak shift windows, spend velocity, "
                "clearing price resistance, and immediate stock/staffing directives — "
                "followed by complete corridor telemetry."
            ),
            "sheet_names": {
                "velocity": "Cash_Velocity",
                "demand": "WalkIn_Demand",
                "market": "Clearing_Prices",
                "actions": "Ops_Actions",
            },
            "recommended_formats": ["PDF", "XLSX", "CSV", "JSON"],
        },
    },
    "cre_broker": {
        "id": "cre_broker",
        "group": "Core Commercial & Advisory",
        "label": "CRE Retail Brokers",
        "short_label": "CRE Brokers",
        "description": (
            "Leasing brokers and tenant reps defending rents, pitching listings, "
            "and comparing competing corridors."
        ),
        "dashboard": {
            "subtitle": "Leasing-grade street demand, corridor comps & rent defensibility",
            "section_order": ["footfall", "fx", "velocity", "actions"],
            "nav_labels": {
                "velocity": "Spend Density / Hr",
                "footfall": "Corridor Buyer Depth",
                "fx": "Rent & Price Tier",
                "actions": "Pitch & Leasing Proof",
            },
            "section_tags": {
                "velocity": "TRADING SPEND DENSITY & SETTLEMENT",
                "footfall": "VERIFIED BUYER TRAFFIC & DWELL",
                "fx": "PRICE TIER, REALITY DELTA & FX",
                "actions": "LEASING & CLIENT-PITCH TALKING POINTS",
            },
            "section_titles": {
                "velocity": "Verified Trading Spend on {businessName}'s Corridor",
                "footfall": "Active Buyer Traffic & Peak Leasing Hours",
                "fx": "Corridor Price Power vs. Quarterly Averages",
                "actions": "Client-Ready Leasing Arguments for {businessName}",
            },
            "synthesis_focus": "Frame metrics for tenant pitches, rent defense, and corridor comparisons.",
            "default_alert_keys": ["morningPulse", "congestion", "clearingDelta", "peakTime", "streetFx"],
        },
        "export": {
            "title_suffix": "Leasing & Pitch-Deck Corridor Dossier",
            "module_order": ["demand", "market", "velocity", "actions"],
            "executive_focus": (
                "Structure for tenant-rep and landlord pitch decks: buyer depth, dwell, "
                "price tier vs. submarket averages, spend density, and full corridor data."
            ),
            "sheet_names": {
                "velocity": "Spend_Density",
                "demand": "Corridor_Traffic",
                "market": "Rent_Price_Comps",
                "actions": "Pitch_Points",
            },
            "recommended_formats": ["PDF", "XLSX", "CSV", "JSON"],
        },
    },
    "investor_developer": {
        "id": "investor_developer",
        "group": "Core Commercial & Advisory",
        "label": "Investors / REITs & Developers",
        "short_label": "Investors / REITs",
        "description": (
            "Acquisition teams, REITs, and mixed-use developers underwriting demand, "
            "clearing prices, and pre-leasing timing."
        ),
        "dashboard": {
            "subtitle": "Underwriting ground truth, Reality Delta & capital-velocity risk",
            "section_order": ["velocity", "fx", "footfall", "actions"],
            "nav_labels": {
                "velocity": "Cash Velocity Yield",
                "footfall": "Buyer Depth & Dwell",
                "fx": "Delta & FX Risk",
                "actions": "IC & Leasing Signals",
            },
            "section_tags": {
                "velocity": "GROSS CORRIDOR CASH VELOCITY",
                "footfall": "SUSTAINED DEMAND & CONGESTION",
                "fx": "CLEARING PRICES, FX RISK & REALITY DELTA",
                "actions": "UNDERWRITING & PRE-LEASING SIGNALS",
            },
            "section_titles": {
                "velocity": "Capital Velocity Moving Through {businessName}'s Zone",
                "footfall": "Sustained Buyer Depth & Absorption Patterns",
                "fx": "Pricing Stability, FX Spread & Reality Delta",
                "actions": "Underwriting Actions & Risk Checks for {businessName}",
            },
            "synthesis_focus": "Highlight divergence from historical baselines (Reality Delta), yield durability, and FX risk.",
            "default_alert_keys": ["clearingDelta", "streetFx", "morningPulse", "congestion", "peakTime"],
        },
        "export": {
            "title_suffix": "Investment Committee & Underwriting Brief",
            "module_order": ["velocity", "market", "demand", "actions"],
            "executive_focus": (
                "Emphasize risk-adjusted cash velocity, Reality Delta vs. lagged research, "
                "clearing price stability, FX spread exposure, and full empirical tables."
            ),
            "sheet_names": {
                "velocity": "Capital_Velocity",
                "demand": "Buyer_Depth",
                "market": "Underwriting_Delta",
                "actions": "IC_Signals",
            },
            "recommended_formats": ["XLSX", "PDF", "CSV", "JSON"],
        },
    },
    "market_research": {
        "id": "market_research",
        "group": "Core Commercial & Advisory",
        "label": "Market Research / Consultancies",
        "short_label": "Research",
        "description": (
            "Research firms and consultancies embedding live street-level telemetry "
            "and verifiable citations into client reports."
        ),
        "dashboard": {
            "subtitle": "Full-depth auditable telemetry, variance & Living Citations",
            "section_order": ["fx", "velocity", "footfall", "actions"],
            "nav_labels": {
                "velocity": "Velocity Time-Series",
                "footfall": "Buyer Sample & Dwell",
                "fx": "Variance, FX & Delta",
                "actions": "Key Findings & Brief",
            },
            "section_tags": {
                "velocity": "EMPIRICAL VELOCITY & SETTLEMENT SERIES",
                "footfall": "OBSERVED FOOTFALL, DWELL & CONVERSION",
                "fx": "REALITY DELTA, CLEARING PRICES & FX SPREAD",
                "actions": "CLIENT-READY SYNTHESIS & FINDINGS",
            },
            "section_titles": {
                "velocity": "Auditable Cash Velocity Around {businessName}",
                "footfall": "Observed Buyer Sample & Hourly Distribution",
                "fx": "Variance vs. Baseline, FX Spread & Clearing Prices",
                "actions": "Research Findings & Directives for {businessName}",
            },
            "synthesis_focus": "Emphasize baseline variance, empirical verification scope, and citation-ready evidence.",
            "default_alert_keys": ["clearingDelta", "streetFx", "morningPulse", "peakTime", "congestion"],
        },
        "export": {
            "title_suffix": "Auditable Market Research & Empirical Data Pack",
            "module_order": ["market", "velocity", "demand", "actions"],
            "executive_focus": (
                "Lead with methodology scope, Reality Delta variance, FX/price distributions, "
                "full time-series tables, and complete empirical telemetry for client reuse."
            ),
            "sheet_names": {
                "velocity": "Velocity_Series",
                "demand": "Observed_Footfall",
                "market": "Empirical_Delta",
                "actions": "Research_Findings",
            },
            "recommended_formats": ["JSON", "CSV", "XLSX", "PDF"],
        },
    },
    "city_planner": {
        "id": "city_planner",
        "group": "Core Commercial & Advisory",
        "label": "City Planners / Precinct Teams",
        "short_label": "City Planning",
        "description": (
            "Municipal planners, urbanism studios, and precinct teams measuring corridor "
            "activation, policy impact, and revitalization."
        ),
        "dashboard": {
            "subtitle": "Corridor activation, pedestrian/buyer flow & before/after impact",
            "section_order": ["footfall", "velocity", "fx", "actions"],
            "nav_labels": {
                "velocity": "Trader Turnover / Hr",
                "footfall": "Activation & Congestion",
                "fx": "Corridor Price Health",
                "actions": "Precinct Actions",
            },
            "section_tags": {
                "velocity": "LOCAL TRADER TURNOVER & VITALITY",
                "footfall": "CORRIDOR ACTIVATION, DWELL & CONGESTION",
                "fx": "PRICE ACCESSIBILITY, FX & BASELINE DELTA",
                "actions": "REVITALIZATION & POLICY EVIDENCE PROTOCOL",
            },
            "section_titles": {
                "velocity": "Estimated Trader Turnover Around {businessName}",
                "footfall": "Street Activation, Dwell & Peak Congestion",
                "fx": "Economic Vitality & Baseline Change",
                "actions": "Precinct Activation Actions for {businessName}",
            },
            "synthesis_focus": "Translate commerce metrics into corridor activation, daypart equity, and before/after evidence.",
            "default_alert_keys": ["congestion", "morningPulse", "peakTime", "clearingDelta", "streetFx"],
        },
        "export": {
            "title_suffix": "Urban Corridor Activation & Policy Evidence Report",
            "module_order": ["demand", "velocity", "market", "actions"],
            "executive_focus": (
                "Translate street commerce into plain-language civic evidence: corridor activation, "
                "peak congestion equity, trader-zone turnover, and complete telemetry appendix."
            ),
            "sheet_names": {
                "velocity": "Trader_Turnover",
                "demand": "Activation_Curves",
                "market": "Vitality_Delta",
                "actions": "Policy_Signals",
            },
            "recommended_formats": ["PDF", "CSV", "JSON", "XLSX"],
        },
    },
    "fmcg_distributor": {
        "id": "fmcg_distributor",
        "group": "Dense Street-Market & Cash-Economy Hubs",
        "label": "FMCG Distributors",
        "short_label": "FMCG",
        "description": (
            "Fast-moving goods distributors pricing SKUs, prioritizing van routes, "
            "and tracking high-velocity street market hubs."
        ),
        "dashboard": {
            "subtitle": "Market-hub clearing prices, cash velocity & replenishment priority",
            "section_order": ["fx", "velocity", "footfall", "actions"],
            "nav_labels": {
                "velocity": "Cash Absorption / Hr",
                "footfall": "Active Market Buyers",
                "fx": "Clearing & FX Cost",
                "actions": "Route & Dispatch",
            },
            "section_tags": {
                "velocity": "MARKET CASH ABSORPTION VELOCITY",
                "footfall": "BUYER CONGESTION & DISPATCH WINDOWS",
                "fx": "WHOLESALE CLEARING & FX REPLACEMENT COST",
                "actions": "REPLENISHMENT, PRICING & DISPATCH ACTIONS",
            },
            "section_titles": {
                "velocity": "Cash Absorption Velocity Around {businessName}",
                "footfall": "Market Buyer Load & Best Dispatch Hours",
                "fx": "Clearing Price Dispersion & FX Cost Pressure",
                "actions": "Route & Pricing Directives for {businessName}",
            },
            "synthesis_focus": "Lead with replacement-cost FX pressure, clearing-price shifts, and high-velocity restock windows.",
            "default_alert_keys": ["streetFx", "clearingDelta", "peakTime", "congestion", "morningPulse"],
        },
        "export": {
            "title_suffix": "FMCG Route, Pricing & Market-Velocity Brief",
            "module_order": ["market", "velocity", "demand", "actions"],
            "executive_focus": (
                "Prioritize clearing-price dispersion, FX replacement-cost pressure, "
                "cash absorption velocity, dispatch windows, and full market telemetry."
            ),
            "sheet_names": {
                "velocity": "Cash_Absorption",
                "demand": "Market_Traffic",
                "market": "FX_And_Clearing",
                "actions": "Dispatch_Plan",
            },
            "recommended_formats": ["XLSX", "PDF", "CSV", "JSON"],
        },
    },
    "retail_chain": {
        "id": "retail_chain",
        "group": "Dense Street-Market & Cash-Economy Hubs",
        "label": "Retail Chains (Multi-Branch)",
        "short_label": "Retail Chains",
        "description": (
            "Multi-branch retail networks benchmarking branch corridors, reallocating "
            "stock, and vetting expansion sites."
        ),
        "dashboard": {
            "subtitle": "Cross-branch corridor benchmarks, demand shifts & expansion signals",
            "section_order": ["velocity", "footfall", "fx", "actions"],
            "nav_labels": {
                "velocity": "Branch Cashflow",
                "footfall": "Branch Buyer Volume",
                "fx": "Local Basket & FX",
                "actions": "Network Allocation",
            },
            "section_tags": {
                "velocity": "BRANCH CORRIDOR CASHFLOW VELOCITY",
                "footfall": "BRANCH TRAFFIC, CONVERSION & PEAKS",
                "fx": "LOCAL BASKET CLEARING & FX PASS-THROUGH",
                "actions": "CROSS-BRANCH STOCK & PROMO PROTOCOL",
            },
            "section_titles": {
                "velocity": "Branch Corridor Cashflow — {businessName}",
                "footfall": "Branch Footfall, Conversion & Peak Windows",
                "fx": "Local Clearing Prices & FX Pass-Through",
                "actions": "HQ Allocation & Branch Actions for {businessName}",
            },
            "synthesis_focus": "Emphasize branch corridor readiness, conversion efficiency, and cross-branch inventory/promo shifts.",
            "default_alert_keys": ["morningPulse", "peakTime", "clearingDelta", "congestion", "streetFx"],
        },
        "export": {
            "title_suffix": "Multi-Branch Network & Corridor Benchmark Report",
            "module_order": ["velocity", "demand", "market", "actions"],
            "executive_focus": (
                "Summarize corridor cashflow vs. benchmarks, conversion and peak demand windows, "
                "local basket clearing prices, and stock/promo actions across branches."
            ),
            "sheet_names": {
                "velocity": "Branch_Velocity",
                "demand": "Branch_Footfall",
                "market": "Basket_And_FX",
                "actions": "HQ_Actions",
            },
            "recommended_formats": ["XLSX", "PDF", "CSV", "JSON"],
        },
    },
    "telecom_agency_banking": {
        "id": "telecom_agency_banking",
        "group": "Dense Street-Market & Cash-Economy Hubs",
        "label": "Telecom / Agency-Banking Networks",
        "short_label": "Telecom / Agents",
        "description": (
            "Mobile-money, agency-banking, and telecom operators optimizing float "
            "liquidity, agent placement, and cash-in/cash-out peaks."
        ),
        "dashboard": {
            "subtitle": "Cash liquidity velocity, FX spreads & agent-density hotspots",
            "section_order": ["velocity", "fx", "footfall", "actions"],
            "nav_labels": {
                "velocity": "Liquidity Velocity",
                "footfall": "Agent Demand Load",
                "fx": "Street FX Spread",
                "actions": "Float Rebalancing",
            },
            "section_tags": {
                "velocity": "HOURLY CASH LIQUIDITY VELOCITY",
                "footfall": "TRANSACTING CROWD & PEAK CASH WINDOWS",
                "fx": "INFORMAL FX SPREAD & CLEARING TELEMETRY",
                "actions": "FLOAT REBALANCING & AGENT PROTOCOL",
            },
            "section_titles": {
                "velocity": "Cash Liquidity Velocity Around {businessName}",
                "footfall": "Peak Cash-In / Cash-Out Windows & Crowd Load",
                "fx": "Live Street FX Spread & Rate Pressure",
                "actions": "Float & Agent Deployment Actions for {businessName}",
            },
            "synthesis_focus": "Lead with hourly cash liquidity velocity, street FX spreads, and float-rebalancing peaks.",
            "default_alert_keys": ["streetFx", "peakTime", "congestion", "morningPulse", "clearingDelta"],
        },
        "export": {
            "title_suffix": "Cash Liquidity, FX & Agent-Network Intelligence Pack",
            "module_order": ["velocity", "market", "demand", "actions"],
            "executive_focus": (
                "Focus on hourly liquidity velocity, informal FX spreads, peak cash-in/out "
                "congestion windows, and float-rebalancing directives — plus full telemetry."
            ),
            "sheet_names": {
                "velocity": "Liquidity_Velocity",
                "demand": "Cash_Peak_Windows",
                "market": "FX_Spreads",
                "actions": "Float_Actions",
            },
            "recommended_formats": ["XLSX", "JSON", "CSV", "PDF"],
        },
    },
    "commercial_landlord": {
        "id": "commercial_landlord",
        "group": "Dense Street-Market & Cash-Economy Hubs",
        "label": "Commercial Landlords",
        "short_label": "Landlords",
        "description": (
            "Shop, plaza, and market-hub landlords tracking footfall yield, "
            "tenant-mix fit, and rent-renewal leverage."
        ),
        "dashboard": {
            "subtitle": "Rent-pricing leverage, buyer traffic & plaza corridor health",
            "section_order": ["footfall", "velocity", "fx", "actions"],
            "nav_labels": {
                "velocity": "Tenant Zone Velocity",
                "footfall": "Frontage Traffic",
                "fx": "Rent & Price Power",
                "actions": "Renewal & Mix",
            },
            "section_tags": {
                "velocity": "TENANT ZONE CASH VELOCITY",
                "footfall": "FRONTAGE BUYERS, DWELL & CONGESTION",
                "fx": "CLEARING PRICE LEVEL & TENANT FX PRESSURE",
                "actions": "LEASE RENEWAL & TENANT-MIX PROTOCOL",
            },
            "section_titles": {
                "velocity": "Cash Velocity Outside {businessName}'s Units",
                "footfall": "Frontage Buyer Traffic & Plaza Peak Hours",
                "fx": "Corridor Price Resilience & Tenant Cost Pressure",
                "actions": "Renewal & Vacancy Actions for {businessName}",
            },
            "synthesis_focus": "Frame frontage demand, cash velocity, and tenant cost pressure around lease renewal leverage.",
            "default_alert_keys": ["morningPulse", "congestion", "clearingDelta", "peakTime", "streetFx"],
        },
        "export": {
            "title_suffix": "Landlord Yield, Renewal & Corridor Evidence Brief",
            "module_order": ["demand", "velocity", "market", "actions"],
            "executive_focus": (
                "Arm lease renewals and vacant-unit pitches with frontage traffic, tenant-zone "
                "cash velocity, price resilience, and complete corridor telemetry."
            ),
            "sheet_names": {
                "velocity": "Tenant_Velocity",
                "demand": "Frontage_Traffic",
                "market": "Price_Resilience",
                "actions": "Renewal_Actions",
            },
            "recommended_formats": ["PDF", "XLSX", "CSV", "JSON"],
        },
    },
    "general": {
        "id": "general",
        "group": "Default",
        "label": "All-Purpose Corridor View",
        "short_label": "General",
        "description": "Balanced view across all live street telemetry signals.",
        "dashboard": {
            "subtitle": "Complete live street telemetry across all commercial signals",
            "section_order": ["velocity", "footfall", "fx", "actions"],
            "nav_labels": {
                "velocity": "Cashflow & Clearing",
                "footfall": "Footfall & Congestion",
                "fx": "Street FX & Pricing",
                "actions": "AI Pointers & Actions",
            },
            "section_tags": {
                "velocity": "CASHFLOW & SETTLEMENT VELOCITY",
                "footfall": "FOOTFALL, DWELL & LIVE CONGESTION",
                "fx": "STREET FX, CLEARING PRICES & REALITY DELTA",
                "actions": "DAILY EXECUTION PROTOCOL & SIGNAL FEED",
            },
            "section_titles": {
                "velocity": "Live Money Moving Around {businessName}",
                "footfall": "Who Is on the Ground & When Traffic Peaks",
                "fx": "Live Pricing Power & FX Reality on the Street",
                "actions": "Actionable Pointers for {businessName}",
            },
            "synthesis_focus": "Balanced readout across all live street telemetry signals.",
            "default_alert_keys": ["morningPulse", "peakTime", "streetFx", "congestion", "clearingDelta"],
        },
        "export": {
            "title_suffix": "Full Corridor Intelligence Brief",
            "module_order": ["velocity", "demand", "market", "actions"],
            "executive_focus": "Balanced brief covering all live street telemetry metrics.",
            "sheet_names": {
                "velocity": "Cash_Velocity",
                "demand": "Demand_Footfall",
                "market": "Market_Pricing",
                "actions": "AI_Actions",
            },
            "recommended_formats": ["PDF", "XLSX", "CSV", "JSON"],
        },
    },
}

LABEL_TO_MODE: Dict[str, str] = {}
for _k, _v in MODE_PRESETS.items():
    LABEL_TO_MODE[_k.lower()] = _k
    LABEL_TO_MODE[_v["label"].lower()] = _k
    LABEL_TO_MODE[_v["short_label"].lower()] = _k

# Legacy 8 BUSINESS_TYPES mapped cleanly for existing users
LABEL_TO_MODE.update({
    "retail & consumer": "retail_operator",
    "wholesale & distribution": "fmcg_distributor",
    "food & hospitality": "retail_operator",
    "electronics & tech": "retail_operator",
    "apparel & textiles": "retail_chain",
    "logistics & mobility": "fmcg_distributor",
    "financial & agency": "telecom_agency_banking",
    "services & clinics": "retail_operator",
})

DEFAULT_MODE = "general"


def resolve_mode_id(value: Optional[str]) -> str:
    if not value:
        return DEFAULT_MODE
    return LABEL_TO_MODE.get(str(value).strip().lower(), DEFAULT_MODE)


def is_valid_mode(value: Optional[str]) -> bool:
    if not value:
        return False
    norm = str(value).strip().lower()
    return norm in MODE_PRESETS or norm in LABEL_TO_MODE


def get_preset(value: Optional[str]) -> Dict[str, Any]:
    return deepcopy(MODE_PRESETS[resolve_mode_id(value)])


def list_presets(include_general: bool = False) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for key, p in MODE_PRESETS.items():
        if key == "general" and not include_general:
            continue
        out.append({
            "id": p["id"],
            "group": p["group"],
            "label": p["label"],
            "short_label": p["short_label"],
            "description": p["description"],
            "section_order": p["dashboard"]["section_order"],
            "recommended_formats": p["export"]["recommended_formats"],
        })
    return out


def apply_preset(payload: Dict[str, Any], value: Optional[str]) -> Dict[str, Any]:
    preset = get_preset(value)
    result = deepcopy(payload)
    result["_preset"] = {
        "version": PRESET_VERSION,
        "mode": preset["id"],
        "label": preset["label"],
        "short_label": preset["short_label"],
        "data_completeness": "full_all_metrics_preserved",
        "dashboard": preset["dashboard"],
        "export": preset["export"],
    }
    return result
