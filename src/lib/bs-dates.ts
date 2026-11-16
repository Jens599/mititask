import DateConverter from "@remotemerge/nepali-date-converter";

export type BsDate = { year: number; month: number; day: number };
export type GregorianDate = { year: number; month: number; day: number };

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function bsDateKey(date: BsDate) {
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function toGregorian(date: BsDate): GregorianDate {
  const converted = new DateConverter(
    `${date.year}-${pad(date.month)}-${pad(date.day)}`,
  ).toAd();
  return { year: converted.year, month: converted.month, day: converted.date };
}

export function toBsDate(date: GregorianDate): BsDate {
  const converted = new DateConverter(
    `${date.year}-${pad(date.month)}-${pad(date.day)}`,
  ).toBs();
  return { year: converted.year, month: converted.month, day: converted.date };
}

export function gregorianDateKey(date: GregorianDate) {
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function bsMonthLength(year: number, month: number) {
  let length = 0;
  for (let day = 1; day <= 32; day += 1) {
    try {
      toGregorian({ year, month, day });
      length = day;
    } catch {
      break;
    }
  }
  if (!length) throw new Error("This BS month is outside the supported range.");
  return length;
}

export function kathmanduToday(): GregorianDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  })
    .formatToParts(new Date())
    .reduce<Record<string, string>>((result, part) => {
      result[part.type] = part.value;
      return result;
    }, {});

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
  };
}

export function compareBsDates(left: BsDate, right: BsDate) {
  return (
    left.year - right.year ||
    left.month - right.month ||
    left.day - right.day
  );
}

export function parseBsDateKey(value: string): BsDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function subscribeToKathmanduDate(onChange: () => void) {
  const interval = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(interval);
}

export function getKathmanduBsDateSnapshot() {
  try {
    return bsDateKey(toBsDate(kathmanduToday()));
  } catch {
    return "";
  }
}

export function getServerBsDateSnapshot() {
  return "";
}
