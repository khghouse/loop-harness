// 화면의 시각은 한국 시간으로 보인다(plan.md 3절 "시각").
const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function seoulParts(iso: string) {
  const parts = Object.fromEntries(formatter.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return parts as Record<"year" | "month" | "day" | "hour" | "minute", string>;
}

// formatListDate는 목록의 작성일(MM.DD)이다.
export function formatListDate(iso: string): string {
  const p = seoulParts(iso);
  return `${p.month}.${p.day}`;
}

// formatDateTime은 상세의 작성일시와 수정 시각(YYYY.MM.DD HH:mm)이다.
export function formatDateTime(iso: string): string {
  const p = seoulParts(iso);
  return `${p.year}.${p.month}.${p.day} ${p.hour}:${p.minute}`;
}
