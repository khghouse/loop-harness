# 코드 컨벤션 작성 가이드

에이전트와 사람이 코드를 쓸 때 따를 규칙을 정하는 방법.
공식 스타일 가이드를 옮겨 적지 않습니다. 어느 가이드가 기준인지 밝히고, 그 가이드가 정하지 않은 이 프로젝트의 결정만 적습니다.

## 위치

- 패키지마다 그 폴더의 `AGENTS.md`에 둡니다. 예: `backend/AGENTS.md`, `frontend/AGENTS.md`
- 같은 폴더에 `CLAUDE.md`를 두고 `@AGENTS.md` 한 줄만 씁니다. Claude Code가 같은 내용을 읽게 하기 위해서입니다.
- 편집하는 파일에 가장 가까운 `AGENTS.md`가 우선합니다. 루트 `AGENTS.md`의 규칙은 함께 따릅니다.

## 서식

```markdown
# <패키지>

- 루트 `AGENTS.md`의 규칙을 함께 따릅니다.
- 기준: <공식 스타일 가이드와 린터>
- 아래는 기준 가이드가 정하지 않았거나, 이 프로젝트가 따로 정한 것입니다.

## <패키지나 폴더> 역할

## 규칙
```

## 담는 것

- 기준이 되는 공식 스타일 가이드의 이름과 위치, 판정하는 린터
- 패키지나 폴더의 역할, 생성 코드의 위치와 원본
- 기준 가이드가 정하지 않았거나 이 프로젝트가 다르게 정한 것
- 코드 리뷰에서 같은 지적이 두 번 나온 것

## 담지 않는 것

- 기준 가이드의 내용을 옮긴 것. 에이전트는 이미 압니다.
- 린터와 포매터가 잡는 것. 예외 없이 지켜야 하는 규칙은 문장이 아니라 린터 설정으로 옮깁니다.
- 개인 취향
- 명령. `docs/commands.md`의 "검증 명령"에 둡니다.

## 쓰는 곳

- 구현 역할이 코드를 쓸 때 따릅니다.
- 코드 리뷰는 규칙 위반(D)의 근거로 이 규칙을 인용합니다. 여기에도 기준 가이드에도 없는 것은 개인 취향으로 보고 지적하지 않습니다.

## 갱신

- 코드 리뷰에서 같은 지적이 두 번 나오면 규칙으로 더합니다. 린터로 잡을 수 있으면 린터 설정을 먼저 검토합니다.
- 패키지 하나의 `AGENTS.md`는 200줄을 넘기지 않습니다.

## 근거

- [agents.md](https://agents.md): "Code style" 절, 모노레포는 패키지마다 AGENTS.md, 가장 가까운 파일이 우선
- [Claude Code best practices](https://code.claude.com/docs/en/best-practices), [Claude Code memory](https://code.claude.com/docs/en/memory): 코드를 읽어서 알 수 있는 것은 빼고, 저장소에 없는 결정과 두 번 고친 것을 넣음, 예외 없는 규칙은 강제 수단으로, 200줄 이하
- [Google Go Style Guide](https://google.github.io/styleguide/go/guide): gofmt로 강제하고 나머지는 사람이 판단, 가이드가 정하지 않은 부분은 작성자가 정함
- Next.js 문서 "Project structure": 구성은 정해 주지 않으니 하나를 골라 일관되게 씁니다
- [Custom code review rules for Codex](https://developers.openai.com/blog/custom-code-review-rules-for-codex): 기계적 검사는 CI에 맡김, 규칙은 적게 시작
- 이 하네스의 판단: 패키지 AGENTS.md에 둠, 두 번 나온 지적을 규칙으로 더함
