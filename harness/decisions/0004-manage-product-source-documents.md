---
status: accepted
date: 2026-11-25
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 기획서 원본은 수정하지 않고 보관하며, 스펙 작성·갱신·불일치 때만 읽는다

## 맥락과 문제

기획서는 주로 PDF로 전달되고, 화면 시안·흐름도·표 같은 이미지가 섞여 있다. 원본을 어디에 어떻게 보관할지, 에이전트가 원본을 언제 읽을지, 이미지가 섞인 PDF를 Markdown으로 변환해 쓸지 정해야 한다.

## 결정 동인

- 기획서의 핵심 정보(화면 시안, 흐름도, 표)가 이미지 안에 있다.
- PDF를 이미지로 읽으면 토큰 비용이 크다.
- 원본과 스펙에 같은 정보가 있으면 에이전트가 어느 쪽을 따를지 흔들린다.

## 검토한 선택지

- 보관 위치: `docs/references/product/` / 스펙 폴더 안
- 변환본: Markdown 변환본(Marker, Docling, MarkItDown 등)을 정본으로 / 원본만 정본으로 두고 스펙에 페이지 인용

## 결정

선택: "`docs/references/product/`에 원본만 정본으로 보관하고, 스펙에 페이지를 인용한다". 이유: 이미지가 섞인 PDF를 자동 변환하면 이미지가 빠지거나 잘못된 설명이 붙는다. 스펙이 이미 에이전트가 읽는 정식 텍스트이므로 별도 변환본은 중복이다.

규칙:

- **보관:** 기획서 원본은 `docs/references/product/`, 조사 자료는 `docs/references/research/`에 둔다.
- **불변:** 원본은 수정하지 않는다. 기획이 바뀌면 `YYYY-MM-DD-<이름>.<ext>`의 새 파일로 추가한다.
- **변환본:** Markdown 변환본을 정본으로 쓰지 않는다. 스펙에 꼭 필요한 이미지만 잘라서 스펙의 `assets/`에 둔다.
- **읽는 시점:** 원본은 스펙을 처음 작성할 때, 새 버전이 왔을 때, 스펙이 모호하거나 모순될 때만 읽는다. 구현 중에는 스펙만 보고, 확인이 필요하면 인용된 페이지만 읽는다.
- **불일치:** 원본과 어긋나면 코드보다 스펙을 먼저 고친다.
- **판단 불가:** 원본으로도 판단할 수 없으면 추측하지 않고 사람에게 묻는다.

### 결과

- 좋은 점: 정보의 정본이 원본(근거)과 스펙(작업 기준) 두 계층으로 명확하다.
- 좋은 점: 페이지 인용으로 이미지와 텍스트의 대응 문제를 피한다.
- 나쁜 점: PDF를 직접 읽지 못하는 에이전트를 위해 페이지별 PNG가 필요할 수 있다.
- 나쁜 점: 원본을 읽지 않는 규칙은 가이드일 뿐이라, 강제 장치(hook)가 생기기 전까지는 에이전트가 어길 수 있다.

## 선택지별 장단점

### Markdown 변환본을 정본으로

- 좋은 점: 텍스트라 토큰이 적고 검색이 쉽다.
- 나쁜 점: 도구에 따라 이미지가 사라지거나(MarkItDown) 캡션만 남는다(Docling). VLM으로 이미지를 설명시키면 제목·그래프 종류·축 값을 틀리거나 지어낸다.
- 나쁜 점: 한국어 문서 벤치마크에서 모든 모델이 표 영역에서 가장 약했다.

## 참고

- 근거 레퍼런스:
  - [MarkItDown vs Docling vs Marker](https://www.danilchenko.dev/posts/markitdown-vs-docling-vs-marker/): 도구별 이미지 처리
  - [NVIDIA: Approaches to PDF data extraction](https://developer.nvidia.com/blog/approaches-to-pdf-data-extraction-for-information-retrieval): VLM 설명의 오류
  - [KDoc-OCRBench-V2](https://huggingface.co/datasets/ONTHEIT/KDoc-OCRBench-V2): 한국어 공공문서 표 인식 약점
  - [카카오페이 SDD 실전기](https://tech.kakaopay.com/post/ifkakao-agentic-coding/): 문제 시 코드가 아니라 스펙으로 돌아감
  - [GitHub Spec Kit](https://github.com/github/spec-kit): clarify 단계로 모호함을 질문으로 해결
- 확인하지 못한 것: Codex·Gemini의 PDF 직접 읽기 지원
- 관련: ADR-0005, ADR-0006, 가이드 `harness/specs/project/README.md`
