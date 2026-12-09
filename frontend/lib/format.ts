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

// formatTime은 로그인 잠금 해제 시각(HH:mm)이다.
export function formatTime(iso: string): string {
  const p = seoulParts(iso);
  return `${p.hour}:${p.minute}`;
}

// formatRemaining은 로그인 잠금의 남은 시간(M분 S초)이다. 초 미만은 올려, 0이 되기 전까지 0초로 보이지 않는다.
export function formatRemaining(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
}
