export const DAY_NAMES = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"] as const;

const weekdayNames = new Map<string, number>([
  ["Sun", 0],
  ["Mon", 1],
  ["Tue", 2],
  ["Wed", 3],
  ["Thu", 4],
  ["Fri", 5],
  ["Sat", 6],
]);

export function getDayOfWeekInTimeZone(date: Date, timeZone: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date);
  const value = weekdayNames.get(weekday);
  return value ?? 0;
}

export function getDateKeyInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getTimeZoneOffsetMs(date: Date, timeZone: string) {
  const value = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = value?.match(/^GMT([+-])(\d{2}):(\d{2})$/);

  if (!match) {
    return 0;
  }

  const offsetMs = (Number(match[2]) * 60 + Number(match[3])) * 60 * 1000;
  return match[1] === "+" ? offsetMs : -offsetMs;
}

function getTimeZoneDayBoundary(dateKey: string, timeZone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utcMidnightMs = Date.UTC(year, month - 1, day);

  return new Date(utcMidnightMs - getTimeZoneOffsetMs(new Date(utcMidnightMs), timeZone));
}

export function getWorkoutLogLookupWindow(date: Date, timeZone: string) {
  const dateKey = getDateKeyInTimeZone(date, timeZone);
  const [year, month, day] = dateKey.split("-").map(Number);
  const nextDayKey = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);

  return {
    gte: getTimeZoneDayBoundary(dateKey, timeZone),
    lt: getTimeZoneDayBoundary(nextDayKey, timeZone),
  };
}

export function formatWorkoutDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function dayLabel(dayOfWeek: number): string {
  return DAY_NAMES[dayOfWeek] ?? "Ngày";
}

export function todayLabel(dayOfWeek: number, title: string): string {
  const day = dayLabel(dayOfWeek);
  const trimmed = title.trim();
  if (!trimmed || trimmed.toLowerCase() === day.toLowerCase()) {
    return day;
  }

  const normalizedDay = day.toLowerCase();
  if (trimmed.toLowerCase().startsWith(normalizedDay)) {
    const rest = trimmed.slice(day.length).replace(/^[\s\-·:]+/, "").trim();
    return rest ? `${day} · ${rest}` : day;
  }

  return `${day} · ${trimmed}`;
}

export function getIsoWeekKeyFromDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const isoDay = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - isoDay);
  const isoYear = utcDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNumber = Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${isoYear}-W${String(weekNumber).padStart(2, "0")}`;
}

export function getIsoWeekKeyInTimeZone(date: Date, timeZone: string): string {
  return getIsoWeekKeyFromDateKey(getDateKeyInTimeZone(date, timeZone));
}

function getIsoWeekMondayUtc(weekKey: string): Date | null {
  const match = weekKey.match(/^(\d{4})-W(\d{2})$/);
  if (!match) {
    return null;
  }

  const isoYear = Number(match[1]);
  const weekNumber = Number(match[2]);
  if (!Number.isInteger(isoYear) || !Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 53) {
    return null;
  }

  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4IsoDay = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime());
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4IsoDay - 1));
  week1Monday.setUTCDate(week1Monday.getUTCDate() + (weekNumber - 1) * 7);
  return week1Monday;
}

export function shiftIsoWeekKey(weekKey: string, deltaWeeks: number): string {
  const monday = getIsoWeekMondayUtc(weekKey);
  if (!monday) {
    return weekKey;
  }

  monday.setUTCDate(monday.getUTCDate() + deltaWeeks * 7);
  return getIsoWeekKeyFromDateKey(monday.toISOString().slice(0, 10));
}

export function getNextIsoWeekKey(weekKey: string): string {
  return shiftIsoWeekKey(weekKey, 1);
}

export function getPreviousIsoWeekKey(weekKey: string): string {
  return shiftIsoWeekKey(weekKey, -1);
}

export function formatIsoWeekLabel(weekKey: string): string {
  const match = weekKey.match(/^(\d{4})-W(\d{2})$/);
  if (!match) {
    return weekKey;
  }

  return `Tuần ${Number(match[2])}/${match[1]}`;
}
