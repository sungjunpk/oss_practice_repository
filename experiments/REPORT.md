# Feature Flag · A/B 테스트 · Canary 롤아웃 리포트

작성일: 2026-12-13 · 라이브: https://deeptrader.vercel.app

| 제출 항목 | 링크 |
|---|---|
| 플래그 코드 | [`api/_flags.js`](../api/_flags.js) · 사용처 [`api/indicators.js`](../api/indicators.js) · [`api/flags.js`](../api/flags.js) · 테스트 [`api/_flags.test.js`](../api/_flags.test.js) |
| 실험 코드 | 할당 [`api/_flags.js`](../api/_flags.js) `variant()` · 이벤트 추적 [`api/track.js`](../api/track.js) · 프런트 [`web/index.html`](../web/index.html) |
| 실험 로그 | [`experiments/log.jsonl`](log.jsonl) (이벤트 1,121건) · [`experiments/summary.txt`](summary.txt) |
| 롤아웃 설정 | [`rollout/canary.json`](../rollout/canary.json) · 검증 스크립트 [`scripts/canary.js`](../scripts/canary.js) · 로그 [`rollout/canary-log.txt`](../rollout/canary-log.txt) |

외부 플래그 서비스나 라이브러리 없이 **sha256 해시 버킷** 하나로 플래그·실험·Canary 를 처리한다.
`bucket(key, uid) = sha256("key:uid") 의 앞 4바이트 % 100` → 같은 사용자는 항상 같은 버킷이고, 키(플래그·실험)마다 버킷이 독립이다.

## 1. Feature Flag 3개 — 환경 변수 / 대상 사용자 기준 토글

| 플래그 | 용도 | 제어 방식 | 기본값 |
|---|---|---|---|
| `show_rsi` | RSI 결과 노출 (킬스위치) | 환경 변수 `FLAG_SHOW_RSI=on/off` | on |
| `ema` | EMA 지표 베타 | `FLAG_EMA_USERS=alice,bob` **대상 사용자** + preview·local **환경**에서 자동 on | off |
| `new_engine` | 새 SMA 엔진(누적합) — Canary 대상 | `FLAG_NEW_ENGINE_PERCENT=0~100` **퍼센트 롤아웃** | off |

평가 순서 (위가 우선): ① 환경 변수 강제 `FLAG_<이름>=on|off` → ② 대상 사용자 목록 → ③ 대상 환경(`VERCEL_ENV`) → ④ 퍼센트 → ⑤ 기본값.
①이 맨 앞이라 어떤 플래그든 환경 변수 하나로 즉시 끌 수 있다.

라이브 확인 (production 에 `FLAG_EMA_USERS=alice,bob` 설정):

```console
$ curl "https://deeptrader.vercel.app/api/flags?uid=alice"
{"uid":"alice","flags":{"show_rsi":true,"ema":true,"new_engine":false},"experiments":{"cta_copy":"B"}}
$ curl "https://deeptrader.vercel.app/api/flags?uid=carol"
{"uid":"carol","flags":{"show_rsi":true,"ema":false,"new_engine":false},"experiments":{"cta_copy":"A"}}
$ curl "https://deeptrader.vercel.app/api/indicators?prices=1,2,3,4&n=3&uid=alice"
{"n":3,"engine":"v1","sma":[2,3],"rsi":[100],"ema":[2,3]}        # alice 에게만 ema 필드
```

브라우저에서는 https://deeptrader.vercel.app/?uid=alice 와 https://deeptrader.vercel.app/?uid=carol 로 비교할 수 있다.

## 2. A/B 테스트 `cta_copy` — 할당 일관성 + 이벤트 추적

| variant | 계산 버튼 문구 |
|---|---|
| A | `계산` |
| B | `지금 지표 계산하기 →` |

- **사용자 ID**: 브라우저가 처음 방문할 때 `crypto.randomUUID()` 로 만들어 `localStorage` 에 저장한다. 같은 브라우저는 계속 같은 ID 를 쓴다.
- **할당**: `variant = ["A","B"][bucket("cta_copy", uid) % 2]`. 서버에 상태를 저장하지 않아도 같은 ID 는 항상 같은 variant 를 받는다.
- **이벤트**: `exposure`(버튼 노출), `click`(계산 클릭) → `POST /api/track`. **variant 는 서버가 uid 로 다시 계산**한다(클라이언트가 보낸 값을 믿지 않음). 이벤트는 JSON 한 줄로 Vercel Runtime Logs 에 남는다.

