import favoritesKey from "./favoritesKey.ts";

/** お気に入りの一覧が読む、直近7日ぶんの作品の受け口 */
export const recentWorksPath = "/api/recentWorks";

/**
 * トップでどちらを出すかの印を、最初の描画より前に付けるスクリプト。
 *
 * 登録は localStorage にしかなく、サーバーは読めない。React で描き分けると
 * 組み上がるまで判断が付かず、その間ずっと違う方が出る。実測で1.2秒あった。
 * ここで印だけ先に付けておけば、出し分けは CSS が済ませる。
 *
 * 登録のある人がトップを開いたときは、お気に入りの一覧が使う7日ぶんもここで
 * 取りに行かせる。組み上がってから頼むと、そのぶん出るのが遅れる。
 *
 * 落ちても構わない作りにしてある。印が付かなければ今日の一覧が出るだけ。
 */
const markFavorites = `try{var w=JSON.parse(localStorage.getItem(${JSON.stringify(favoritesKey)})||"{}").works,f=!!(w&&w.length);document.documentElement.dataset.fav=f?"1":"0";if(f&&location.pathname==="/"){var l=document.createElement("link");l.rel="preload";l.as="fetch";l.crossOrigin="anonymous";l.href=${JSON.stringify(recentWorksPath)};document.head.append(l)}}catch(e){}`;

export default markFavorites;
