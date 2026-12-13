"""레거시 scripts/dora.py 특성화 테스트 — 리팩토링 전 동작을 그대로 고정한다."""

import sys
from datetime import datetime, timezone
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import dora  # noqa: E402


@pytest.mark.parametrize(
    ("metric", "value", "expected"),
    [
        ("deploys_per_week", 7, "Elite"),
        ("deploys_per_week", 6.99, "High"),
        ("deploys_per_week", 0.25, "Medium"),
        ("deploys_per_week", 0.1, "Low"),
        ("lead_time_hours", 23.9, "Elite"),
        ("lead_time_hours", 24, "High"),  # 경계값: 작을수록 좋은 지표는 '미만'
        ("mttr_hours", 24 * 7 - 1, "Medium"),
        ("change_failure_rate", 0.15, "Low"),
        ("mttr_hours", None, "N/A"),
    ],
)
def test_tier(metric, value, expected):
    assert dora.tier(metric, value) == expected


def utc(day, hour=0):
    return datetime(2026, 11, day, hour, tzinfo=timezone.utc)


def iso(dt):
    return dt.isoformat().replace("+00:00", "Z")


DEPLOYS = [
    {"sha": "a", "at": iso(utc(2, 10)), "lead_hours": [1.0, 3.0]},
    {"sha": "b", "at": iso(utc(5, 10)), "lead_hours": [2.0]},
    {"sha": "c", "at": iso(utc(9, 0)), "lead_hours": [100.0]},  # 구간 밖 (end 는 미포함)
]
INCIDENTS = [
    {"number": 1, "title": "x", "opened": iso(utc(3, 0)), "closed": iso(utc(3, 2))},
    {"number": 2, "title": "y", "opened": iso(utc(4, 0)), "closed": None},  # 미해결: MTTR 제외
]


def test_summarize_week():
    m = dora.summarize(DEPLOYS, INCIDENTS, utc(2), utc(9))
    assert m == {
        "deployments": 2,
        "deploys_per_week": 2.0,
        "lead_time_hours": 2.0,
        "mttr_hours": 2.0,
        "change_failure_rate": 1,
        "incidents": 2,
        "tiers": {
            "deploys_per_week": "High",
            "lead_time_hours": "Elite",
            "mttr_hours": "High",
            "change_failure_rate": "Low",
        },
    }


def test_summarize_empty_window():
    m = dora.summarize(DEPLOYS, INCIDENTS, utc(20), utc(27))
    assert m["deployments"] == 0
    assert m["lead_time_hours"] is m["mttr_hours"] is m["change_failure_rate"] is None
    assert set(m["tiers"].values()) == {"Low", "N/A"}


def test_ts_parses_github_z_suffix():
    assert dora.ts("2026-11-02T10:00:00Z") == utc(2, 10)
