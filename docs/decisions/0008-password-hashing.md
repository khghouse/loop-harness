---
status: accepted
date: 2026-12-09
decision-makers: 프로젝트 오너
consulted: Claude (기능 명세, 레퍼런스 조사, 제안)
confidence: medium
---

# 비밀번호는 Argon2id로 해시해 저장하고, golang.org/x/crypto를 런타임 의존성으로 허용합니다

## 맥락과 문제

회원가입(CB-US-3)과 로그인(CB-US-4)에서 회원의 비밀번호를 저장하고 확인해야 합니다. 비밀번호는 평문으로 저장하지 않고 느린 해시로 저장해야 합니다. `docs/tech-stack.md`에는 비밀번호 해시 라이브러리가 없고, 표에 없는 런타임 의존성은 먼저 ADR을 쓰게 되어 있습니다.

## 결정 동인

- OWASP 권장 사항을 따를 것
- 런타임 의존성을 최소로 둘 것
- 해시 방식과 파라미터를 나중에 올릴 수 있을 것

## 검토한 선택지

- Argon2id (`golang.org/x/crypto/argon2`)
- PBKDF2-HMAC-SHA256 (Go 표준 `crypto/pbkdf2`)
- bcrypt (`golang.org/x/crypto/bcrypt`)

## 결정

선택: "Argon2id (`golang.org/x/crypto/argon2`)".

- 파라미터는 OWASP 최소 권장값 m=19 MiB(19456 KiB), t=2, p=1로 합니다. 솔트는 무작위 16바이트, 해시 길이는 32바이트.
- 저장 형식은 PHC 문자열(`$argon2id$v=19$m=19456,t=2,p=1$<솔트>$<해시>`)입니다. 파라미터가 해시와 함께 저장되어, 파라미터를 올려도 기존 해시를 확인할 수 있습니다.
- 비교는 상수 시간 비교(`crypto/subtle`)로 합니다.
- `golang.org/x/crypto`는 해시 계산에만 씁니다. 버전은 `backend/go.mod`에서 관리합니다.

이유:

- OWASP Password Storage Cheat Sheet가 첫 번째로 권하는 방식입니다.
- `golang.org/x/crypto`는 Go 팀이 관리하는 준표준 모듈입니다.
- bcrypt는 OWASP가 기존 시스템용으로 두고, 입력이 72바이트에서 잘립니다.

### 결과

- 좋은 점: 메모리를 많이 쓰는 해시라 GPU 대입 공격에 강합니다.
- 나쁜 점: 런타임 의존성이 하나 늡니다.
- 나쁜 점: 해시 한 번에 약 19 MiB 메모리를 씁니다. 로그인과 가입이 동시에 몰리면 메모리가 늡니다. 이 규모에서는 문제가 되지 않는다고 봅니다(측정하지 않음).

### 확인 방법

- `members.password_hash`가 `$argon2id$`로 시작합니다.
- `backend/go.mod`의 직접 의존성 중 `docs/tech-stack.md`에 없는 것이 없습니다.

## 선택지별 장단점

### PBKDF2 (표준 라이브러리)

- 좋은 점: 런타임 의존성이 늘지 않습니다.
- 나쁜 점: OWASP는 FIPS-140 준수가 필요할 때의 선택으로 둡니다. 메모리를 쓰지 않아 GPU 대입에 약합니다.

### bcrypt

- 좋은 점: 널리 쓰이고 API가 단순합니다.
- 나쁜 점: 입력이 72바이트에서 잘립니다. OWASP는 Argon2id와 scrypt를 쓸 수 없을 때의 선택으로 둡니다.

## 참고

- 근거 레퍼런스:
  - [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): Argon2id 우선, 최소 파라미터 m=19 MiB, t=2, p=1
  - [golang.org/x/crypto/argon2](https://pkg.go.dev/golang.org/x/crypto/argon2): `IDKey`
  - [PHC string format](https://github.com/P-H-C/phc-string-format/blob/master/phc-sf-spec.md)
- 자체 판단: PHC 문자열로 파라미터를 함께 저장하는 것
- 출처: `docs/specs/community-board/member-auth` 기능 명세, 사용자 결정 2026-12-09
- 관련: docs ADR-0003, CB-FR-027, CB-FR-030
