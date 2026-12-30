import assert from "node:assert/strict";
import { test } from "node:test";
import titleWidth from "../src/lib/titleWidth.ts";

test("全角は1、半角は0.6として足す", () => {
  assert.equal(titleWidth("千仙戦記"), 4);
  assert.equal(titleWidth("ABC"), 1.8);
  assert.equal(titleWidth("ｱｲ龍"), 2.2);
});

test("2つの符号で書く漢字も1字として数える", () => {
  assert.equal(titleWidth("𠮷野"), 2);
});
