-- 로그인 실패 횟수와 잠금. 상태 전이는 docs/specs/community-board/member-auth/data-model.md LoginAttempt다.

-- name: GetLoginLock :one
-- 잠긴 이메일이면 잠금 해제 시각을 읽는다. 잠기지 않았으면 행이 없다.
SELECT locked_until::timestamptz AS locked_until
FROM login_attempts
WHERE email = sqlc.arg('email') AND locked_until > now();

-- name: RecordLoginFailure :one
-- 실패를 한 문장으로 기록해 동시 요청에서도 횟수를 빠뜨리지 않는다.
-- 잠금이 지났으면 0부터 세고, 4번째 다음 실패면 10분 잠그고 0으로 되돌린다. 잠긴 동안은 바꾸지 않는다.
INSERT INTO login_attempts AS la (email, failed_count)
VALUES (sqlc.arg('email'), 1)
ON CONFLICT (email) DO UPDATE SET
    failed_count = CASE
        WHEN la.locked_until > now() THEN la.failed_count
        WHEN la.locked_until IS NOT NULL THEN 1
        WHEN la.failed_count >= 4 THEN 0
        ELSE la.failed_count + 1
    END,
    locked_until = CASE
        WHEN la.locked_until > now() THEN la.locked_until
        WHEN la.locked_until IS NOT NULL THEN NULL
        WHEN la.failed_count >= 4 THEN now() + interval '10 minutes'
        ELSE NULL
    END
RETURNING failed_count, locked_until, COALESCE(locked_until > now(), false)::boolean AS locked;

-- name: ResetLoginFailures :exec
-- 로그인에 성공하면 연속 실패 횟수를 0으로 되돌린다.
UPDATE login_attempts SET failed_count = 0, locked_until = NULL WHERE email = sqlc.arg('email');
