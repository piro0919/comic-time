"use client";
import { track } from "@vercel/analytics";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useLocalStorage } from "usehooks-ts";
import favoritesKey from "@/lib/favoritesKey";
import {
  followSite,
  followWork,
  unfollowSite,
  unfollowWork,
} from "@/lib/follows";
import { favoriteAddEvent } from "@/lib/funnelEvents";
import useAccountSession from "@/lib/useAccountSession";

/**
 * 追いかける対象は作品とサイトの2種類。
 * 作品は更新曜日が決まっているので、曜日ごとに登録させる必要はない。
 * 「このサイトは全部見る」という追い方もあるため、サイトも登録できるようにする。
 *
 * 作品は題名から作った見出しで持つ。サイトによっては作品のURLが話ごとに変わり、
 * URLで持つと登録した回が流れた時点で追えなくなるため。
 * 以前の登録はURLのまま入っているので、どちらでも当たるようにしてある。
 *
 * ログインしているあいだは、押すたびにサーバーへも書く。手元はその写しになる。
 * ログインしていなければ手元だけで完結する。読み出しは今までどおり手元から行うので、
 * サーバーへの書き込みが遅れても画面は待たない。
 */
type Stored = {
  sites: string[];
  /**
   * 登録した作品の題名。見出しはハッシュで題名に戻せず、
   * 7日より外の作品はサーバ側にも名前が無いため、手元に控える。
   * 共有リンクには載せない。短さを保つため、渡すのは見出しだけにする。
   */
  titles?: Record<string, string>;
  works: string[];
};

export type Favorites = {
  /** 昔の形での登録を、今の見出しでの登録に置き換える */
  adoptTitle: (workKey: string, legacyKeys: string[]) => void;
  followsSite: (siteUrl: string) => boolean;
  /** 題名も分からず、どのカードにも繋がらない登録を捨てる */
  forgetWorks: (keys: string[]) => void;
  /** 今の見出しか、昔の形のどれかが入っていれば登録済み */
  hasWork: (workKey: string, legacyKeys: string[]) => boolean;
  /** 一覧に出てきた登録の題名を控える。すでに同じものがあれば何もしない */
  rememberTitle: (workKey: string, title: string) => void;
  /** 受け取った登録で丸ごと書き換える。画面の件数もここを通せば追いつく */
  replaceAll: (next: Stored) => void;
  siteUrls: string[];
  /** 控えてある題名。休眠中の作品を名前で出すために使う */
  titles: Record<string, string>;
  toggleSite: (siteUrl: string) => void;
  /** 入れるときは今の見出しで。外すときは昔の形のぶんも一緒に落とす */
  toggleWork: (workKey: string, legacyKeys: string[]) => void;
  /**
   * 画面に出せる登録の数。題名を控えていないものは数えない。
   * 数えると、件数だけが多くて中身の無い状態になる。
   * 次にその作品が更新された時点で見出しが繋がり、数に入る
   */
  visibleWorkCount: number;
  workUrls: string[];
};

