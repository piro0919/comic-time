import { NextResponse } from "next/server";
import { recentDays } from "@/lib/worksOfDay";

/** トップと同じ間隔で作り直す。問い合わせのたびには動かず、作り置きを返す */
export const dynamic = "force-static";

export const revalidate = 3600;

/**
 * 直近7日ぶんの作品。トップで、お気に入りのある人だけが取りに来る。
 * トップの HTML に載せると、使わない人にまで7日ぶんを送ることになる。
 */
export function GET(): NextResponse {
  return NextResponse.json(recentDays());
}
