import unittest
from backend.engine.scan_guards import (
    PricePoint,
    assert_geocode_within_anchor,
    detect_sector_drift,
    evaluate_send_gate,
    filter_and_score_prices,
    is_valid_webcam_match,
    normalize_occupancy_payload,
    resolve_structural_floor,
    should_include_otc_fx_spread,
)


class TestDec27Regressions(unittest.TestCase):
    def test_pueblo_copper_pipe_and_english_tea_dropped(self):
        osm = {"restaurant": 22, "retail": 18, "cafe": 9, "shop": 14}
        pts = [PricePoint(15.0, "Plumbing & Home Improvement Supplies", "copper pipe 10ft")] * 74
        pts += [PricePoint(42.0, "restaurant", "dinner entree")] * 20
        pts += [PricePoint(18.0, "British Specialty Foods", "English tea box")] * 4
        res = filter_and_score_prices(pts, osm)
        self.assertEqual(res.verified_listings, 20)
        self.assertEqual(res.median_ticket, 42.0)

    def test_herald_square_wholesale_blocked(self):
        osm = {"retail": 60, "apparel": 40, "restaurant": 35}
        pts = [PricePoint(3.10, "Fresh Produce Wholesale", "bulk cabbage")] * 40
        pts += [PricePoint(65.0, "apparel", "jacket")] * 25
        res = filter_and_score_prices(pts, osm)
        self.assertEqual(res.verified_listings, 25)
        self.assertGreater(res.median_ticket, 50.0)

    def test_le_jeune_single_300_outlier_trimmed(self):
        osm = {"retail": 18, "restaurant": 10}
        pts = [PricePoint(p, "apparel", "shirt") for p in [18, 20, 22, 24, 25, 21, 19, 23, 26, 20]]
        pts += [PricePoint(300.0, "electronics", "flagship unit")]
        res = filter_and_score_prices(pts, osm)
        self.assertEqual(res.dropped_small_sectors, ["electronics (n=1)"])
        self.assertLess(res.median_ticket, 30.0)

    def test_oba_akran_35x_drift_caught(self):
        alerts = detect_sector_drift(
            current_sector_medians={"home_kitchen": (41653.0, 12)},
            prior_sector_medians={"home_kitchen": (1182.0, 2)},
        )
        self.assertTrue(alerts and "SECTOR_DRIFT:home_kitchen" in alerts[0])

    def test_herald_square_and_poway_scope_floor(self):
        scope = resolve_structural_floor(
            web_stall_count=1,
            osm_building_count=78,
            osm_commercial_nodes=209,
            osm_building_area_sqm=45000.0,
        )
        self.assertEqual(scope.scope_source, "OVERPASS_FLOOR")
        self.assertTrue(scope.clamped_warning)
        self.assertGreaterEqual(scope.effective_stalls, 100)

    def test_saya_piazza_gla_override_labeled_calibrated(self):
        scope = resolve_structural_floor(
            web_stall_count=2,
            osm_building_count=2,
            osm_commercial_nodes=29,
            osm_building_area_sqm=2735.0,
            verified_gla_sqm=18580.6,
        )
        self.assertEqual(scope.scope_source, "VERIFIED_GLA_CALIBRATED")
        self.assertFalse(scope.clamped_warning)
        self.assertGreater(scope.effective_stalls, 100)

    def test_occupancy_never_fakes_live(self):
        sig = normalize_occupancy_payload(
            gmaps_observed_pct=None,
            osm_schedule_open_pct=33.0,
            osm_schedule_count=2,
        )
        self.assertEqual(sig.occupancy_source, "UNAVAILABLE")
        self.assertIsNone(sig.observed_occupancy_pct)

    def test_clarington_webcam_rejected_for_toronto(self):
        ok = is_valid_webcam_match(
            target_lat=43.6487,
            target_lon=-79.3776,
            cam_lat=43.6490,
            cam_lon=-79.3778,
            cam_title="WINDY_V3 (Clarington)",
            expected_city_tokens=("toronto", "yonge", "financial district"),
            banned_mismatched_tokens=("clarington",),
        )
        self.assertFalse(ok)

    def test_geocode_drift_rejected(self):
        with self.assertRaises(ValueError):
            assert_geocode_within_anchor(
                25.8556, -80.2667, 25.7366, -80.2630, label="3600 S Le Jeune Rd"
            )

    def test_otc_fx_hidden_outside_ngn(self):
        self.assertTrue(should_include_otc_fx_spread("NGN"))
        self.assertFalse(should_include_otc_fx_spread("USD"))
        self.assertFalse(should_include_otc_fx_spread("INR"))

    def test_send_gate_blocks_48_yonge_zero(self):
        gate = evaluate_send_gate(
            ref_id="1N-2B9B-261227-952F87",
            tier="UNVERIFIED_ZERO",
            coverage_pct=0.0,
            verified_listings=0,
            median_ticket=0.0,
            scope_source="WEB_EMPIRICAL",
            clamped_warning=False,
            basket_flags=["NO_ELIGIBLE_LISTINGS_AFTER_SANITIZE"],
            occupancy_source="UNAVAILABLE",
            expected_date_yymmdd="261228",
        )
        self.assertFalse(gate.sendable)
        self.assertIn("NON_FULL_LIVE_TIER:UNVERIFIED_ZERO", gate.blockers)


if __name__ == "__main__":
    unittest.main()
