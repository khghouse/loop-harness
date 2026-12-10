---
status: accepted
date: 2026-11-27
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# PostgreSQL에 sqlc와 pgx로 접근하고, goose로 마이그레이션합니다

## 맥락과 문제

게시글, 댓글, 회원, 로그인 실패 기록, 운영 로그를 저장해야 합니다(프로젝트 스펙의 핵심 엔티티). 삭제된 게시글과 댓글은 영구 삭제하지 않고 보관합니다(CB-D-008, CB-D-010). 데이터베이스, Go에서의 접근 방식, 스키마 변경 방식을 정해야 합니다.

## 결정 동인

- 에이전트와 리뷰어가 실제로 실행되는 SQL을 볼 수 있을 것
- 타입 오류를 실행 전에 잡을 것
- Go 생태계에서 널리 쓰일 것

## 검토한 선택지

- 접근 방식: sqlc / GORM / Ent
- 마이그레이션: goose / golang-migrate / Atlas

## 결정

선택:

- **데이터베이스:** PostgreSQL. 드라이버는 pgx.
- **접근 방식:** sqlc. SQL 파일을 쓰면 타입이 안전한 Go 코드가 생성됩니다.
- **마이그레이션:** goose. SQL 파일 방식이고, 필요하면 Go로 쓴 마이그레이션도 쓸 수 있습니다.
- **로컬 실행:** Docker Compose로 PostgreSQL을 띄웁니다.

이유:

- sqlc는 쿼리가 SQL로 그대로 드러나고, 코드 생성과 컴파일 단계에서 타입이 검사됩니다. GORM은 가장 많이 쓰이지만 검사가 런타임에 이루어지고 쿼리가 숨습니다.
- pgx는 PostgreSQL 전용 드라이버로 sqlc와 함께 쓰입니다.
- goose와 golang-migrate는 비슷한 SQL 파일 방식입니다. goose는 Go 마이그레이션도 지원해, 데이터를 옮기는 마이그레이션이 필요할 때 유리합니다.
- Docker는 개발 환경에 이미 설치되어 있습니다.

### 결과

- 좋은 점: 모든 쿼리가 리뷰할 수 있는 SQL 파일로 남습니다.
- 좋은 점: 쿼리와 스키마가 맞지 않으면 코드 생성 단계에서 오류가 납니다.
- 나쁜 점: 조건이 바뀌는 동적 쿼리를 쓰기 번거롭습니다. 게시글 검색은 조건 3가지와 정렬 3가지가 있어(CB-US-10, CB-US-11) 쿼리 설계가 필요합니다.
- 나쁜 점: JPA 같은 연관관계 매핑, 변경 감지가 없습니다. 연관 데이터는 쿼리로 직접 조인합니다.

## 선택지별 장단점

### GORM

- 좋은 점: 가장 많이 쓰이고, JPA와 비슷해 익숙합니다. 코드가 짧습니다.
- 나쁜 점: 쿼리가 런타임에 만들어져 오류도 런타임에 드러납니다. N+1 같은 숨은 쿼리가 생길 수 있습니다.

### Ent

- 좋은 점: 스키마를 Go 코드로 정의하고, 타입이 안전한 쿼리 API를 생성합니다.
- 나쁜 점: 학습 비용이 크고 생성 코드가 많습니다.

### Atlas

- 좋은 점: 원하는 스키마를 선언하면 변경을 계산하고, 위험한 변경을 미리 경고합니다.
- 나쁜 점: 이 규모에는 기능이 과합니다.

## 참고

- 근거 레퍼런스:
  - [GORM vs sqlc vs Ent 2026 (tech-insider)](https://tech-insider.org/gorm-vs-sqlc-vs-ent-2026/), [sqlc vs gorm vs ent (danilchenko)](https://www.danilchenko.dev/posts/sqlc-vs-gorm-vs-ent/), [Encore: GORM vs sqlc](https://encore.dev/articles/gorm-vs-sqlc): 접근 방식 비교 (블로그, 벤더 글)
  - [Encore: database migration tools](https://encore.dev/articles/database-migration-tools), [Atlas: picking a migration tool](https://www.atlasgo.io/blog/2022/12/01/picking-database-migration-tool): 마이그레이션 도구 비교 (Atlas 글은 벤더 작성)
- 관련: docs ADR-0003 (세션 저장소), docs ADR-0005 (DB 테스트)
