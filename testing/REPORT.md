# 테스트 자동화 리포트 — 커버리지·TDD·E2E·레거시 보강

작성일: 2026-12-13 · 저장소: [sungjunpk/oss_practice_repository](https://github.com/sungjunpk/oss_practice_repository)

| 제출 항목 | 링크 |
|---|---|
| 단위 테스트 | [`js/index.test.js`](../js/index.test.js) · [`js/metrics.test.js`](../js/metrics.test.js) · [`api/_flags.test.js`](../api/_flags.test.js) · [`api/handlers.test.js`](../api/handlers.test.js) |
| TDD 구현 | [`js/metrics.js`](../js/metrics.js) · 커밋 15개 ([`testing/tdd-log.txt`](tdd-log.txt)) |
| E2E | [`e2e/calculator.spec.js`](../e2e/calculator.spec.js) · [`e2e/playwright.config.js`](../e2e/playwright.config.js) · [`.github/workflows/e2e.yml`](../.github/workflows/e2e.yml) |
| 레거시 보강 | [`tests/test_dora.py`](../tests/test_dora.py) → [`scripts/dora.py`](../scripts/dora.py) 리팩토링 |
| CI | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) `npm-test` 잡 · [Actions 실행 목록](https://github.com/sungjunpk/oss_practice_repository/actions) |

## 1. 단위 테스트 커버리지 80% 이상 + CI 자동 실행

러너는 Node 내장 `node:test` 와 내장 커버리지(`--experimental-test-coverage`)를 썼다. Jest 를 추가하지 않아도 커버리지 측정과 임계값 검사가 모두 된다.

```bash
cd js && npm run coverage
# --test-coverage-lines=80 --test-coverage-branches=80 --test-coverage-functions=80
```

```
ℹ file            | line % | branch % | funcs %
ℹ  api/_flags.js  | 100.00 |   100.00 |  100.00
ℹ  api/flags.js   | 100.00 |   100.00 |  100.00
ℹ  api/health.js  | 100.00 |    40.00 |  100.00
ℹ  api/indicators.js | 100.00 | 100.00 |  100.00
ℹ  api/track.js   | 100.00 |   100.00 |  100.00
ℹ index.js        | 100.00 |    95.45 |  100.00
ℹ metrics.js      | 100.00 |   100.00 |  100.00
ℹ all files       | 100.00 |    96.67 |  100.00      ← 테스트 18개 통과
```

- 라인·브랜치·함수 중 **하나라도 80% 미만이면 CI 가 실패**한다. 임계값을 99% 로 올려 `96.67% branch coverage does not meet threshold of 99%.` 로 실패하는 것까지 확인했다.
- CI: `js/`·`api/`·`web/`·`e2e/` 가 바뀌면 `npm-test` 잡이 커버리지를 돌린다. 결과 표는 **Job Summary** 에 남고, `lcov.info` 는 아티팩트 `js-coverage` 로 저장된다.
- Python 쪽은 기존 `pytest` 매트릭스(3 OS × 4 버전)가 그대로 돌고, 이번에 `scripts/**` 변경에도 실행되도록 넓혔다.

## 2. TDD (Red → Green → Refactor) — 핵심 기능 5개

백테스트 성과 지표 5개를 [`js/metrics.js`](../js/metrics.js) 에 구현했다. 기능마다 커밋 3개(테스트 먼저 → 최소 구현 → 리팩토링)를 남겼다. 각 커밋 시점의 테스트 결과는 [`tdd-log.txt`](tdd-log.txt) 에 있다.

| # | 기능 | Red (실패하는 테스트) | Green (통과하는 최소 구현) | Refactor (동작 유지) |
|---|---|---|---|---|
| 1 | `returns` 기간 수익률 | `a3e3502` fail 1 | `1679eb8` | `365f6f9` 검증·반올림 헬퍼 분리 |
| 2 | `maxDrawdown` 최대 낙폭 | `4a24245` fail 1 | `5ead9c6` 모든 구간 비교 O(n²) | `0fc585d` 단일 순회 O(n) |
| 3 | `sharpe` 샤프지수 | `a332a37` fail 1 | `896f710` | `c694e9c` `mean`/`std` 헬퍼 분리 |
| 4 | `bollinger` 볼린저밴드 | `8726b41` fail 1 | `ad2616c` 직접 계산 | `72f6b62` 기존 `sma`·`std` 재사용 |
| 5 | `macd` MACD | `28fa7ad` fail 1 | `6401988` | `82a50b1` `tail` 정렬 헬퍼 |

커밋 목록: [`git log --grep "\[Red\]\|\[Green\]\|\[Refactor\]"`](https://github.com/sungjunpk/oss_practice_repository/commits/main/js/metrics.js)

Refactor 단계에서 테스트는 고치지 않았다. 매번 같은 테스트가 통과하는 것으로 동작이 바뀌지 않았음을 확인했다. 예를 들어 `maxDrawdown` 은 O(n²) 에서 O(n) 으로 알고리즘 자체를 바꿨는데도 Green 때의 테스트가 그대로 통과했다.

## 3. (선택) Playwright E2E + 실패 시 스크린샷 아티팩트

시나리오 ([`calculator.spec.js`](../e2e/calculator.spec.js)): 대상 사용자 `alice` 가 production 페이지에 들어온다.

1. 서버 상태가 `정상` 으로 표시되는지
2. A/B variant(`A`/`B`)와 `ema:on` 플래그가 표시되는지 (alice 는 EMA 대상 사용자)
3. 종가·기간을 입력하고 계산 버튼을 누르면 SMA 값이 정확한지, RSI·EMA 결과가 나오는지
4. `/api/track` 으로 `exposure` → `click` 이벤트가 순서대로 나가는지

실패 처리: `screenshot: "only-on-failure"`, `trace: "retain-on-failure"`. 실패하면 [`e2e.yml`](../.github/workflows/e2e.yml) 이 `test-results/`·`playwright-report/` 를 아티팩트 **`e2e-failure-screenshots`** 로 올린다.
`workflow_dispatch` 의 `force_fail=true` 로 일부러 실패시켜 아티팩트가 생기는지 확인했다(아래 실행 링크).

## 4. (선택) 레거시 코드 테스트 보강 → 리팩토링 안정성 검증

대상은 [`scripts/dora.py`](../scripts/dora.py) — DORA 지표 수집기로, 매주 자동 실행되지만 테스트가 0개였다.

| 단계 | 커밋 | 내용 |
|---|---|---|
| ① 특성화 테스트 | `4e0a310` | `tier()` 경계값 9개(Elite/High/Medium/Low/N/A, "미만" vs "이상" 경계), `summarize()` 구간 계산(end 미포함·미해결 장애 MTTR 제외·빈 구간), `ts()` 의 `Z` 파싱 → **현재 동작을 그대로 기록** |
| ② 리팩토링 | `62dfc19` | 한 줄 다중 import 분리, 같은 계산이 3곳에 있던 시간 차 계산을 `hours()` 로, 구간 필터를 `within()` 으로 추출 |
| ③ 검증 | — | 리팩토링 전후 모두 `17 passed` (Python 전체), CI 매트릭스 통과 |

특성화 테스트를 작성할 때 "주 2회 배포 = Medium" 으로 예상했는데 실제 코드는 `High` 였다(기준: 주 1회 이상). 특성화 테스트는 기대가 아니라 **현재 동작**을 고정하는 것이므로 테스트를 `High` 로 맞췄다. 리팩토링이 이 동작을 바꾸면 테스트가 실패한다.

## 5. CI 실행 결과

| 실행 | 결과 | 링크 |
|---|---|---|
| CI (main push) — `npm-test` 커버리지 게이트 + Python pytest 매트릭스 | ✅ success, 아티팩트 `js-coverage` | [run 49116230968](https://github.com/sungjunpk/oss_practice_repository/actions/runs/49116230968) |
| E2E (main push) — production 대상 시나리오 | ✅ success | [run 49116230888](https://github.com/sungjunpk/oss_practice_repository/actions/runs/49116230888) |
| E2E (`force_fail=true`) — 의도된 실패 | ❌ failure, 아티팩트 **`e2e-failure-screenshots`** (1.5MB, 스크린샷·trace) | [run 49116239642](https://github.com/sungjunpk/oss_practice_repository/actions/runs/49116239642) |
