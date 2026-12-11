import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { dayHref } from "@/lib/days";
import { type Episode } from "@/lib/episodes/episode";
import episodeSourceOf from "@/lib/episodes/episodeSourceOf";
import { siteHref } from "@/lib/siteCatalog";
import siteSlug from "@/lib/siteSlug";
import updateRhythm, { updatesByMonth } from "@/lib/updateRhythm";
import { catalogLatestDay } from "@/lib/workCatalog";
import { dateLabel } from "@/lib/worksOfDay";
import { type CatalogEntry, daysOf, weekdayJa } from "@/types/work";
import EpisodeList from "../EpisodeList";
import styles from "./style.module.css";

export type WorkDetailProps = {
  /** サーバーで取れた話の一覧。鍵はサイトの url。取れなかったサイトは null か無し */
  episodes: Record<string, Episode[] | null>;
  work: CatalogEntry;
};

/**
 * 作品1つぶん。「この作品は何曜日に更新されるのか」「どこで読めるのか」に答える。
 *
 * 出しているのは台帳に貯めた実績で、サイトが掲げている更新日ではない。
 * 隔週や月1の作品は曜日が1つしか出ないので、言い切らない書き方にしている。
 */
export default function WorkDetail({
  episodes,
  work,
}: WorkDetailProps): React.JSX.Element {
  const days = daysOf(work.dayBits);
  const latestDay = catalogLatestDay() ?? work.lastSeen;
  const rhythm = updateRhythm(work.updates, latestDay);
  const episodeSites = work.sites.filter(
    (site) => episodeSourceOf(site.siteUrl) !== undefined,
  );

  return (
    <div className={styles.container}>
      <header className={styles.head}>
        <div className={styles.cover} data-artwork={true}>
          <Image
            alt=""
            fill={true}
            priority={true}
            quality={100}
            sizes="(width < 768px) 45vw, 260px"
            src={work.thumbnailUrl ?? "/no-image.png"}
          />
        </div>
        <div className={styles.summary}>
          <h1 className={styles.title}>{work.title}</h1>
          <dl className={styles.facts}>
            {days.length === 0 ? null : (
              <div className={styles.fact}>
                <dt className={styles.factLabel}>更新を見た曜日</dt>
                {/* その曜日の一覧へ戻れるようにする。作品ページの行き止まりを開ける */}
                <dd className={styles.factValue}>
                  {days.map((day, index) => (
                    <Fragment key={day}>
                      {index === 0 ? null : "・"}
                      <Link className={styles.dayLink} href={dayHref(day)}>
                        {`${weekdayJa[day]}曜`}
                      </Link>
                    </Fragment>
                  ))}
                </dd>
              </div>
            )}
            {rhythm === null ? null : (
              <div className={styles.fact}>
                <dt className={styles.factLabel}>更新の間隔</dt>
                <dd className={styles.factValue}>
                  {rhythm.paused ? `${rhythm.rhythm}・休載中` : rhythm.rhythm}
                </dd>
              </div>
            )}
            <div className={styles.fact}>
              <dt className={styles.factLabel}>最後の更新</dt>
              <dd className={styles.factValue}>{dateLabel(work.lastSeen)}</dd>
            </div>
          </dl>
        </div>
      </header>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>読めるサイト</h2>
        <ul className={styles.sites}>
          {work.sites.map((site) => (
            <li className={styles.site} key={site.siteUrl}>
              <a
                className={styles.siteLink}
                href={site.url}
                rel="noreferrer"
                target="_blank"
              >
                <Image
                  alt=""
                  className={styles.siteIcon}
                  height={20}
                  src={`/site-icons/${siteSlug(site.siteUrl)}.png`}
                  width={20}
                />
                <span className={styles.siteName}>{site.name}で読む</span>
              </a>
              <Link
                className={styles.siteMore}
                href={siteHref(siteSlug(site.siteUrl))}
              >
                {site.name}の更新曜日
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {episodeSites.map((site) => (
        <section className={styles.section} key={site.siteUrl}>
          <h2 className={styles.sectionTitle}>
            {episodeSites.length === 1 ? "話の一覧" : `${site.name}の話の一覧`}
          </h2>
          <EpisodeList
            initial={episodes[site.siteUrl] ?? null}
            siteUrl={site.siteUrl}
            slug={work.slug}
          />
        </section>
      ))}
      {/* 履歴が無ければ見出しごと出さない。下の断り書きと同じ線 */}
      {work.updates.length === 0 ? null : (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>更新を見つけた日</h2>
          <dl className={styles.history}>
            {updatesByMonth(work.updates, latestDay).map((month) => (
              <div className={styles.historyMonth} key={month.label}>
                <dt className={styles.historyLabel}>{month.label}</dt>
                <dd className={styles.historyDays}>
                  {month.days.map((day) => `${day}日`).join("・")}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {/*
       * 曜日だけでなく間隔と履歴も説明するので、履歴がある限り出す。
       * 1つの文字列にしておく。JSX で行を分けると「。」の後ろに空白が入る
       */}
      {work.updates.length === 0 ? null : (
        <p className={styles.note}>
          {
            "更新の曜日・間隔・日付は、ComicTime が毎日見に行って更新を見つけた日から作っています。隔週・月1の作品は曜日が1つだけ出ます。更新を見つけた日は、2026年8月17日から記録しています。"
          }
        </p>
      )}
    </div>
  );
}
