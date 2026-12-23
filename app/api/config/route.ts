import { NextResponse } from "next/server";
import { getClaudeMode } from "@/lib/claude";
import { getMode } from "@/lib/flashpoint";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ mode: getMode(), claudeMode: getClaudeMode(), maxPerSession: Number(process.env.MAX_USDC_PER_SESSION ?? 5) });
}
