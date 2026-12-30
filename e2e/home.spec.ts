import { expect, type Page, test } from "@playwright/test";
import favoritesKey from "../src/lib/favoritesKey";
import { recentWorksPath } from "../src/lib/markFavorites";
import { workKey } from "../src/lib/workCards";
import { type RecentDay } from "../src/types/work";

/**
 * トップの通信量に関わる作り。どれも見た目では気づきにくいので、仕組みの側を確かめる。
 *
 * - 7日ぶんの作品は、お気に入りのある人だけが取りに行く
 * - 画面の外のカードは題名を描かず（書体を読み込まない）、描く前と後で高さが同じ
 */

/** 登録を1件入れて開く。返すのは登録した作品の題名と、手元に入れた見出し */
async function favorOne(page: Page): Promise<{ key: string; title: string }> {
  const days = (await (
    await page.request.get(recentWorksPath)
  ).json()) as RecentDay[];
  const work = days.flatMap(({ works }) => works).at(0);

  if (work === undefined) {
    throw new Error("7日ぶんのどこかに作品があるはず");
  }

  const key = workKey(work.siteUrl, work.title);

  await page.addInitScript(
    ([name, value]) => {
      localStorage.setItem(name, value);
    },
    [
      favoritesKey,
      JSON.stringify({
        sites: [],
        titles: { [key]: work.title },
        works: [key],
      }),
    ] as const,
  );

  return { key, title: work.title };
}

function recentRequests(page: Page): string[] {
  const requests: string[] = [];

  page.on("request", (request) => {
    if (new URL(request.url()).pathname === recentWorksPath) {
      requests.push(request.url());
    }
  });

  return requests;
}

test.describe("トップ", () => {
  test("お気に入りが無ければ、7日ぶんを取りに行かない", async ({ page }) => {
    const requests = recentRequests(page);

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator('[data-home-view="today"]')).toBeVisible();
    expect(requests).toEqual([]);
  });

  test("お気に入りがあれば、その更新が出る", async ({ page }) => {
    const { title } = await favorOne(page);
    const view = page.locator('[data-home-view="favorites"]');

    await page.goto("/");
    await expect(
      view.getByRole("link", { exact: true, name: title }).first(),
    ).toBeVisible();
    await expect(page.locator('[data-home-view="today"]')).toBeHidden();
  });

  test("7日ぶんを取れなくても、登録は消えない", async ({ page }) => {
    const { key } = await favorOne(page);

    await page.route(`**${recentWorksPath}`, async (route) => route.abort());
    await page.goto("/");
    await expect(
      page.getByText("お気に入りの更新を読み込めませんでした。"),
    ).toBeVisible();

    const stored = await page.evaluate(
      (name) => localStorage.getItem(name),
      favoritesKey,
    );

    expect(stored).toContain(key);
  });

  test("前に取った7日ぶんに無い作品も、戻ったときに登録が消えない", async ({
    page,
  }) => {
    const { title: first } = await favorOne(page);
    const response = await page.request.get(recentWorksPath);
    const days = (await response.json()) as RecentDay[];
    const added = days
      .flatMap(({ works }) => works)
      .find(({ title }) => title !== first);

    if (added === undefined) {
      throw new Error("7日ぶんに作品が2つ以上あるはず");
    }

    // 最初は added がまだ無い。あとの取り直しは手で止めておき、仮の表示のあいだを見る
    const old = days.map((day) => ({
      ...day,
      works: day.works.filter(({ title }) => title !== added.title),
    }));

    let release: () => void = () => undefined;

    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    await page.route(`**${recentWorksPath}`, async (route) =>
      route.fulfill({ json: old }),
    );
    await page.goto("/");

    const view = page.locator('[data-home-view="favorites"]');

    await expect(
      view.getByRole("link", { exact: true, name: first }).first(),
    ).toBeVisible();

    await page.unroute(`**${recentWorksPath}`);
    await page.route(`**${recentWorksPath}`, async (route) => {
      await held;
      await route.fulfill({ json: days });
    });

    // 検索から入れた登録は、題名を控えていない
    await page.locator('header a[href="/search"]').click();
    await page.getByRole("searchbox").fill(added.title);
    await page
      .locator("main li")
      .filter({ hasText: added.title })
      .filter({ hasText: added.siteName })
      .getByRole("button")
      .first()
      .click();
    await page.getByRole("link", { name: "ComicTime" }).click();
    await expect(
      view.getByRole("link", { exact: true, name: first }).first(),
    ).toBeVisible();

    const stored = await page.evaluate(
      (name) => localStorage.getItem(name),
      favoritesKey,
    );

    expect(stored).toContain(workKey(added.siteUrl, added.title));
    release();
    await expect(
      view.getByRole("link", { exact: true, name: added.title }).first(),
    ).toBeVisible();
  });
});

