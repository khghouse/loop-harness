# 아키텍처 문서 작성 가이드

파일 여러 개를 읽어야 알 수 있는 전체 그림을 한 문서에 짧게 적는 방법.
에이전트가 "어디를 고쳐야 하는가"를 빨리 찾게 하는 지도입니다. 설명서가 아닙니다.

## 위치

| 구분 | 경로 |
|---|---|
| 아키텍처 문서 | `docs/architecture.md` |
| 기술 스택 | `docs/tech-stack.md` |
| 패키지 안의 역할과 규칙 | 패키지마다 `AGENTS.md` (`harness/conventions/README.md`) |

## 언제 쓰는가

- 프로젝트 세팅이 끝난 뒤
- 구조에 관한 ADR(저장소 구성, 계층, 데이터 흐름)이 수락되거나 대체될 때
- 코드와 맞추려고 자주 고치지 않습니다. 문서가 실제 구조와 어긋난 것을 발견하면 고칩니다.

## 담는 것

- **개요:** 요청과 데이터가 어떤 부분을 거쳐 흐르는지 한두 문장
- **코드 지도:** 최상위 폴더와 그 역할, 서로의 관계, 생성 코드와 그 원본
- **불변 조건:** 항상 지켜야 하는 구조 규칙. "무엇을 하지 않습니다"로 쓰는 경우가 많습니다
- **경계와 공통 관심사:** 시간, 오류, 인증, 데이터 저장소처럼 여러 부분에 걸친 약속

## 담지 않는 것

- 파일 하나하나와 그 안의 구현. 에이전트가 저장소를 읽습니다.
- 자주 바뀌는 것
- 기술의 버전과 선택 이유. `docs/tech-stack.md`와 ADR에 있습니다.
- 패키지 안의 역할과 코드 규칙. 패키지 `AGENTS.md`에 있습니다.
- 파일 링크. 이름만 적습니다. 링크는 쉽게 깨집니다.

## 길이

한 화면에서 읽을 수 있게 짧게 씁니다. 넘치면 패키지 `AGENTS.md`나 ADR로 옮길 것이 있는지 봅니다.

## 근거

- [matklad, ARCHITECTURE.md](https://matklad.github.io/2021/02/06/ARCHITECTURE.md.html): 개요, 코드 지도, 불변 조건, 계층 경계, 공통 관심사. 자주 바뀌는 것은 빼고, 파일은 링크하지 않고 이름만, 짧게
- [OpenAI, Harness engineering](https://openai.com/index/harness-engineering/): AGENTS.md는 목차, `docs/`가 기록의 원본, 최상위 아키텍처 문서는 도메인과 계층의 지도
- [Anthropic, Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents): 가장 작은 고신호 토큰, 지시 파일은 처음부터 넣고 나머지는 필요할 때 찾는 혼합 방식
- 이 하네스의 판단: `docs/architecture.md`에 둠, 구조 ADR이 바뀔 때 다시 봄
