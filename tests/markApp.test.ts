import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import markApp, { androidPackage, appQuery } from "../src/lib/markApp.ts";

type Page = { dataset: Record<string, string>; session: Map<string, string> };

function open(
  search: string,
  referrer: string,
  session = new Map<string, string>(),
): Page {
  const dataset: Record<string, string> = {};

  runInNewContext(markApp, {
    document: { documentElement: { dataset }, referrer },
    location: { search },
    sessionStorage: {
      getItem: (key: string) => session.get(key) ?? null,
      setItem: (key: string, value: string) => session.set(key, value),
    },
    URLSearchParams,
  });

  return { dataset, session };
}

test("アプリの最初の住所の印で、アプリとして扱う", () => {
  assert.equal(open(`?${appQuery}`, "").dataset.app, "android");
});

test("TWA の参照元でも、アプリとして扱う", () => {
  assert.equal(
    open("", `android-app://${androidPackage}/`).dataset.app,
    "android",
  );
});

test("一度印が付いた画面は、住所から印が消えてもアプリのまま", () => {
  const first = open(`?${appQuery}`, "");

  assert.equal(open("", "", first.session).dataset.app, "android");
});

test("ほかの引数の値に印の文字が混じっても、アプリとして扱わない", () => {
  assert.equal(open(`?q=${appQuery}`, "").dataset.app, undefined);
  assert.equal(open(`?x${appQuery}`, "").dataset.app, undefined);
});

test("ブラウザで開いたときは印を付けない", () => {
  const page = open("?q=1", "https://www.google.com/");

  assert.equal(page.dataset.app, undefined);
  assert.equal(page.session.size, 0);
});

test("TWA の設定と同じパッケージ名と最初の住所を使う", () => {
  const manifest = JSON.parse(
    readFileSync(
      new URL("../android/twa-manifest.json", import.meta.url),
      "utf8",
    ),
  ) as { packageId: string; startUrl: string };

  assert.equal(manifest.packageId, androidPackage);
  assert.equal(manifest.startUrl, `/?${appQuery}`);
});
