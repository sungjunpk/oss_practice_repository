# 결정 기록 — cta_copy 실험 이후 방향 (Persevere / Pivot)

| | |
|---|---|
| 일자 | 2026-12-13 (예비 결정) · 최종 확정 예정 2026-12-27 |
| 결정 | **PERSEVERE** — CTA 문구 B 채택, 전환 최적화 방향 유지 |
| 근거 데이터 | [`REPORT.md`](REPORT.md) · [`simulation.csv`](simulation.csv) · [`daily.csv`](daily.csv) · [페르소나 피드백](../../feedback/REPORT.md) |
| 관련 이슈 | [EXP-1 #30](https://github.com/sungjunpk/oss_practice_repository/issues/30) (실행 중) · [EXP-2 #31](https://github.com/sungjunpk/oss_practice_repository/issues/31) (다음) |

## 판단

| 기준 (사전 등록) | 결과 | 충족 |
|---|---|---|
| 가드레일: 계산 API 5xx ≤ 1% | 0건 / 3,213 클릭 (0%) | ✅ |
| 통계적 유의성: p < 0.05 | p < 0.0001 (z=7.69) | ✅ |
| 실질적 효과: lift ≥ +10% | +14.1% (차이 95% CI +7.5%p ~ +12.6%p) | ✅ |

→ 규칙상 **PERSEVERE**.

## 왜 Pivot 이 아닌가

- 핵심 가설("명확한 행동 유도가 계산 시작을 늘린다")이 기준을 넘었다. 지금 방향을 버릴 근거가 없다.
- 정성 피드백도 같은 방향이다. p10 은 B 문구의 행동 유도와 간결한 흐름을, p04 는 화살표(→)의 직관성을 장점으로 꼽았다. p01·p09 도 B 클릭 의향이 A 보다 높았다(0.8 vs 0.3, 0.8 vs 0.65).

## 단서와 다음 행동

1. **세그먼트 차이**: 숙련자인 p02(직장인)·p03(퀀트)·p05(트레이더)는 짧은 A 를 더 선호했다(A 0.95 / B 0.70~0.92). B 를 전면 적용하되, 숙련 사용자 대상 문구 실험을 백로그에 둔다.
2. **효과의 출처**: 이번 lift 는 페르소나가 밝힌 의향에서 나왔다([한계](REPORT.md#4-한계-해석-시-주의)). 실제 트래픽으로 쌓이는 `daily.csv` 를 12-27 에 같은 규칙으로 다시 판정한다. 결과가 PIVOT 으로 바뀌면 이 문서를 갱신한다.
3. **다음 실험**: 페르소나 피드백 1순위는 버튼 문구가 아니라 "결과 해석"(4/10)이었다. CTA 최적화는 유지하면서 [EXP-2 결과 해석(insight) on/off](https://github.com/sungjunpk/oss_practice_repository/issues/31) 를 다음에 시작한다. 해석 기능은 이미 `FLAG_INSIGHT` 로 배포돼 있어 플래그만으로 A/B 를 나눌 수 있다.
4. 적용 방법: 최종 확정 시 `EXP_CTA_COPY=B` 로 전원 B 고정 → 다음 배포에서 기본 문구를 B 로 바꾸고 실험 코드를 정리한다.
