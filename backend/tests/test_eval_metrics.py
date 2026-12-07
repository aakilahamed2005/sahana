"""Unit tests for eval/metrics.py and eval/run.py."""
from __future__ import annotations

import csv
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
EVAL_DIR = ROOT_DIR / "eval"
if str(EVAL_DIR) not in sys.path:
    sys.path.insert(0, str(EVAL_DIR))

import metrics  # noqa: E402
import run as eval_run  # noqa: E402


class EvalMetricsTests(unittest.TestCase):
    def test_evaluate_case_and_geo_distance(self) -> None:
        gold = {
            "id": "si_01",
            "type": "text",
            "file": "text/si_01.txt",
            "language": "si",
            "people_count": "5",
            "vulnerable": "child;elderly",
            "medical_needs": "insulin",
            "needs": "rescue;medicine",
            "hazards": "water_rising",
            "lat": "6.9553",
            "lng": "79.9220",
            "household_id": "hh-1",
            "priority": "1",
        }
        pred = {
            "ai_status": "done",
            "language": "si",
            "people_count": 5,
            "vulnerable": ["elderly", "child"],
            "medical_needs": ["needs insulin"],
            "needs": ["medicine", "rescue"],
            "hazards": ["water_rising"],
            "lat": 6.9560,
            "lng": 79.9225,
            "cluster_id": "c-1",
            "priority": 1,
            "priority_score": 0.91,
        }
        rec = metrics.evaluate_case(gold, pred, elapsed_s=3.4)
        self.assertEqual(rec["field_accuracy"], 1.0)
        self.assertIsNotNone(rec["geo_error_km"])
        self.assertLess(rec["geo_error_km"], 0.2)
        self.assertTrue(rec["within_1km"])

    def test_merge_f1_and_summarize(self) -> None:
        records = [
            {
                "id": "a",
                "gold_language": "si",
                "ai_status": "done",
                "field_accuracy": 1.0,
                "geo_error_km": 0.2,
                "within_1km": True,
                "gold_household_id": "hh-1",
                "pred_cluster_id": "c-1",
                "gold_priority": 1,
                "pred_priority": 1,
                "pred_priority_score": 0.9,
                "elapsed_s": 2.0,
            },
            {
                "id": "b",
                "gold_language": "en",
                "ai_status": "done",
                "field_accuracy": 0.8,
                "geo_error_km": 0.4,
                "within_1km": True,
                "gold_household_id": "hh-1",
                "pred_cluster_id": "c-1",
                "gold_priority": 1,
                "pred_priority": 1,
                "pred_priority_score": 0.85,
                "elapsed_s": 2.5,
            },
            {
                "id": "c",
                "gold_language": "ta",
                "ai_status": "done",
                "field_accuracy": 1.0,
                "geo_error_km": 2.1,
                "within_1km": False,
                "gold_household_id": "hh-2",
                "pred_cluster_id": "c-2",
                "gold_priority": 3,
                "pred_priority": 3,
                "pred_priority_score": 0.4,
                "elapsed_s": 1.5,
            },
        ]
        summary = metrics.summarize(records)
        self.assertEqual(summary["merge"]["f1"], 1.0)
        self.assertEqual(summary["location_within_1km"], round(2 / 3, 4))
        self.assertEqual(summary["critical_recall_at_10"], 1.0)
        self.assertEqual(summary["field_accuracy_by_language"]["si"], 1.0)
        self.assertEqual(summary["field_accuracy_by_language"]["ta"], 1.0)
        table = metrics.format_summary_table(summary)
        self.assertIn("Duplicate merge F1", table)


class EvalRunTests(unittest.TestCase):
    def test_run_eval_posts_polls_and_writes_results_csv(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            text_file = tmp_path / "case1.txt"
            text_file.write_text("Water rising near Kelaniya temple, 4 people.", encoding="utf-8")

            labels_csv = tmp_path / "labels.csv"
            labels_csv.write_text(
                "id,type,file,language,people_count,vulnerable,medical_needs,needs,hazards,location_text,lat,lng,household_id,priority,notes\n"
                f"c1,text,{text_file},en,4,,,rescue,water_rising,Kelaniya,6.9553,79.9220,hh1,2,\n",
                encoding="utf-8",
            )
            out_csv = tmp_path / "results.csv"

            health_resp = MagicMock()
            health_resp.raise_for_status.return_value = None

            post_resp = MagicMock(ok=True)
            post_resp.json.return_value = {"id": "abc123"}

            poll_resp = MagicMock(ok=True)
            poll_resp.json.return_value = {
                "id": "abc123",
                "ai_status": "done",
                "language": "en",
                "people_count": 4,
                "vulnerable": [],
                "medical_needs": [],
                "needs": ["rescue"],
                "hazards": ["water_rising"],
                "lat": 6.9555,
                "lng": 79.9221,
                "cluster_id": "abc123",
                "priority": 2,
                "priority_score": 0.6,
            }

            with patch.object(eval_run.requests, "get", side_effect=[health_resp, poll_resp]), patch.object(
                eval_run.requests, "post", return_value=post_resp
            ):
                summary = eval_run.run_eval(
                    api_base="http://localhost:8000",
                    labels_path=labels_csv,
                    out_path=out_csv,
                )

            self.assertEqual(summary["total"], 1)
            self.assertEqual(summary["succeeded"], 1)
            self.assertEqual(summary["field_accuracy_overall"], 1.0)
            self.assertTrue(out_csv.exists())
            with out_csv.open("r", encoding="utf-8-sig") as fh:
                rows = list(csv.DictReader(fh))
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["id"], "c1")
            self.assertEqual(rows[0]["within_1km"], "True")


if __name__ == "__main__":
    unittest.main()
