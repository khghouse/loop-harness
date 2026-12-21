import type { components } from "@/lib/api/schema.gen";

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

// 검색 조건(post-search data-model.md 검색 조건.field). 값은 계약의 SearchField다.
export type SearchField = components["schemas"]["SearchField"];
const searchFields: readonly SearchField[] = ["all", "title", "author"];

// Search는 주소에서 읽은 검색 상태다. q는 앞뒤 공백을 지운 값이고, 빈 값이면 검색하지 않는 상태다.
export type Search = { field: SearchField; q: string };

// parseField는 field 쿼리를 읽는다. 세 값이 아니거나 여러 번 오면 all이다(post-search plan.md 3절 "화면이 주소를 읽는 법").
export function parseField(value: string | string[] | undefined): SearchField {
  return searchFields.find((field) => field === value) ?? "all";
}

// parseQuery는 q 쿼리의 앞뒤 공백을 지운 값을 준다. 여러 번 오면 없는 것으로 본다(빈 값).
export function parseQuery(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

// 정렬(post-sort data-model.md 정렬 조건.sort). 값은 계약의 PostSort다.
export type PostSort = components["schemas"]["PostSort"];
const postSorts: readonly PostSort[] = ["latest", "views", "comments"];

// parseSort는 sort 쿼리를 읽는다. 세 값이 아니거나 여러 번 오면 latest다(post-sort plan.md 3절 "화면이 주소를 읽는 법").
export function parseSort(value: string | string[] | undefined): PostSort {
  return postSorts.find((sort) => sort === value) ?? "latest";
}

// ListState는 목록 주소의 검색 상태와 정렬이다. sort가 없으면 최신순이다.
export type ListState = Search & { sort?: PostSort };

// listHref는 목록 주소다. 검색 중이면 field, q를, 최신순이 아니면 sort를 붙인다. page가 없으면 1페이지 주소다
// (post-search plan.md 3절 "페이지 이동 링크", post-sort plan.md 3절 "주소의 정렬").
export function listHref(state: ListState, page?: number): string {
  const params = new URLSearchParams();
  if (state.q !== "") {
    params.set("field", state.field);
    params.set("q", state.q);
  }
  if (state.sort !== undefined && state.sort !== "latest") {
    params.set("sort", state.sort);
  }
  if (page !== undefined) {
    params.set("page", String(page));
  }
  const query = params.toString();
  return query === "" ? "/" : `/?${query}`;
}
