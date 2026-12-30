import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import favoritesKey from "../src/lib/favoritesKey.ts";
import markFavorites, { recentWorksPath } from "../src/lib/markFavorites.ts";

type Page = { fav: string | undefined; preloaded: string[] };

function open(pathname: string, stored: null | string): Page {
  const dataset: Record<string, string> = {};
  const links: { href: string }[] = [];

  runInNewContext(markFavorites, {
    document: {
      createElement: () => ({}),
      documentElement: { dataset },
      head: { append: (link: { href: string }) => links.push(link) },
    },
    localStorage: {
      getItem: (key: string) => (key === favoritesKey ? stored : null),
    },
    location: { pathname },
  });

  return { fav: dataset.fav, preloaded: links.map(({ href }) => href) };
}

const some = JSON.stringify({ sites: [], works: ["a"] });

test("登録があるトップでは、印を付けて7日ぶんを先に取りに行く", () => {
  assert.deepEqual(open("/", some), { fav: "1", preloaded: [recentWorksPath] });
});

test("トップ以外では、印だけ付けて取りに行かない", () => {
  assert.deepEqual(open("/day/wed", some), { fav: "1", preloaded: [] });
});

test("登録が無ければ取りに行かない", () => {
  const none = { fav: "0", preloaded: [] };

  assert.deepEqual(open("/", null), none);
  assert.deepEqual(open("/", JSON.stringify({ sites: [], works: [] })), none);
});

test("控えが壊れていても落ちない", () => {
  assert.deepEqual(open("/", "{"), { fav: undefined, preloaded: [] });
});
