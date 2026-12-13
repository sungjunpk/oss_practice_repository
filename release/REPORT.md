# 패키지 배포·컨테이너·의존성 보안 자동화 리포트

작성일: 2026-12-13 · 저장소: [sungjunpk/oss_practice_repository](https://github.com/sungjunpk/oss_practice_repository)

## 1. npm 패키지 → GitHub Packages 배포 + 버전 업데이트

| 항목 | 내용 |
|---|---|
| 패키지 | [`@sungjunpk/deeptrader-indicators`](https://github.com/sungjunpk/oss_practice_repository/pkgs/npm/deeptrader-indicators) — `deeptrader/indicators.py`(SMA·RSI)의 JS 포트, 소스 [`js/`](../js) |
| 워크플로우 | [`npm-publish.yml`](../.github/workflows/npm-publish.yml) — `npm-v<버전>` 태그 push 시 `npm ci` → `npm test` → 태그·`package.json` 버전 일치 확인 → `npm publish` |
| 레지스트리 | `https://npm.pkg.github.com` (`publishConfig`), 인증은 `GITHUB_TOKEN` (`packages: write`) |

버전 업데이트 절차와 실측 결과:

```bash
git tag npm-v1.0.0 && git push origin npm-v1.0.0          # 1.0.0 배포
cd js && npm version patch --no-git-tag-version           # 1.0.0 → 1.0.1
git commit -am "npm 패키지 1.0.1" && git tag npm-v1.0.1 && git push origin main npm-v1.0.1
```

| 버전 | 커밋 | 실행 | 결과 |
|---|---|---|---|
| 1.0.0 | `07b9b05` | [run 49114146831](https://github.com/sungjunpk/oss_practice_repository/actions/runs/49114146831) | ✅ 배포 |
| 1.0.1 | `f217010` | [run 49114200426](https://github.com/sungjunpk/oss_practice_repository/actions/runs/49114200426) | ✅ 배포 (`+ @sungjunpk/deeptrader-indicators@1.0.1`) |

`--no-git-tag-version` 을 쓴 이유: `npm version` 기본 태그가 `v1.0.1` 이라 Python 패키지의 production 배포 트리거(`v*`)와 겹친다. npm 은 `npm-v*` 태그로 분리했다.

설치 방법 (`.npmrc` 에 `@sungjunpk:registry=https://npm.pkg.github.com` 와 `read:packages` 토큰 필요):

```bash
npm install @sungjunpk/deeptrader-indicators@1.0.1
```

## 2. Docker 이미지 자동 빌드/푸시 + 로컬 실행 검증

| 항목 | 내용 |
|---|---|
| 이미지 | [`ghcr.io/sungjunpk/oss_practice_repository`](https://github.com/sungjunpk/oss_practice_repository/pkgs/container/oss_practice_repository) |
| Dockerfile | [`Dockerfile`](../Dockerfile) — `python:*-slim`, 비루트 사용자, `.dockerignore` 로 `react/` 등 제외(빌드 컨텍스트 최소화) |
| 워크플로우 | [`docker.yml`](../.github/workflows/docker.yml) — buildx + GHA 레이어 캐시 → **CI 안에서 스모크 실행** → GHCR 푸시 |
| 태그 규칙 | main push → `main`, `sha-<커밋>` / `v*` 태그 → `1.2.3` / PR → 빌드·실행만(푸시 안 함) |

실측: [run 49114144707](https://github.com/sungjunpk/oss_practice_repository/actions/runs/49114144707) 에서 `main`, `sha-07b9b05` 태그 푸시 (digest `sha256:ca7a5fc0…`).

로컬 실행 검증 (macOS, Docker 28.2.2):

```console
$ docker build -t deeptrader:local . && docker run --rm deeptrader:local
deeptrader 0.1.0
sma [1.5, 2.5, 3.5, 4.5]
rsi [100.0, 50.0, 83.33333333333333]

$ docker pull ghcr.io/sungjunpk/oss_practice_repository:main      # 비로그인 상태에서 pull
$ docker run --rm ghcr.io/sungjunpk/oss_practice_repository:main
deeptrader 0.1.0
sma [1.5, 2.5, 3.5, 4.5]
rsi [100.0, 50.0, 83.33333333333333]
```

로컬 빌드와 레지스트리 이미지의 출력이 같고, Python 구현(`deeptrader.indicators`)의 값과도 일치한다.

## 3. Dependabot 정책

설정: [`.github/dependabot.yml`](../.github/dependabot.yml)

| 정책 | 설정 |
|---|---|
| 대상 | `npm`(/js) · `pip`(/) · `github-actions`(/) · `docker`(/) |
| 스케줄 | 매주 월요일 09:00 (Asia/Seoul) |
| 그룹 | npm·pip: minor+patch 를 생태계별 PR 1개로 묶음, major 는 개별 PR / actions: 전체 1개 그룹 |
| PR 제한 | 생태계별 최대 5개, 라벨 `dependencies`, `area:infra` |
| 자동머지 | [`ci.yml`](../.github/workflows/ci.yml) 의 `dependabot-automerge` 잡 |

자동머지 조건 (모두 만족해야 squash 머지):

1. PR 작성자가 `dependabot[bot]`
2. `dependabot/fetch-metadata` 기준 업데이트가 **semver-major 가 아님** (patch·minor 만)
3. 같은 CI 실행의 `changes`·`lint`·`test`·`build`·`npm-test` 잡에 실패·취소가 없음 (경로 필터로 생략된 잡은 통과로 본다)

실측:

| PR | 업데이트 | 종류 | 결과 |
|---|---|---|---|
| [#28](https://github.com/sungjunpk/oss_practice_repository/pull/28) | `python` 3.12-slim → 3.13-slim (Docker) | minor | ✅ CI 통과 후 자동머지 |
| [#29](https://github.com/sungjunpk/oss_practice_repository/pull/29) | GitHub Actions 11건 그룹 | major 포함 | 자동머지 조건 불충족 → 열린 상태로 리뷰 대기 |

## 4. 보안 스캔 자동화 (npm audit / Snyk)

| 항목 | 내용 |
|---|---|
| 워크플로우 | [`security.yml`](../.github/workflows/security.yml) — 매주 월 09:00 KST, `js/` 의존성 변경 push, 수동 실행 |
| 스캐너 | `npm audit --json` (항상) + `snyk test --json` (`SNYK_TOKEN` 시크릿이 있을 때만) |
| 리포트 | [`scripts/security_report.py`](../scripts/security_report.py) 가 JSON → 심각도순 마크다운 표로 변환 |
| 결과 전달 | ① Job Summary ② 아티팩트 `security-report` (report.md·audit.json·snyk.json, 90일) ③ 이슈 |
| 이슈 규칙 | 취약점 > 0 → `security` 라벨 이슈 생성(이미 열려 있으면 코멘트로 갱신) / 0건 → 열린 이슈 자동 종료 |

실측: [run 49114197699](https://github.com/sungjunpk/oss_practice_repository/actions/runs/49114197699) — `found 0 vulnerabilities` (외부 의존성 없음) → 이슈 생성 없음, Summary·아티팩트에 리포트 기록.

취약점이 있을 때의 리포트 출력은 알려진 취약 버전(`lodash@4.17.15`, `minimist@1.2.0`)의 `npm audit` 결과로 확인했다:

| 심각도 | 패키지 | 범위/버전 | 내용 |
|---|---|---|---|
| critical | `minimist` | 1.0.0 - 1.2.5 | Prototype Pollution in minimist |
| high | `lodash` | <=4.17.23 | Command Injection in lodash; Prototype Pollution in lodash; ReDoS in lodash; … |

→ 이 경우 `total=2` 가 출력되어 워크플로우가 "의존성 취약점 2건 발견" 이슈를 연다.

## 5. 한계

- Snyk 는 `SNYK_TOKEN` 시크릿을 등록해야 실행된다 (현재 미등록 → 리포트에 "생략" 표시).
- 자동머지가 `GITHUB_TOKEN` 으로 머지하므로 머지 커밋은 main 의 push 워크플로우를 다시 트리거하지 않는다 (GitHub 정책). 다음 push 때 이미지가 갱신된다.