```json
{"type":"ab_event","ts":"2026-12-13T13:26:28.688Z","experiment":"cta_copy","variant":"B","event":"click","uid":"alice","env":"production"}
```

실험 로그 — [`scripts/ab_sim.js`](../scripts/ab_sim.js) 로 가상 사용자 1,000명이 **production API 를 실제로 호출**했다 ([`summary.txt`](summary.txt)):

```
할당 일관성: 불일치 0건 (flags 2회 호출 + track 이벤트 variant 비교)
variant | 사용자 | 클릭 | 전환율
A       | 513    | 58   | 11.3%
B       | 487    | 63   | 12.9%
이벤트 1121건 → experiments/log.jsonl
```

- 할당 비율 51.3 : 48.7 (단위 테스트에서 1만 명 기준 48~52% 범위 확인)
- 같은 사용자에게 `/api/flags` 를 2번 호출한 결과와 `/api/track` 이 기록한 variant 가 1,000명 모두 일치했다.
- 클릭 확률은 시뮬레이션 값(A 10%, B 15%)이라 전환율 차이는 실제 효과가 아니다. 로그 형식과 집계 경로를 검증하는 용도다.

## 3. (선택) Canary 1% → 10% → 50% → 100% + 헬스체크 기반 자동 롤백

설정 ([`rollout/canary.json`](../rollout/canary.json)):

```json
{ "flag": "new_engine", "env": "FLAG_NEW_ENGINE_PERCENT", "stages": [1, 10, 50, 100],
  "healthcheck": { "url": "https://deeptrader.vercel.app/api/health", "maxErrorRate": 0.01, "sampleUsers": 5000 },
  "rollback": { "percent": 0 } }
```

단계마다 두 가지를 확인하고, 둘 다 통과해야 다음 단계로 간다.

1. production `/api/health` 가 200 이고 `status: ok` 인지 (라이브 호출)
2. 그 단계에서 canary 에 들어간 사용자에게 `new_engine` 결과가 기존 엔진과 같은지 → 오류율이 1% 이하인지

어느 하나라도 실패하면 `FLAG_NEW_ENGINE_PERCENT=0` 으로 **즉시 롤백**한다. 롤아웃이 해시 버킷 기반이라 1% 대상자는 10%·50% 에도 항상 포함된다. 단계를 올려도 사용자가 엔진을 오가지 않는다(단위 테스트로 확인).

검증 결과 ([`rollout/canary-log.txt`](../rollout/canary-log.txt)):

```
$ node scripts/canary.js
[  1%] canary 사용자 44/5000, 오류 0 (0.00%), /api/health ok → 통과
[ 10%] canary 사용자 496/5000, 오류 0 (0.00%), /api/health ok → 통과
[ 50%] canary 사용자 2497/5000, 오류 0 (0.00%), /api/health ok → 통과
[100%] canary 사용자 5000/5000, 오류 0 (0.00%), /api/health ok → 통과
✅ 롤아웃 완료: FLAG_NEW_ENGINE_PERCENT=100

$ node scripts/canary.js --fault        # 가격 6개 이상에서 마지막 값을 빠뜨리는 버그 주입
[  1%] canary 사용자 44/5000, 오류 21 (47.73%), /api/health ok → 실패
⛔ 자동 롤백: FLAG_NEW_ENGINE_PERCENT=0 (모든 사용자 v1 엔진으로 복귀)
롤백 확인: canary 사용자 0명, /api/health ok
```

결함은 1% 단계에서 잡혔다. 영향받은 사용자는 44명(0.9%)이고, 그 뒤 단계로 퍼지지 않았다. `/api/health` 는 정상이었는데도 롤백됐다. 프로세스 생존만 보는 헬스체크로는 이런 결함을 잡지 못하므로 canary 대상의 오류율을 함께 본다.

한계: 단계 전환은 스크립트 안에서 플래그 값을 바꿔 평가한다. production 에 실제로 적용하려면 단계마다 `vercel env add FLAG_NEW_ENGINE_PERCENT production` 후 재배포하면 된다(`VERCEL_TOKEN` 필요).
