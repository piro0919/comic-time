"use client";
import { useEffect, useState } from "react";
import { recentWorksPath } from "@/lib/markFavorites";
import { type RecentDay } from "@/types/work";
import Favorites from "../Favorites";
import styles from "./style.module.css";

/**
 * 前に取れた7日ぶん。ほかの画面から戻ってきたとき、取り直すあいだはこれを出す。
 * 空のまま待たせると高さが足りず、戻ったときの位置がずれる。
 */
let lastDays: null | RecentDay[] = null;

/**
 * トップに置くお気に入りの一覧。直近7日ぶんは開いてから取りに行く。
 *
 * 前はトップの HTML に全員ぶん載せていて、使わない人にも約1MBの文字列を送っていた。
 * 取りに行くのは、お気に入りの側が出ているときだけ。どちらが出ているかは
 * markFavorites が付けた印で決まり、開いているあいだは変わらない。
 *
 * 取れるまでは Favorites を描かない。空の7日ぶんを渡すと、
 * 登録がどこにも出てこなかったとみなして捨ててしまう。
 */
export default function HomeFavorites(): React.JSX.Element {
  const [days, setDays] = useState<null | RecentDay[]>(lastDays);
  const [failed, setFailed] = useState(false);
  /** 今の7日ぶんが届いたか。届くまで lastDays を仮に出す */
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    if (document.documentElement.dataset.fav !== "1") {
      return undefined;
    }

    const controller = new AbortController();

    async function load(): Promise<void> {
      try {
        const res = await fetch(recentWorksPath, { signal: controller.signal });

        if (!res.ok) {
          throw new Error(String(res.status));
        }

        lastDays = (await res.json()) as RecentDay[];
        setDays(lastDays);
        setFresh(true);
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      }
    }

    void load();

    return (): void => {
      controller.abort();
    };
  }, []);

  if (days === null) {
    return (
      <p className={styles.note}>
        {failed
          ? "お気に入りの更新を読み込めませんでした。"
          : "お気に入りの更新を読み込んでいます…"}
      </p>
    );
  }

  return <Favorites days={days} fresh={fresh} heading={false} />;
}
