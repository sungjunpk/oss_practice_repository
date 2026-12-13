# 사용자 시나리오 기반 피드백 — LLM 페르소나 10명

작성일: 2026-12-13 · 대상: https://deeptrader.vercel.app

| 항목 | 링크 |
|---|---|
| 페르소나·시나리오 정의 | [`personas.json`](personas.json) |
| 원본 피드백 (10건) | [`responses/`](responses/) — `p01.json` ~ `p10.json` |
| 시나리오 판정 코드 | [`scripts/persona_scenarios.js`](../scripts/persona_scenarios.js) |
| 개선 전/후 평가 | [`scenarios-before.md`](scenarios-before.md) → [`scenarios-after.md`](scenarios-after.md) |

## 1. 방법

1. **페르소나 10명 정의** ([`personas.json`](personas.json)): 연령·직업·투자 경험·사용 맥락·접근성·언어가 모두 다르게 구성했다. 페르소나마다 구체적인 시나리오와 입력 데이터를 줬다.
2. **LLM 사용자 실행**: 페르소나마다 독립된 Claude 에이전트(Claude Haiku 4.5) 1개를 띄웠다. 에이전트는 서로의 결과를 보지 않는다.
   각 에이전트는 **production 을 실제로 호출**했다. 페이지 HTML 읽기 → `/api/flags` 로 자기 variant 확인 → `exposure`·`click` 이벤트 전송 → 자기 데이터로 `/api/indicators` 호출 → 자기 페르소나라면 해 볼 추가 시도 순서다.
   그다음 정해진 JSON 형식(평점, 목표 달성 여부, variant 별 클릭 의향, 장단점, 요청 기능, 한마디)으로 피드백을 남겼다.
3. **시나리오 → 코드**: 피드백을 검증 가능한 판정 기준으로 바꿔 [`persona_scenarios.js`](../scripts/persona_scenarios.js) 로 자동 평가했다. 상위 문제를 코드로 고친 뒤 다시 평가했다.

## 2. 수집된 피드백

| id | 페르소나 | 본 variant | 클릭 | 목표 달성(LLM 판정) | 평점 | P(클릭) A / B | 가장 원하는 변경 | 한마디 |
|---|---|---|---|---|---|---|---|---|
| p01 | 김민수 — 22세 경영학과 대학생, 주식 초보 | B | ✓ | ❌ | 4 | 0.3 / 0.8 | 지표 해석 한 줄: RSI > 70은 '과매수 상태' / < 30은 '과매도 상태' 같은 간단 설명, 그리고 한국어로 간단한 액션(매수·매도 신호) 추천 | “숫자는 나왔는데, 이게 뭘 의미하는 건지 모르겠어. 결국 삼성전자 지금 사도 되는 건지 안 되는 건지 뭐라고 조언해 줄 사람이 없네.” |
| p02 | 이영희 — 45세 회계팀 과장, 적립식 장기투자자 | A | ✓ | ✅ | 4 | 0.95 / 0.7 | 필요한 가격 개수를 사용자가 쉽게 이해하도록 '최소 21개 가격 필요' 대신 '최근 20일 + 오늘 가격' 같은 표현으로 개선 | “결과는 빨리 나왔는데 처음에 몇 개 가격이 필요한지 몰라서 한 번 실패했어요. 그 외엔 간단해서 점심시간에 쓰기 좋네요.” |
| p03 | 박지훈 — 33세 퀀트 개발자 | A | ✓ | ✅ | 4 | 0.95 / 0.7 | EMA(지수이동평균) 지원 또는 RSI 계산에 평활(smoothing) 옵션 | “계산이 정확하네요. 하지만 RSI가 항상 0이나 100이 나오는데, 이게 의도된 거 아니면 버그일까요?” |
| p04 | 최은정 — 58세 은퇴 준비 중인 공무원 | B | ✓ | ✅ | 5 | 0.6 / 0.9 | RSI 값 옆에 '과매수 상태입니다' 같은 명확한 한국어 경고문구 추가 | “숫자가 100이 나왔다니, 내 종목은 정말 오른 게 맞네요. 하지만 이게 뭐 하는 숫자인지 설명을 좀 크게 써주면 더 좋겠어요.” |
| p05 | 정우성 — 29세 전업 데이트레이더 | A | ✓ | ✅ | 4 | 0.95 / 0.92 | 최근 조회 3개 저장해뒀다가 클릭 한 번에 다시 계산하기 (또는 CSV로 내보내기) | “계산 버튼 텍스트는 짧을수록 좋은데, '계산'보다는 '지금 지표 계산하기 →'가 오히려 더 빨라 보이네. 근데 진짜 중요한 건 응답 시간인데 0.67초는 괜찮은 편. 다만 차트가 있으면 더 좋을 것 같은데.” |
| p06 | 한소연 — 38세 금융 교육 강사 | B | ✓ | ✅ | 3 | 0.75 / 0.95 | 계산 결과 아래에 간단한 해석 텍스트 추가 (예: 'RSI 70 이상 = 과매수, 30 이하 = 과매도'). 수업 자료로 쓸 때 학생들이 이해할 수 있도록. | “지표는 잘 나오는데, 그 의미를 모르면 수업자료로 못 쓰겠네요. 차트하고 간단한 설명만 있으면 완벽할 것 같아요.” |
| p07 | 오태양 — 41세 보안 엔지니어 | B | ✓ | ✅ | 4 | 0.7 / 0.9 | 양식 필드에 실시간 클라이언트 검증 추가 (숫자만, n >= 1) | “입력값 검증이 견고하네요. 서버는 안전해 보이는데, 클라이언트 쪽에서 미리 걸러낼 수 있으면 더 좋겠어요.” |
| p08 | Sarah Kim — 31세 미국 교포 프론트엔드 개발자 | A | ✓ | ❌ | 2 | 0.5 / 0.65 | Add a language toggle (English/Korean) in the header to serve users who don't read Korean fluently | “The API works great, but I'd need to either learn Korean or switch to Chrome's translator just to use the form—and I'd hit a wall again on error messages. For a tool aimed at traders in English-speaking markets, an English UI is kind of essential.” |
| p09 | 윤서준 — 17세 고등학생 경제동아리 회원 | A | ✓ | ✅ | 3 | 0.65 / 0.8 | 계산 결과를 그래프로 시각화해 주면 발표 효과가 훨씬 좋을 것 같아요 | “숫자 넣으면 바로 결과가 나오는 건 간편한데, 그래프가 있으면 경제동아리 발표할 때 훨씬 멋있을 거 같은데...” |
| p10 | 강미래 — 36세 핀테크 스타트업 PM | B | ✓ | ✅ | 4 | 0.65 / 0.85 | 계산 결과 아래에 '이 지표를 쓰려면' 같은 짧은 가이드 추가 — SMA는 추세 판단, RSI는 과열/과냉 판정 같은 1-2줄 해석 | “미니멀한 UI는 좋은데, 핀테크 앱이라면 사용자가 왜 이 값을 보는지 한 줄이라도 설명해주면 신뢰감이 올라갈 것 같아요.” |

