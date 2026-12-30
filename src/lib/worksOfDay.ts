import fs from "fs";
import path from "path";
import localThumb from "@/lib/localThumb";
import {
  type DateKey,
  type RecentDay,
  type Weekday,
  weekdayJa,
  weekdays,
  type Work,
} from "@/types/work";

const dataDir = path.join(process.cwd(), "data", "works");
const dayMs = 24 * 60 * 60 * 1000;

function dateKeyOf(date: Date): DateKey {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Tokyo",
    year: "numeric",
  }).format(date);
}

/** 曜日ごとに、直近のその曜日の日付を返す。今日はその曜日ぶんとして扱う */
export function recentDateOf(day: Weekday, from = new Date()): DateKey {
  const target = weekdays.indexOf(day);

  for (let back = 0; back < 7; back += 1) {
    const date = new Date(from.getTime() - back * dayMs);
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tokyo",
      weekday: "short",
    })
      .format(date)
      .toLowerCase();

    if (weekdays.indexOf(weekday as Weekday) === target) {
      return dateKeyOf(date);
    }
  }

  return dateKeyOf(from);
}

/**
 * 画面へ渡すぶんだけに絞る。workUrl は取得が最新話を割り出すために持っている項目で、
 * 画面は読まない。カードはクライアント側の部品なので、渡した値はそのまま HTML に載る。
 */
function forScreen(work: Work): Work {
  return {
    foundAt: work.foundAt,
    siteName: work.siteName,
    siteUrl: work.siteUrl,
    thumbnailUrl: localThumb(work.thumbnailUrl),
    title: work.title,
    url: work.url,
  };
}

/** その日に更新された作品。ファイルが無ければ空 */
function worksOfDate(date: DateKey): Work[] {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(dataDir, `${date}.json`), "utf-8"),
    ) as Work[];
  } catch {
    return [];
  }
}

/**
 * その曜日に出す作品。あとで見つかったものほど上に置く。
 * 同じ回に見つかったものは作品名の順に並べる。
 *
 * workUrl は落とす。取得が最新話を割り出すために持っている項目で、画面は読まない。
 * カードはクライアント側の部品なので、渡した値はそのまま HTML に載って送られる。
 */
export default function worksOfDay(day: Weekday): Work[] {
  return worksOfDate(recentDateOf(day))
    .map(forScreen)
    .toSorted((a, b) => {
      const diff = b.foundAt.localeCompare(a.foundAt);

      return diff === 0 ? a.title.localeCompare(b.title, "ja") : diff;
    });
}

/**
 * 「2026-08-17」を「8/17（月）」にする。
 * 曜日は必ず日本時間で読む。getDay は動いている環境の時間帯で答えるため、
 * Vercel のような UTC の環境では1日ずれる。
 */
export function dateLabel(date: DateKey): string {
  const [, month, day] = date.split("-");
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    weekday: "short",
  })
    .format(new Date(`${date}T00:00:00+09:00`))
    .toLowerCase() as Weekday;

  return `${Number(month)}/${Number(day)}（${weekdayJa[weekday]}）`;
}

/** 直近7日ぶん。新しい日から並べる */
export function recentWorks(from = new Date()): {
  date: DateKey;
  works: Work[];
}[] {
  return Array.from({ length: 7 }, (_, back) => {
    const date = dateKeyOf(new Date(from.getTime() - back * dayMs));

    return {
      date,
      works: worksOfDate(date)
        .map(forScreen)
        .toSorted((a, b) => {
          const diff = b.foundAt.localeCompare(a.foundAt);

          return diff === 0 ? a.title.localeCompare(b.title, "ja") : diff;
        }),
    };
  });
}

/** お気に入りの画面が読む形。日付の札まで付けて、直近7日ぶんを新しい日から並べる */
export function recentDays(): RecentDay[] {
  return recentWorks().map(({ date, works }) => ({
    date,
    label: dateLabel(date),
    works,
  }));
}

export const dayKeys: Weekday[] = [...weekdays];
