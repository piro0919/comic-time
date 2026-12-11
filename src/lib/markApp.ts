/** Android アプリ（TWA）のパッケージ名。`android/twa-manifest.json` の packageId と同じ */
export const androidPackage = "io.kkweb.comictime";

/** アプリが開く最初の住所に付ける印。`android/twa-manifest.json` の startUrl と同じ */
const appKey = "app";
const appValue = "android";

export const appQuery = `${appKey}=${appValue}`;

/**
 * Android アプリの中で開いているときに、`<html data-app="android">` の印を付けるスクリプト。
 *
 * アプリでは出版社の表紙の絵を出さない。Google Play の知的財産ポリシーが、許可のない
 * 本の表紙やコミックの絵を違反の例に挙げているため（経緯は CLAUDE.md）。
 * 絵を消すのは CSS が `[data-app="android"] [data-artwork]` で行う。
 *
 * 見分ける手がかりは2つ。アプリの最初の住所に付けた印と、TWA が渡す
 * `android-app://<パッケージ名>` の参照元。覚えるのは sessionStorage にする。
 * TWA は Chrome と保存先を分け合うので、localStorage に置くと Chrome で開いた
 * サイトまで絵が消える。sessionStorage はアプリの画面の中だけに残る。
 */
const markApp = `try{var s=sessionStorage;if(new URLSearchParams(location.search).get(${JSON.stringify(appKey)})===${JSON.stringify(appValue)}||document.referrer.indexOf(${JSON.stringify(`android-app://${androidPackage}`)})===0)s.setItem("app","android");if(s.getItem("app")==="android")document.documentElement.dataset.app="android"}catch(e){}`;

export default markApp;
