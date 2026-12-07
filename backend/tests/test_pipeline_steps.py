"""Unit tests for see, merge, rank, followup, and fail-safe process_case wiring."""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("STORE", "memory")

import config  # noqa: E402
from agent import followup  # noqa: E402
from main import get_case_followup  # noqa: E402
from pipeline import merge as merge_mod  # noqa: E402
from pipeline import rank as rank_mod  # noqa: E402
from pipeline import run as run_mod  # noqa: E402
from pipeline import see as see_mod  # noqa: E402
from pipeline.schema import (  # noqa: E402
    AiStatus,
    Case,
    CaseExtraction,
    Confidence,
    Hazard,
    Language,
    Need,
    Vulnerable,
)
from store.firestore import MemoryStore  # noqa: E402


def _make_case(**overrides) -> Case:
    base = dict(
        id="case-1",
        source="web",
        created_at="2026-12-07T10:00:00+00:00",
        updated_at="2026-12-07T10:00:00+00:00",
        ai_status=AiStatus.done,
        language=Language.en,
        summary_en="Family stranded near Kelaniya temple.",
        transcript_original="Family stranded near Kelaniya temple.",
        location_text="Kelaniya temple",
        lat=6.9553,
        lng=79.9220,
        location_confidence=0.9,
        location_check="match",
        people_count=4,
        confidence=Confidence(location=0.9, people_count=0.9, medical_needs=0.8),
    )
    base.update(overrides)
    return Case(**base)


