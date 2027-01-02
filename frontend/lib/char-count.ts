// 글자 수는 유니코드 코드 포인트로 센다. 서버와 DB(char_length)와 같다(plan.md 3절 "글자 수").
// String의 length는 UTF-16 단위라 이모지 하나를 2자로 세므로 쓰지 않는다.

export function countChars(value: string): number {
  return Array.from(value).length;
}

// 널 문자를 뺀다. 붙여 넣은 글에 섞여 와도 보이지 않고, 서버가 받지 않는다.
export function stripNul(value: string): string {
  return value.replaceAll("\0", "");
}

// 널 문자를 빼고 앞에서부터 max 코드 포인트만 남긴다.
export function limitChars(input: string, max: number): string {
  const value = stripNul(input);
  return countChars(value) <= max ? value : Array.from(value).slice(0, max).join("");
}

const countFormat = new Intl.NumberFormat("ko-KR");

// 글자 수 표시의 숫자(천 단위 쉼표).
export function formatCount(n: number): string {
  return countFormat.format(n);
}
