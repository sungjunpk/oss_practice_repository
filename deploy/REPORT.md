# 프런트엔드 자동 배포·PR 프리뷰·클라우드 배포 리포트

작성일: 2026-12-13 · 저장소: [sungjunpk/oss_practice_repository](https://github.com/sungjunpk/oss_practice_repository)

| 구분 | URL |
|---|---|
| **라이브 (Production)** | https://deeptrader.vercel.app |
| 헬스체크 | https://deeptrader.vercel.app/api/health |
| API 예시 | https://deeptrader.vercel.app/api/indicators?prices=1,2,3,4,5&n=2 |
| 배포 워크플로우 | [`.github/workflows/vercel.yml`](../.github/workflows/vercel.yml) |
| 모니터링 워크플로우 | [`.github/workflows/uptime.yml`](../.github/workflows/uptime.yml) |
| Docker 워크플로우 | [`.github/workflows/docker.yml`](../.github/workflows/docker.yml) |

## 1. 프런트엔드 자동 배포 + PR 프리뷰 (Vercel)

| 항목 | 내용 |
|---|---|
| 프런트엔드 | [`web/index.html`](../web/index.html) — 종가를 입력하면 SMA·RSI 를 계산해 보여주는 정적 페이지, 서버 상태 표시 |
| 설정 | [`vercel.json`](../vercel.json) — 빌드 없음, `web/` 을 정적 출력으로 사용, `api/` 는 서버리스 함수 |
| main push | `vercel deploy --prod` → https://deeptrader.vercel.app 갱신 |
| PR | `vercel deploy` (Preview) → 배포마다 고유 URL 생성 → **PR 코멘트로 프리뷰 URL 게시**, GitHub Environment `preview` 에 URL 기록 |
| 배포 게이트 | 배포 직후 `/api/health` 를 최대 5회 확인, 실패하면 워크플로우 실패 |

```mermaid
flowchart LR
  PR[PR 열기/푸시] --> P[vercel deploy<br/>Preview] --> H1{/api/health} -->|ok| C[PR 코멘트<br/>프리뷰 URL]
  M[main push] --> D[vercel deploy --prod] --> H2{/api/health} -->|ok| L[deeptrader.vercel.app]
  H1 -->|fail| X[워크플로우 실패]
  H2 -->|fail| X
```

GitHub Pages 대신 Vercel 을 고른 이유: Pages 는 PR 별 프리뷰를 기본 제공하지 않고 서버리스 함수를 둘 수 없다. Vercel 은 프리뷰 URL·서버리스 API·헬스체크를 한 프로젝트에서 처리한다.

프리뷰 URL 은 Vercel Deployment Protection(Vercel Authentication)이 걸려 있어 프로젝트 멤버만 볼 수 있다. CI 헬스체크는 `vercel curl` 로 보호를 우회해 확인한다.

## 2. 서버리스 배포 + 헬스체크/모니터링 (Vercel Functions)

| 함수 | 역할 |
|---|---|
| [`api/health.js`](../api/health.js) | 헬스체크. 프로세스 생존만이 아니라 **지표 모듈로 실제 계산이 되는지**까지 확인한다. 정상 200 / 실패 503, 버전·환경·커밋 반환, `Cache-Control: no-store` |
| [`api/indicators.js`](../api/indicators.js) | `GET ?prices=..&n=..` → SMA·RSI. 입력 검증(숫자·정수·최대 10,000개) 실패 시 400 |

두 함수 모두 [`js/`](../js) 의 npm 패키지(`@sungjunpk/deeptrader-indicators`) 코드를 그대로 쓴다.

모니터링 ([`uptime.yml`](../.github/workflows/uptime.yml)):

- 15분마다 production `/api/health` 호출 (일시 오류를 거르려고 3회 확인, 응답 시간 기록)
- 실패하면 `incident` 라벨 이슈 자동 생성 → 기존 [DORA 지표](../dora/REPORT.md) 의 MTTR·CFR 집계에 바로 들어간다
- 복구되면 열린 장애 이슈를 자동으로 닫는다 (생성~종료 시간이 MTTR)

실측 (2026-12-13):

```console
$ curl https://deeptrader.vercel.app/api/health
{"status":"ok","version":"1.0.1","env":"production","commit":"3258a96","time":"2026-12-13T13:21:37.520Z"}

$ curl "https://deeptrader.vercel.app/api/indicators?prices=1,2,3,4,5&n=2"
{"n":2,"sma":[1.5,2.5,3.5,4.5],"rsi":[100,100,100]}

$ curl "https://deeptrader.vercel.app/api/indicators?prices=a&n=2"     # HTTP 400
{"error":"prices=쉼표로 구분한 숫자, n=정수 가 필요하다"}
```

## 3. Docker 기반 배포 파이프라인 전략

원칙은 **한 번 빌드하고, 같은 이미지(digest)를 환경마다 승격**하는 것이다. 환경마다 다시 빌드하면 staging 에서 검증한 이미지와 production 이미지가 달라질 수 있다.

```mermaid
flowchart LR
  PR[PR] --> B1[빌드 + 스모크 실행<br/>푸시 안 함]
  M[main push] --> B2[빌드 + 스모크] --> R[(GHCR<br/>sha-abc123, main)] --> S[staging 배포] --> HS{헬스체크}
  T[v1.2.3 태그] --> RT[같은 digest 에<br/>1.2.3·latest 태그 추가] --> P[production 배포] --> HP{헬스체크}
  HP -->|fail| RB[이전 sha 태그로 롤백]
```

| 단계 | 전략 | 현재 구현 |
|---|---|---|
| 빌드 | buildx + GHA 레이어 캐시, `.dockerignore` 로 컨텍스트 최소화(react/ 등 제외), slim 베이스·비루트 사용자 | ✅ [`docker.yml`](../.github/workflows/docker.yml), [`Dockerfile`](../Dockerfile) |
| 검증 | 푸시 전에 CI 안에서 컨테이너를 실행해 스모크 테스트, 실패하면 푸시하지 않음 | ✅ |
| 태그 | `sha-<커밋>` = 변경 불가(배포·롤백 기준), `main` = 최신 main, `1.2.3`·`latest` = 릴리스 | ✅ `docker/metadata-action` |
| 레지스트리 | GHCR (`ghcr.io/sungjunpk/oss_practice_repository`), 저장소 권한과 연동되고 `GITHUB_TOKEN` 으로 푸시 | ✅ |
| 승격 | staging 에서 검증한 digest 에 릴리스 태그만 붙여 production 에 배포 (재빌드 없음) | 설계 — 컨테이너 런타임이 정해지면 `docker buildx imagetools create` 로 재태깅 |
| 배포 | 컨테이너 플랫폼(Cloud Run·ECS 등)에 롤링 배포, 새 리비전이 헬스체크를 통과해야 트래픽 전환 | 설계 — 지금 서버 기능은 Vercel 서버리스가 맡는다 |
| 롤백 | 헬스체크 실패 시 직전 `sha-*` 이미지로 재배포 | 설계 |
| 의존성 | 베이스 이미지는 Dependabot `docker` 생태계가 매주 갱신 (예: [#28](https://github.com/sungjunpk/oss_practice_repository/pull/28) 3.12→3.13 자동머지) | ✅ |

환경별 Secrets 는 GitHub Environments(`staging`·`production`)에 분리해 두고, production 은 보호 규칙(승인자)을 거쳐야 배포된다 — 기존 [`_deploy.yml`](../.github/workflows/_deploy.yml) 과 같은 방식이다.

## 4. 한계

- 배포 워크플로우는 `VERCEL_TOKEN` 시크릿이 있어야 동작한다. 지금 production 은 Vercel CLI 로 첫 배포를 한 상태다.
- 업타임 모니터는 GitHub Actions cron 이라 최소 간격이 5분이고, 부하가 몰리면 실행이 늦어질 수 있다. 분 단위 감시가 필요하면 외부 모니터링 서비스로 옮긴다.
