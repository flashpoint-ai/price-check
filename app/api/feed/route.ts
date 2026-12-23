import { NextResponse } from "next/server";
import { runStep } from "@/lib/study";
import { getMode } from "@/lib/flashpoint";
import { SAMPLE } from "@/data/sample";

// GET /api/feed: the latest price scorecard as chart-ready JSON, for a pricing
// page, a dashboard or another agent to use. Live mode costs about 0.50 USDC
// per call, so it needs FEED_TOKEN as a bearer token plus the study's ids.

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const live = getMode() === "live";
  if (live) {
    const token = process.env.FEED_TOKEN?.trim();
    if (!token) return NextResponse.json({ error: "Set FEED_TOKEN to enable the live feed." }, { status: 503 });
    if (req.headers.get("authorization") !== `Bearer ${token}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const surveyId = process.env.FEED_SURVEY_ID?.trim() || (live ? "" : "srv_demo_feed");
  const conversationId = process.env.FEED_CONVERSATION_ID?.trim() || (live ? "" : "conv_demo_feed");
  if (!surveyId || !conversationId) return NextResponse.json({ error: "Set FEED_SURVEY_ID and FEED_CONVERSATION_ID." }, { status: 503 });

  try {
    const r = await runStep("results", { ...SAMPLE, demo: !live, surveyId, conversationId });
    if (!r.scorecard) return NextResponse.json({ error: "The agent reply had no scorecard.", text: r.text }, { status: 502 });
    return NextResponse.json({ ...r.scorecard, mode: r.mode, cost_usdc: r.costUsdc });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
