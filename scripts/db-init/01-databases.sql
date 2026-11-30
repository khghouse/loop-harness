-- 테스트 DB와 E2E DB. 컨테이너를 처음 띄울 때(볼륨이 비어 있을 때)만 실행된다.
-- 이미 있는 볼륨에서는 scripts/check.sh가 없는 DB를 만든다.
CREATE DATABASE community_board_test;
CREATE DATABASE community_board_e2e;