평균 평점 **3.7/5**, 목표 달성 8/10, 평균 클릭 의향 A 0.700 / B 0.817

### 주제별 묶음

| 주제 | 언급한 페르소나 | 조치 |
|---|---|---|
| **결과 해석이 없다** (숫자만 나옴, RSI 70/30 의미 모름) | p01·p04·p06·p10 (+p02) | ✅ `insight` 플래그로 해석 문구 추가 |
| **n=20 에 가격 20개면 SMA 까지 실패** (RSI 는 n+1 개 필요) | p02 | ✅ RSI 만 생략하고 SMA 반환 + 안내 문구 |
| 차트·시각화 없음 | p09·p06·p05 | 백로그 [EXP-4](https://github.com/sungjunpk/oss_practice_repository/issues/33) |
| 영어 UI 없음 | p08 | 백로그 [EXP-3](https://github.com/sungjunpk/oss_practice_repository/issues/32) |
| 입력 가이드·클라이언트 검증 | p02·p07 | 백로그 [EXP-5](https://github.com/sungjunpk/oss_practice_repository/issues/34) |
| 최근 조회 저장·CSV 내보내기 | p05 | 보류 (1명) |

## 3. 시나리오 기반 코드 생성 → 재평가

피드백 1·2순위를 코드로 반영했다 ([`api/indicators.js`](../api/indicators.js), [`web/index.html`](../web/index.html), 테스트 [`api/handlers.test.js`](../api/handlers.test.js)).

- `insight` (네 번째 Feature Flag, `FLAG_INSIGHT=off` 로 끌 수 있음): "현재가가 이동평균보다 위/아래", "RSI 과매수(≥70)/과매도(≤30)/중립"을 한 줄씩 설명한다. "투자 권유 아님"을 명시했다.
- RSI 부분 실패: 가격이 n+1 개보다 적으면 RSI 만 빼고 SMA 는 정상으로 반환하고, `notes` 에 이유를 적는다.

[`persona_scenarios.js`](../scripts/persona_scenarios.js) 로 production 을 평가한 결과:

| | 달성 | 결과 |
|---|---|---|
| 변경 전 | **3/10** | [`scenarios-before.md`](scenarios-before.md) |
| 변경 후 | **8/10** | [`scenarios-after.md`](scenarios-after.md) |

남은 실패 2건(p08 영어 UI, p09 그래프)은 아직 만들지 않은 기능이다. 실험 백로그 EXP-3·EXP-4 로 넘겼다.

## 4. 한계

- 피드백은 LLM 이 페르소나를 연기한 결과이고, 실제 사용자 인터뷰를 대신하지 않는다. 같은 모델 계열이라 의견이 비슷하게 나오는 경향이 있을 수 있다.
- 에이전트는 JS 를 실행하지 못해 HTML 과 API 응답으로 화면을 추정했다. 버튼 문구는 variant 표로 알려줬다.
