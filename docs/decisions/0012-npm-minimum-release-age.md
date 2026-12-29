---
status: accepted
date: 2026-12-30
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# npm 패키지는 배포된 지 7일이 지난 버전만 새로 설치합니다

## 맥락과 문제

공격자가 정상 npm 패키지의 배포 권한을 훔쳐 악성 버전을 올리는 일이 반복되고 있습니다. `scripts/check-deps.sh`(docs ADR-0011)는 이미 알려진 취약점만 찾으므로, 막 올라온 악성 버전은 잡지 못합니다. 에이전트가 의존성을 더하거나 올릴 때 이런 버전을 바로 설치할 수 있습니다.

## 결정 동인

- 사람이나 에이전트가 기억하지 않아도 적용될 것
- 새로 들이는 도구가 없을 것
- 급한 보안 패치를 받을 길이 있을 것

## 검토한 선택지

- 방법: npm의 `min-release-age` / 설치 프록시 도구(Aikido Safe Chain 등) / 규칙을 글로만 적기
- 기간: 1일 / 7일 / 14일

## 결정

선택: `frontend/.npmrc`에 `min-release-age=7`을 둡니다. 급한 보안 패치는 `min-release-age-exclude[]`에 이유와 함께 적어 예외로 두고, 7일이 지나면 지웁니다.

이유:

- npm에 들어 있는 기능이라(11.10.0부터) 의존성이 늘지 않고, `frontend/`에서 실행하는 설치에 자동으로 적용됩니다.
- Datadog이 분석한 두 공격에서 악성 버전은 약 3~4시간 만에 발견되거나 내려갔습니다. 12시간이면 막을 수 있었지만, 늦게 발견되는 경우를 생각해 일반적인 권장값인 1주일로 합니다.
- 지금 쓰는 직접 의존성은 모두 배포된 지 7일이 넘어 바꿀 것이 없습니다.

### 결과

- 좋은 점: 버전을 지정하지 않으면 npm이 7일이 지난 버전을 골라 주므로 작업이 멈추지 않습니다.
- 나쁜 점: 새 버전을 최대 7일 늦게 받습니다. 보안 패치도 같으며, 예외로 둘 때는 그 패키지가 요구하는 새 의존성도 함께 적어야 할 수 있습니다.
- 나쁜 점: 7일이 안 된 버전을 직접 지정했고 다른 패키지가 그 패키지를 peer dependency로 요구하면, npm이 `ETARGET`을 내지 않고 CPU를 쓰며 멈춥니다. npm 12.2.3에서도 25초 안에 끝나지 않았습니다. 버전을 빼면 정상으로 설치됩니다. `frontend/.npmrc`에 안내를 적었습니다.
- 나쁜 점: 락 파일에 이미 들어온 버전은 확인하지 않습니다. 이 설정을 거치지 않고 만든 락 파일은 CI의 `npm ci`도 그대로 설치합니다.
- 나쁜 점: 명령 옵션으로 끌 수 있습니다. 실수를 막는 장치이지 강제하는 장치는 아닙니다.
- 나쁜 점: Go 모듈에는 적용되지 않습니다.

### 확인 방법

배포된 지 5일 된 `vite@8.4.6`으로 빈 임시 프로젝트에서 확인했습니다(npm 11.20.0, 2026-12-29).

| 상황 | 결과 |
|---|---|
| `npm i vite` | 이전 버전 8.4.5를 설치 |
| `npm i vite@8.4.6`, `npx vite@8.4.6` | `ETARGET`으로 실패 |
| 락 파일에 8.4.6이 있을 때 `npm ci`, `npm i`, 다른 패키지 추가 | 8.4.6을 그대로 설치 |
| `vite`만 예외로 지정 | `vite`가 요구하는 `rolldown`의 새 버전 때문에 `ETARGET`으로 실패 |
| `vite`, `rolldown`, `@rolldown/*`을 예외로 지정 | 8.4.6을 설치 |

`frontend/`의 `package.json`과 락 파일을 복사한 폴더에서도 확인했습니다.

| 상황 | 결과 |
|---|---|
| `npm ci`, `npm i` | 성공, 락 파일 변경 없음 |
| `npm i -D vite` | 9초에 성공 |
| `npm i -D rolldown@1.6.0`(배포된 지 6일) | `ETARGET`으로 실패 |
| `npm i -D vite@8.4.6`(vitest가 peer dependency로 요구) | 6분 넘게 끝나지 않아 중단. 이 설정이 없으면 9초에 성공 |

## 참고

- 근거 레퍼런스:
  - [npm, config의 min-release-age](https://docs.npmjs.com/cli/v11/using-npm/config#min-release-age): 단위(일), 예외 설정, `npm audit fix`와의 관계
  - [Datadog Security Labs, dependency cooldowns](https://securitylabs.datadoghq.com/articles/dependency-cooldowns/): 공격별 발견 시간, 1주일 권장
- 자체 판단: 예외를 `.npmrc`에 이유와 함께 적고 7일 뒤 지우는 것
- 관련: docs ADR-0011
