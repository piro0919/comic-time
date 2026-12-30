/** 半角の字の幅。全角を1としたときの、書体（Noto Sans JP の太字）でのおおよその値 */
const halfWidth = 0.6;

/** 題名を1行に並べたときの幅を、字の大きさの何倍かで見積もる */
export default function titleWidth(title: string): number {
  const width = [...title].reduce(
    // 半角は ASCII と半角カナ
    (sum, char) => sum + (/[ -~\uFF61-\uFF9F]/.test(char) ? halfWidth : 1),
    0,
  );

  return Math.round(width * 10) / 10;
}