function toggle(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

/**
 * 手元の登録を読み書きする本体。呼ぶのは FavoritesProvider だけ。
 *
 * localStorage の購読はこの中に1つある。カードごとに呼ぶと購読も1枚ごとに増え、
 * 書き込みのたびに全員が読み直す。実測で、登録100件を開いただけで
 * localStorage を19万回読み、385MBぶんの文字列を解析していた。
 * 登録が300件あると数GBまで膨らみ、iOS のホーム画面アプリはそこで落ちる。
 */
export function useFavoritesState(): Favorites {
  // サーバ側では空になるため、読み出しは描画後にする（表示のズレを避ける）
  const { data: session, isPending } = useAccountSession();
  // 確かめている間に押したぶんも送る。ログインしていなければサーバーが何もせず返す
  const signedIn = session !== null || isPending;
  const [stored, setStored] = useLocalStorage<Stored>(
    favoritesKey,
    { sites: [], works: [] },
    { initializeWithValue: false },
  );
  const workSet = useMemo(() => new Set(stored.works), [stored.works]);
  // ?? {} を毎回作ると、これを依存に置いた下の useMemo が効かなくなる
  const titles = useMemo(() => stored.titles ?? {}, [stored.titles]);
  /**
   * rememberTitle が見る、今の題名の控え。依存に置くと、控えるたびに関数が別物になる。
   * 同じ作品が違う表記で2枚並ぶと、互いに書き換え合って止まらない。
   * カードの useEffect より先に新しくするため、useLayoutEffect で写す
   */
  const latestTitles = useRef(titles);

  useLayoutEffect(() => {
    latestTitles.current = titles;
  }, [titles]);

  const visibleWorkCount = useMemo(() => {
    const known = stored.titles ?? {};

    return stored.works.filter((entry) => Object.hasOwn(known, entry)).length;
  }, [stored.titles, stored.works]);
  const siteSet = useMemo(() => new Set(stored.sites), [stored.sites]);
  const adoptTitle: Favorites["adoptTitle"] = useCallback(
    (workKey, legacyKeys) => {
      // setStored は中身が同じでも書き込む。一覧を開くたびカードの枚数だけ書かないよう、先に見る
      if (
        workSet.has(workKey) ||
        !legacyKeys.some((entry) => workSet.has(entry))
      ) {
        return;
      }

      setStored((prev) => {
        const legacy = prev.works.filter((entry) => legacyKeys.includes(entry));

        if (legacy.length === 0 || prev.works.includes(workKey)) {
          return prev;
        }

        return {
          ...prev,
          works: [
            ...prev.works.filter((entry) => !legacyKeys.includes(entry)),
            workKey,
          ],
        };
      });
    },
    [setStored, workSet],
  );
  const followsSite: Favorites["followsSite"] = useCallback(
    (siteUrl) => siteSet.has(siteUrl),
    [siteSet],
  );
  // 手元で描けないことと、登録をやめたことは別。ここはサーバーへ触らない
  const forgetWorks: Favorites["forgetWorks"] = useCallback(
    (keys) => {
      setStored((prev) => {
        const works = prev.works.filter((entry) => !keys.includes(entry));

        if (works.length === prev.works.length) {
          return prev;
        }

        const titles = { ...(prev.titles ?? {}) };

        keys.forEach((entry) => delete titles[entry]);

        return { ...prev, titles, works };
      });
    },
    [setStored],
  );
  const hasWork: Favorites["hasWork"] = useCallback(
    (workKey, legacyKeys) =>
      workSet.has(workKey) || legacyKeys.some((entry) => workSet.has(entry)),
    [workSet],
  );
  const rememberTitle: Favorites["rememberTitle"] = useCallback(
    (workKey, title) => {
      if (latestTitles.current[workKey] === title) {
        return;
      }

      setStored((prev) => {
        // 登録していないものの題名は控えない。控えても使い道がない
        if (!prev.works.includes(workKey)) {
          return prev;
        }

        const titles = prev.titles ?? {};

        if (titles[workKey] === title) {
          return prev;
        }

        return { ...prev, titles: { ...titles, [workKey]: title } };
      });
    },
    [setStored],
  );
  const replaceAll: Favorites["replaceAll"] = useCallback(
    (next) => {
      setStored(next);
    },
    [setStored],
  );
  const toggleSite: Favorites["toggleSite"] = useCallback(
    (siteUrl) => {
      if (!siteSet.has(siteUrl)) {
        track(favoriteAddEvent, {
          first: workSet.size + siteSet.size === 0,
          kind: "site",
        });
      }

      if (signedIn) {
        void (siteSet.has(siteUrl)
          ? unfollowSite(siteUrl)
          : followSite(siteUrl));
      }

      setStored((prev) => ({ ...prev, sites: toggle(prev.sites, siteUrl) }));
    },
    [setStored, signedIn, siteSet, workSet],
  );
  const toggleWork: Favorites["toggleWork"] = useCallback(
    (workKey, legacyKeys) => {
      // どちらへ倒れるかは押す前の状態で決まる。サーバーにも同じ向きを伝える
      const wasAdded =
        workSet.has(workKey) || legacyKeys.some((key) => workSet.has(key));

      if (!wasAdded) {
        track(favoriteAddEvent, {
          first: workSet.size + siteSet.size === 0,
          kind: "work",
        });
      }

      if (signedIn) {
        void (wasAdded ? unfollowWork(workKey) : followWork(workKey));
      }

      setStored((prev) => {
        const added =
          prev.works.includes(workKey) ||
          legacyKeys.some((entry) => prev.works.includes(entry));
        const rest = prev.works.filter(
          (entry) => entry !== workKey && !legacyKeys.includes(entry),
        );

        if (!added) {
          return { ...prev, works: [...rest, workKey] };
        }

        // 外したら題名の控えも捨てる。残しても増えるだけ
        const titles = { ...(prev.titles ?? {}) };

        delete titles[workKey];

        return { ...prev, titles, works: rest };
      });
    },
    [setStored, signedIn, siteSet, workSet],
  );

  /**
   * 返すものを固定する。包まないと呼ばれるたびに別のオブジェクトになり、
   * これを依存に置いた useMemo が一度も効かない。お気に入りの画面は
   * それで7日ぶん1,900作品の組み立てを描き直しのたびに繰り返していた。
   */
  return useMemo(
    () => ({
      adoptTitle,
      followsSite,
      forgetWorks,
      hasWork,
      rememberTitle,
      replaceAll,
      siteUrls: stored.sites,
      titles,
      toggleSite,
      toggleWork,
      visibleWorkCount,
      workUrls: stored.works,
    }),
    [
      adoptTitle,
      followsSite,
      forgetWorks,
      hasWork,
      rememberTitle,
      replaceAll,
      stored.sites,
      stored.works,
      titles,
      toggleSite,
      toggleWork,
      visibleWorkCount,
    ],
  );
}

/**
 * 画面に配る側。Provider を置き忘れた場所で呼ぶと気付けるよう、既定は入れない。
 */
export const FavoritesContext = createContext<Favorites | null>(null);

/** 登録の読み書き。値は Provider が持っている1つを共有する */
export default function useFavorites(): Favorites {
  const value = useContext(FavoritesContext);

  if (value === null) {
    throw new Error("FavoritesProvider の中で使ってください");
  }

  return value;
}