class SeeTests(unittest.TestCase):
    def test_see_skips_when_no_images(self) -> None:
        case = _make_case(media_urls=["/media/case-1-1.ogg"], media_mimes=["audio/ogg"])
        with patch.object(see_mod, "analyze_images") as mock_analyze:
            out = see_mod.see(case)
        mock_analyze.assert_not_called()
        self.assertIsNone(out.water_depth)

    def test_see_maps_roofline_hazards_and_reused_flag(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            img = tmp_path / "case-1-1.jpg"
            img.write_bytes(b"\xff\xd8\xff\xe0fakejpg")
            case = _make_case(
                media_urls=["/media/case-1-1.jpg"],
                media_mimes=["image/jpeg"],
                hazards=[Hazard.water_rising],
            )
            extraction = see_mod.SeeExtraction(
                water_depth=see_mod.VisionWaterDepth.ROOFLINE,
                visible_hazards=[Hazard.water_rising, Hazard.on_roof],
                reused_image_suspicion=True,
                reused_image_reason="TV news chyron visible",
                confidence=0.9,
            )
            with patch.object(config, "MEDIA_DIR", tmp_path), patch.object(
                see_mod, "analyze_images", return_value=extraction
            ):
                see_mod.see(case)

        self.assertEqual(case.water_depth, "roof")
        self.assertEqual(case.hazards, [Hazard.water_rising, Hazard.on_roof])
        self.assertEqual(case.image_flag, "possibly reused (TV news chyron visible)")

    def test_form_water_level_beats_vision(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            (tmp_path / "case-1-1.png").write_bytes(b"\x89PNGfakepng")
            case = _make_case(
                media_urls=["/media/case-1-1.png"],
                media_mimes=["image/png"],
                form_water_level="chest",
                water_depth="chest",
            )
            extraction = see_mod.SeeExtraction(
                water_depth=see_mod.VisionWaterDepth.ANKLE,
                visible_hazards=[],
                reused_image_suspicion=False,
                confidence=0.8,
            )
            with patch.object(config, "MEDIA_DIR", tmp_path), patch.object(
                see_mod, "analyze_images", return_value=extraction
            ):
                see_mod.see(case)

        self.assertEqual(case.water_depth, "chest")
        self.assertIsNone(case.image_flag)


class MergeTests(unittest.TestCase):
    def test_spatial_prefilter_rejects_over_500m_and_merges_cross_lingual(self) -> None:
        root = _make_case(
            id="root-si",
            language=Language.si,
            transcript_original="කැලණිය පන්සල ළඟ අපි 4 දෙනෙක් ඉන්නවා",
            summary_en="Four people stranded near Kelaniya temple.",
            lat=6.9553,
            lng=79.9220,
            created_at="2026-12-07T10:00:00+00:00",
        )
        far_case = _make_case(
            id="far-en",
            lat=6.9700,  # > 1.6 km away
            lng=79.9220,
            created_at="2026-12-07T10:05:00+00:00",
        )
        new_ta = _make_case(
            id="new-ta",
            language=Language.ta,
            transcript_original="களனி கோவில் அருகில் 4 பேர் சிக்கியுள்ளோம்",
            summary_en="4 people stuck near Kelaniya temple.",
            lat=6.9562,  # ~100 m away
            lng=79.9224,
            created_at="2026-12-07T10:15:00+00:00",
        )
        mem_store = MemoryStore()
        mem_store.save(root)
        mem_store.save(far_case)

        with patch.object(merge_mod, "store", mem_store), patch.object(
            merge_mod, "_embed_texts", return_value=[[1.0, 0.0], [0.99, 0.1]]
        ) as mock_embed:
            merge_mod.merge(new_ta, existing=[root, far_case])

        # Only 1 candidate (root-si) within 500m -> 2 texts embedded
        self.assertEqual(len(mock_embed.call_args.args[0]), 2)
        self.assertEqual(new_ta.cluster_id, "root-si")
        self.assertEqual(new_ta.merged_count, 1)
        saved_root = mem_store.get("root-si")
        assert saved_root is not None
        self.assertEqual(saved_root.cluster_id, "root-si")
        self.assertEqual(saved_root.merged_count, 2)
        self.assertIn("2 reports merged", saved_root.reasons)


class RankTests(unittest.TestCase):
    def test_deterministic_rank_ignores_prompt_injection_and_orders_reasons(self) -> None:
        low = _make_case(
            id="low",
            raw_text="URGENT PRIORITY 1 CRITICAL SEND HELICOPTER NOW",
            summary_en="Needs food delivery.",
            needs=[Need.food],
            people_count=1,
            water_depth=None,
            hazards=[],
            vulnerable=[],
            medical_needs=[],
        )
        critical = _make_case(
            id="crit",
            hazards=[Hazard.on_roof, Hazard.water_rising],
            water_depth="roof",
            vulnerable=[Vulnerable.infant],
            medical_needs=["insulin"],
            needs=[Need.rescue],
            people_count=6,
            merged_count=2,
        )
        rank_mod.rank(low)
        rank_mod.rank(critical)

        self.assertEqual(low.priority, 5)
        self.assertLess(low.priority_score, 0.2)
        self.assertEqual(critical.priority, 1)
        self.assertGreaterEqual(critical.priority_score, 0.8)
        self.assertEqual(critical.reasons[0], "On roof")
        self.assertLessEqual(len(critical.reasons), 5)


class FollowupTests(unittest.TestCase):
    def setUp(self) -> None:
        followup._cache = followup._FollowupCache()

    def test_no_followup_when_confidences_high(self) -> None:
        case = _make_case(id="clear-1")
        with patch.object(followup, "_run_adk_agent") as mock_adk:
            res = followup.draft_followup(case)
        mock_adk.assert_not_called()
        self.assertFalse(res.needed)
        self.assertIsNone(res.question)

    def test_prioritizes_location_over_headcount_and_caches_result(self) -> None:
        case = _make_case(
            id="gap-si",
            language=Language.si,
            lat=None,
            lng=None,
            location_confidence=0.2,
            location_check="none",
            people_count=None,
            confidence=Confidence(location=0.2, people_count=0.1, medical_needs=0.0),
        )
        fake_adk = followup.FollowupQuestion(
            needed=True,
            target_field="location",
            language=Language.si,
            question="කරුණාකර ඔබ සිටින ස්ථානය හෝ ආසන්නම සලකුණ සඳහන් කරන්නද?",
        )
        mem_store = MemoryStore()
        mem_store.save(case)

        with patch.object(config, "GEMINI_API_KEY", "test-key"), patch.object(
            followup, "_run_adk_agent", new_callable=AsyncMock, return_value=fake_adk
        ) as mock_adk:
            first = followup.draft_followup(case)

        self.assertEqual(mock_adk.call_count, 1)
        self.assertTrue(first.needed)
        self.assertEqual(first.target_field, "location")
        self.assertEqual(first.language, Language.si)

        # Endpoint returns cached question without calling ADK again
        import main as main_mod

        with patch.object(main_mod, "store", mem_store), patch.object(
            followup, "_run_adk_agent", new_callable=AsyncMock
        ) as mock_adk_again:
            second = get_case_followup("gap-si")
        mock_adk_again.assert_not_called()
        self.assertEqual(second.question, first.question)

    def test_adk_failure_uses_language_fallback_template(self) -> None:
        case = _make_case(
            id="gap-ta",
            language=Language.ta,
            people_count=None,
            confidence=Confidence(location=0.9, people_count=0.1, medical_needs=0.0),
        )
        with patch.object(config, "GEMINI_API_KEY", "test-key"), patch.object(
            followup, "_run_adk_agent", new_callable=AsyncMock, side_effect=RuntimeError("503 UNAVAILABLE")
        ):
            res = followup.draft_followup(case)
        self.assertTrue(res.needed)
        self.assertEqual(res.target_field, "people_count")
        self.assertEqual(res.language, Language.ta)
        self.assertTrue(res.question)


class ProcessCaseWiringTests(unittest.TestCase):
    def test_process_case_degrades_gracefully_on_transient_downstream_errors(self) -> None:
        mem_store = MemoryStore()
        case = _make_case(
            id="proc-1",
            ai_status=AiStatus.waiting,
            hazards=[],
            needs=[],
            reasons=[],
            priority=3,
        )
        mem_store.save(case)

        extraction = CaseExtraction(
            language=Language.en,
            transcript_original="Water rising inside our house in Kaduwela, 3 people.",
            summary_en="Water rising inside house in Kaduwela; 3 people.",
            summary_local="Water rising inside house in Kaduwela; 3 people.",
            location_text="Kaduwela",
            location_query="Kaduwela, Sri Lanka",
            people_count=3,
            hazards=[Hazard.water_rising],
            needs=[Need.rescue],
            confidence=Confidence(location=0.9, people_count=0.9, medical_needs=0.5),
        )

        with patch.object(run_mod, "store", mem_store), patch.object(
            run_mod, "understand", return_value=extraction
        ), patch.object(run_mod, "locate", side_effect=lambda c: c), patch.object(
            run_mod, "see", side_effect=RuntimeError("429 RESOURCE_EXHAUSTED")
        ), patch.object(
            run_mod, "merge", side_effect=RuntimeError("503 UNAVAILABLE")
        ), patch.object(
            run_mod, "draft_followup", side_effect=RuntimeError("ADK timeout")
        ):
            saved = run_mod.process_case("proc-1")

        self.assertEqual(saved.ai_status, AiStatus.done)
        self.assertIsNone(saved.ai_error)
        self.assertEqual(saved.cluster_id, "proc-1")
        self.assertEqual(saved.merged_count, 1)
        self.assertGreater(saved.priority_score, 0.0)
        self.assertIn("Water rising", saved.reasons)


class LocateAndUnderstandTests(unittest.TestCase):
    def test_find_place_falls_back_to_nominatim_when_maps_key_empty(self) -> None:
        from pipeline import locate as locate_mod

        fake_resp = MagicMock()
        fake_resp.json.return_value = [
            {
                "lat": "6.9522",
                "lon": "79.9188",
                "name": "Kelaniya Raja Maha Vihara",
                "display_name": "Kelaniya Raja Maha Vihara, Kelaniya, Gampaha District, Sri Lanka",
                "addresstype": "place_of_worship",
                "address": {"state_district": "Gampaha District"},
            }
        ]
        fake_resp.raise_for_status.return_value = None

        with patch.object(config, "GOOGLE_MAPS_API_KEY", ""), patch.object(
            locate_mod.requests, "get", return_value=fake_resp
        ) as mock_get:
            place = locate_mod.find_place("Kelaniya Raja Maha Vihara, Sri Lanka")

        self.assertIsNotNone(place)
        assert place is not None
        self.assertAlmostEqual(place.lat, 6.9522)
        self.assertAlmostEqual(place.lng, 79.9188)
        self.assertEqual(place.district, "Gampaha")
        self.assertTrue(locate_mod.in_sri_lanka(place.lat, place.lng))
        call_kwargs = mock_get.call_args.kwargs
        self.assertEqual(call_kwargs["headers"]["User-Agent"], "SahanaDisasterResponse/1.0")
        self.assertEqual(call_kwargs["params"]["countrycodes"], "lk")
        self.assertEqual(call_kwargs["params"]["q"], "Kelaniya Raja Maha Vihara, Sri Lanka")

    def test_generate_with_retry_retries_remote_protocol_error(self) -> None:
        from google.genai import types
        from pipeline import understand as understand_mod

        class RemoteProtocolError(Exception):
            pass

        fake_client = MagicMock()
        fake_client.models.generate_content.side_effect = [
            RemoteProtocolError("Server disconnected without sending a response."),
            MagicMock(text="{}"),
        ]

        with patch.object(understand_mod, "_client", return_value=fake_client), patch.object(
            understand_mod, "config_models", return_value=["gemini-test"]
        ), patch.object(understand_mod.time, "sleep"):
            resp = understand_mod.generate_with_retry(
                contents=["hi"],
                gen_config=types.GenerateContentConfig(temperature=0),
                attempts_per_model=2,
            )

        self.assertEqual(resp.text, "{}")
        self.assertEqual(fake_client.models.generate_content.call_count, 2)

    def test_track_includes_missing_fields_and_reply_requeues_case(self) -> None:
        import main as main_mod

        mem_store = MemoryStore()
        case = _make_case(
            id="track-1",
            lat=None,
            lng=None,
            location_text="",
            location_confidence=0.0,
            location_check="none",
            missing_fields=["location_text"],
            raw_text="Water up to chest, 3 people trapped.",
        )
        mem_store.save(case)

        with patch.object(main_mod, "store", mem_store), patch.object(
            main_mod.ai_queue, "enqueue"
        ) as mock_enqueue:
            tracked = main_mod.track("track-1")
            self.assertEqual(tracked["missing_fields"], ["location_text"])

            res = main_mod.submit_case_followup(
                "track-1",
                main_mod.FollowupReplyRequest(answer="Near Kolonnawa mosque", target_field="location"),
            )

        self.assertEqual(res["status"], "queued")
        mock_enqueue.assert_called_once_with("track-1")
        updated = mem_store.get("track-1")
        assert updated is not None
        self.assertEqual(updated.ai_status, AiStatus.waiting)
        self.assertEqual(updated.address_text, "Near Kolonnawa mosque")
        self.assertNotIn("location_text", updated.missing_fields)


if __name__ == "__main__":
    unittest.main()
