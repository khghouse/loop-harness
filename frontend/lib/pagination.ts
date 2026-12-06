// 페이지 번호는 5개씩 묶어 보인다(plan.md 3절 "페이지 이동 영역").
const groupSize = 5;

export type PageGroup = {
  // 보일 페이지 번호
  pages: number[];
  // 현재 페이지. 마지막 페이지를 넘으면 없다.
  current: number | null;
  // 이전, 다음 묶음의 첫 페이지. 없으면 버튼을 비활성으로 보인다.
  prev: number | null;
  next: number | null;
};

// pageGroup은 current가 속한 묶음을 준다. current가 마지막 페이지를 넘으면 마지막 페이지의 묶음을 주고, 이전과 다음은 없다.
export function pageGroup(current: number, totalPages: number): PageGroup {
  if (totalPages <= 0) {
    return { pages: [], current: null, prev: null, next: null };
  }
  const outOfRange = current > totalPages;
  const anchor = outOfRange ? totalPages : current;
  const start = Math.floor((anchor - 1) / groupSize) * groupSize + 1;
  const end = Math.min(start + groupSize - 1, totalPages);
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  if (outOfRange) {
    return { pages, current: null, prev: null, next: null };
  }
  return {
    pages,
    current,
    prev: start > 1 ? start - groupSize : null,
    next: end < totalPages ? end + 1 : null,
  };
}
