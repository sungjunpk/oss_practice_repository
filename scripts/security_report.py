"""npm audit / Snyk JSON → 마크다운 보안 리포트.

사용: python scripts/security_report.py audit.json [snyk.json] > report.md
취약점 총계를 GITHUB_OUTPUT 의 total 로 내보낸다 (이슈 생성 여부 판단용).
"""

import json
import os
import sys

SEVERITIES = ["critical", "high", "moderate", "medium", "low", "info"]


def npm_rows(audit: dict) -> list[tuple[str, str, str, str]]:
    rows = []
    for name, v in audit.get("vulnerabilities", {}).items():
        via = v.get("via", [])
        titles = dict.fromkeys(x["title"] for x in via if isinstance(x, dict))
        desc = "; ".join(titles) or "via " + ", ".join(x for x in via if isinstance(x, str))
        rows.append((v["severity"], name, v.get("range", ""), desc))
    return rows


def snyk_rows(snyk: dict) -> list[tuple[str, str, str, str]]:
    seen, rows = set(), []
    for v in snyk.get("vulnerabilities", []):
        if v["id"] in seen:
            continue
        seen.add(v["id"])
        desc = f'{v["title"]} ({v["id"]})'
        rows.append((v["severity"], v["packageName"], v.get("version", ""), desc))
    return rows


def table(title: str, rows: list) -> str:
    if not rows:
        return f"### {title}\n\n취약점 없음 ✅\n"
    rows.sort(key=lambda r: SEVERITIES.index(r[0]) if r[0] in SEVERITIES else 99)
    counts = {s: sum(r[0] == s for r in rows) for s in SEVERITIES if any(r[0] == s for r in rows)}
    out = [f"### {title} — {len(rows)}건 ({', '.join(f'{k} {v}' for k, v in counts.items())})", ""]
    out += ["| 심각도 | 패키지 | 범위/버전 | 내용 |", "|---|---|---|---|"]
    out += [f"| {s} | `{p}` | {r} | {d} |" for s, p, r, d in rows]
    return "\n".join(out) + "\n"


def main(argv: list[str]) -> None:
    total = 0
    parts = ["## 의존성 보안 스캔 리포트", ""]
    with open(argv[1]) as f:
        rows = npm_rows(json.load(f))
    total += len(rows)
    parts.append(table("npm audit (js/)", rows))
    if len(argv) > 2 and os.path.getsize(argv[2]) > 0:
        with open(argv[2]) as f:
            rows = snyk_rows(json.load(f))
        total += len(rows)
        parts.append(table("Snyk (js/)", rows))
    else:
        parts.append("### Snyk\n\n`SNYK_TOKEN` 시크릿이 없어 생략.\n")
    print("\n".join(parts))
    if out := os.environ.get("GITHUB_OUTPUT"):
        with open(out, "a") as f:
            f.write(f"total={total}\n")


if __name__ == "__main__":
    main(sys.argv)