test.describe("お気に入りのある端末", () => {
  for (const path of ["/", "/day/wed", "/favorites", "/settings"]) {
    test(`${path} を開いても、サーバーの HTML と食い違わない`, async ({
      page,
    }) => {
      await favorOne(page);

      const errors: string[] = [];

      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(path);
      // 登録を読み終えて、メニューの件数が出るまで待つ
      await expect(
        page.locator("a[href='/favorites']").filter({ hasText: "1" }).first(),
      ).toBeAttached();
      expect(errors).toEqual([]);
    });
  }

  /** 登録への書き込みを数えはじめる。返すのは、その時点の回数を読む関数 */
  async function countWrites(page: Page): Promise<() => Promise<number>> {
    await page.addInitScript((key) => {
      const counter = window as unknown as { writes: number };
      const original = Storage.prototype.setItem;

      counter.writes = 0;

      Storage.prototype.setItem = function setItem(name, value): void {
        if (name === key) {
          counter.writes += 1;
        }

        original.call(this, name, value);
      };
    }, favoritesKey);

    return async () =>
      page.evaluate(() => (window as unknown as { writes: number }).writes);
  }

  test("一覧を開いただけでは、登録を書き直さない", async ({ page }) => {
    await favorOne(page);

    const writes = await countWrites(page);

    await page.goto("/day/wed");
    await expect(
      page.locator("a[href='/favorites']").filter({ hasText: "1" }).first(),
    ).toBeAttached();

    expect(await writes()).toBe(0);
  });

  test("同じ作品が違う表記で並んでも、書き込みが止まる", async ({ page }) => {
    const { title } = await favorOne(page);
    const response = await page.request.get(recentWorksPath);
    const days = (await response.json()) as RecentDay[];
    const work = days
      .flatMap(({ works }) => works)
      .find((entry) => entry.title === title);

    if (work === undefined) {
      throw new Error("登録した作品が7日ぶんにあるはず");
    }

    // 見出しは全角と半角を揃えて作るので、この2枚は同じ作品とみなされる
    const spellings = [`${title}A`, `${title}Ａ`];
    const key = workKey(work.siteUrl, spellings[0]);

    expect(workKey(work.siteUrl, spellings[1])).toBe(key);
    await page.addInitScript(
      ([name, value]) => {
        localStorage.setItem(name, value);
      },
      [favoritesKey, JSON.stringify({ sites: [], works: [key] })] as const,
    );
    await page.route(`**${recentWorksPath}`, async (route) =>
      route.fulfill({
        json: spellings.map((spelling, index) => ({
          ...days[index],
          works: [{ ...work, title: spelling, url: `${work.url}#${index}` }],
        })),
      }),
    );

    const writes = await countWrites(page);

    await page.goto("/");
    await expect(
      page.locator('[data-home-view="favorites"] li a[aria-label]'),
    ).toHaveCount(2);
    await page.waitForTimeout(500);
    // 1枚につき1回まで
    expect(await writes()).toBeLessThanOrEqual(2);
  });
});

for (const width of [375, 1280]) {
  test(`幅${width}pxで、画面の外の題名は描かず、描いても高さが変わらない`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 812, width });
    await page.goto("/day/wed");

    const height = async (): Promise<number> =>
      page.evaluate(() => document.documentElement.scrollHeight);
    const last = page.locator("main li a[aria-label] + button").last();
    const drawn = async (): Promise<boolean> =>
      last.evaluate(
        (button) =>
          button.parentElement
            ?.querySelector("[style*='--title-width'] > span")
            ?.checkVisibility({ contentVisibilityAuto: true }) ?? false,
      );

    // 一覧は隠れたまま届き、あとから表に出る。出る前に測ると、窓の高さしか無い
    await expect(last).toBeVisible();
    await expect.poll(drawn).toBe(false);

    const before = await height();

    // 全部の題名を描かせる
    await page.addStyleTag({
      content: "[style*='--title-width']{content-visibility:visible!important}",
    });
    await expect.poll(drawn).toBe(true);

    // 長さは見積もりなので、題名の折り返しが1行ぶん外れる段が少しあってよい
    expect(Math.abs((await height()) - before)).toBeLessThan(before * 0.01);
  });
}
