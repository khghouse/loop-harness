# Session Handoff

> 다음 세션이 이어서 작업하기 위한 노트. 세션이 끝날 때마다 **덮어쓴다**(누적하지 않음). 이전 내용은 git 이력에서 확인한다.
>
> 마지막 갱신: 2026-11-22 · 클라우드 세션 · 브랜치 `ccr-73b8a793-29xr2k`

## 현재 상태

- 업계 표준 리서치 완료: `research_notes/에이전트 루프 하네스 업계 표준/`(6개), 종합 보고서 `reports/에이전트 루프 하네스 업계 표준.md`
- 진행 방향: 백엔드(Go)/프론트엔드(Next.js)는 보류. 하네스/컨텍스트 층, 그중 `docs/`부터 구축
- `docs/` 구조 **초안**을 만들었다(사용자 검토 전): `README.md`(지도), `specs/README.md`, `plans/README.md`(형식), `plans/active|completed/`, `references/`, `decisions.md`
- 확정 사항은 이제 `docs/decisions.md`에 둔다(D-001 references 배치, D-002 handoff 운용).
- 샘플 기획서는 아직 받지 않았다.

## 플러그인(caveman, ponytail) — 보류

- 이번 세션에서도 `claude plugin list`가 비어 있었고 모드 지시문도 컨텍스트에 없었다. `.claude/settings.json`만으로는 자동 설치되지 않는다(2회 확인).
- 수동 설치 명령은 auto 모드 분류기에 거부됐다. 사용자가 설정을 미루기로 함.
- 재개 시: 모드를 Accept edits로 바꾸고 설치 명령 검증 → 개인 환경 `loop-harness`를 만들고 setup script에 설치 명령을 넣는다(Default 환경에는 넣지 않는다).
  ```
  claude plugin marketplace add juliusbrussee/caveman
  claude plugin marketplace add dietrichgebert/ponytail
  claude plugin install caveman@caveman
  claude plugin install ponytail@ponytail
  ```

## 다음 할 일

1. `docs/` 구조 초안 검토 받기 → 확정되면 `decisions.md`에 D-003으로 기록
2. 샘플 기획서 PDF를 받으면 `docs/references/`에 넣고 변환 시험 → 첫 spec 작성으로 spec 형식 검증
3. 그다음 층: 루트 `AGENTS.md`(~100줄 지도, 검증 명령을 첫머리에), CLAUDE.md는 만들지 않거나 `@AGENTS.md` 한 줄

## 미정 / 보류

- 변환본 md 상단에 출처 정보 블록(frontmatter)을 넣을지: 지켜보기로 함
- PDF → md 변환 담당(사람 / Claude): 미정. 제안은 markitdown 초안 → `pdftoppm` 페이지 이미지 → Claude가 구조 복원 → 사람 검수
- 문서 언어(한국어 / 영어): 초안은 한국어로 썼다. AGENTS.md 작성, hook 구성, 샘플 프로젝트 코드 위치(이 저장소 / 별도 저장소)
- `.loop/features.json`(리서치 권고)과 spec 수용 기준의 관계: 수용 기준 ID(A1…)를 features.json 항목으로 쓰는 안을 염두에 둠. 미정.

## 주의

- markitdown 테스트 결과: 한글은 정상이지만 제목 계층, 표 구조, 페이지 구분이 사라지고 이미지는 추출되지 않음. 테스트한 것은 직접 만든 PDF이므로 실제 기획서로 다시 확인할 것.
- markitdown은 새 컨테이너에 없으므로 필요하면 다시 설치한다.
- `.claude/settings.json`의 플러그인 설정은 시험용이다. 되돌리려면 파일을 삭제한다. 이 브랜치를 main에 병합하면 main에서도 켜진다.
