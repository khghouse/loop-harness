# 기술 스택 문서 작성 가이드

프로젝트가 지금 쓰는 기술을 한 문서에 요약하는 방법.
기술 스택 문서는 "지금 무엇을 쓰는가"를 담는다. "왜 골랐는가"는 ADR에 담는다.

## 위치

| 구분 | 경로 |
|---|---|
| 서식 | `harness/tech-stack/template.md` |
| 기술 스택 문서 | `docs/tech-stack.md` |
| 기술 결정 (ADR) | `docs/decisions/` |

## 언제 쓰는가

- 프로젝트의 기술 스택을 처음 정하는 ADR이 수락된 직후
- 기술 관련 ADR이 수락되거나 대체될 때마다

## 작성 규칙

### 담는 것

- 구성: 시스템이 어떤 부분으로 이루어지는지 한두 문장
- 스택: 언어, 프레임워크, 라이브러리, 저장소 등 런타임에 쓰는 기술
- 개발 도구: 테스트, 린트, 포맷, 빌드 도구
- 기술 제약: 에이전트와 사람이 지켜야 하는 기술적 제약

### 담지 않는 것

- 선택 이유와 버린 대안: ADR에 쓰고, 이 문서에서는 링크만 한다.
- 빌드, 테스트, 검증 명령: AGENTS.md에 쓴다. 모든 에이전트가 매번 읽는 곳이므로 같은 명령을 두 곳에 쓰지 않는다.
- 아키텍처: `docs/architecture.md`(`harness/architecture/README.md`)에 쓴다. 파일 배치는 에이전트가 저장소를 직접 읽는다.
- 비밀번호, API 키 등 민감 정보

### 버전

- 메이저와 마이너까지만 적는다. 예: `1.27`
- 정확한 버전의 원본은 의존성 파일(`go.mod`, `package.json` 등)이다. 머리말에 그 경로를 적는다.
- 의존성 파일이 아직 없으면 ADR에서 정한 버전을 적고, 정하지 않은 버전은 "뼈대 생성 시 확정"으로 둔다. 의존성 파일이 생기면 머리말의 원본을 그 경로로 바꾸고 버전을 맞춘다.

### 근거

- 모든 행의 근거 열에 그 기술을 정한 ADR을 링크한다. 예: `docs ADR-0001`
- ADR이 없는 기술은 이 문서에 넣지 않는다. 먼저 ADR을 쓴다.

## 갱신 절차

1. 기술 관련 ADR이 수락되면 해당 행을 추가하거나 고친다.
2. ADR이 대체되면 근거 열을 새 ADR로 바꾼다.
3. 버전을 올렸으면 의존성 파일과 맞는지 확인한다.
4. 최종 갱신일을 바꾼다.

## 완료 전 점검

- [ ] 모든 행에 근거 ADR이 있고, 그 ADR의 상태가 `accepted`다.
- [ ] 버전이 의존성 파일과 메이저, 마이너 수준에서 일치한다.
- [ ] 명령, 선택 이유, 아키텍처 설명, 민감 정보가 들어 있지 않다.

## 근거

- [Kiro steering](https://kiro.dev/docs/steering/): `tech.md`에 프레임워크, 라이브러리, 개발 도구, 기술 제약. 민감 정보 금지
- [arc42 4장](https://docs.arc42.org/section-4/): 기술 결정을 짧은 표로 요약하고 상세 내용으로 링크
- [GitHub Copilot 저장소 지침](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions): 언어, 프레임워크, 런타임과 도구의 버전
- [agents.md](https://agents.md), [Claude Code best practices](https://code.claude.com/docs/en/best-practices): 명령은 지시 파일에. 아키텍처와 파일 배치는 지시 파일에 쓰지 않음
- 이 하네스의 판단: 버전은 메이저와 마이너까지만, 명령은 AGENTS.md에만, ADR 없는 기술은 넣지 않음
