// 주소의 page, postId 검사(plan.md 3절 "페이지", "삭제된 게시글").
// 안전한 양의 정수: 10진 숫자만, 앞자리 0 없음, max 이하.

export const maxPage = "2147483647";
export const maxPostId = "9223372036854775807";

// isSafePositiveInt는 value가 max 이하의 양의 정수 표기인지 본다. 큰 수도 정확히 비교하려고 문자열로 비교한다.
export function isSafePositiveInt(value: string | string[] | undefined, max: string): value is string {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return false;
  }
  return value.length < max.length || (value.length === max.length && value <= max);
}

// parsePage는 page 쿼리를 읽는다. 안전한 양의 정수가 아니면 1이다.
export function parsePage(value: string | string[] | undefined): number {
  return isSafePositiveInt(value, maxPage) ? Number(value) : 1;
}
