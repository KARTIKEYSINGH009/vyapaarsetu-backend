import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { ensureInitialised } from "@/db/init";
import { agentApprovals, agentRuns, agentSupplierDrafts, getDb } from "@/db";
import { writeAuditEvent } from "@/lib/audit";
import { requireWorkspaceContext } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, getClientIpHash, getRequestId, safeReadJson } from "@/lib/request-security";
import { buildSupplierDraft } from "@/lib/supplier-drafts";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
const Body = z.object({
  approvalId: z.string().trim().min(1).max(100).optional(),
  purpose: z.enum(["rfq", "pool_join", "trap_decline", "po_summary"]).default("po_summary"),
  channel: z.enum(["whatsapp", "email"]).default("whatsapp"),
  language: z.enum(["hi", "en"]).default("hi"),
});
export async function POST(request: Request) {
  const requestId = getRequestId(request);
  try {
    await ensureInitialised(); assertSameOrigin(request);
    const ctx = await requireWorkspaceContext(request, { permission: "rfq:write" });
    await enforceRateLimit({ bucketKey: `agent:drafts:${ctx.activeWorkspace.id}`, limit: 60, windowSeconds: 3600 });
    const parsed = Body.safeParse(await safeReadJson(request, 4 * 1024));
    if (!parsed.success) throw new AppError(400, "VALIDATION_ERROR", "Invalid draft request.");
    const db = getDb();
    let supplierName = "PackPro"; let quantity = 1000; let targetUnitPaise = 1390; let pooledTotalQty = 5000; let runId: string | null = null;
    if (parsed.data.approvalId) {
      const [approval] = await db.select().from(agentApprovals).where(and(eq(agentApprovals.id, parsed.data.approvalId), eq(agentApprovals.workspaceId, ctx.activeWorkspace.id))).limit(1);
      if (!approval) throw new AppError(404, "NOT_FOUND", "Approval not found in this workspace.");
      if (parsed.data.purpose === "po_summary" && approval.status !== "approved") throw new AppError(409, "CONFLICT", "PO draft needs owner approval first.");
      const [run] = await db.select().from(agentRuns).where(and(eq(agentRuns.id, approval.runId), eq(agentRuns.workspaceId, ctx.activeWorkspace.id))).limit(1);
      if (!run) throw new AppError(404, "NOT_FOUND", "Agent run not found.");
      runId = run.id; quantity = run.quantity; pooledTotalQty = run.poolUnits;
      if (parsed.data.purpose === "trap_decline") { supplierName = "Shree Packaging"; targetUnitPaise = 1540; }
      else { supplierName = run.bestSupplier; targetUnitPaise = run.bestLandedPaise; }
    }
    const draft = buildSupplierDraft({ supplierName, isSimulated: true, channel: parsed.data.channel, purpose: parsed.data.purpose, language: parsed.data.language, itemName: "food-grade jars", quantity, targetUnitPaise, pooledTotalQty });
    const id = `adraft-${crypto.randomUUID()}`;
    await db.insert(agentSupplierDrafts).values({ id, workspaceId: ctx.activeWorkspace.id, approvalId: parsed.data.approvalId ?? null, runId, supplierName: draft.supplierName, channel: draft.channel, purpose: draft.purpose, language: draft.language, subject: draft.subject, bodyText: draft.bodyText, status: draft.status, autoSent: false, simulated: true });
    await writeAuditEvent({ workspaceId: ctx.activeWorkspace.id, actorUserId: ctx.user.id, actorType: "agent", actorLabel: "Negotiator", action: "agent.supplier_draft_created", severity: "info", entityType: "agent_supplier_draft", entityId: id, requestId, ipHash: getClientIpHash(request), payload: { purpose: draft.purpose, supplierName, autoSent: false, simulated: true } });
    return NextResponse.json({ draft: { id, ...draft }, simulated: true, requestId }, { status: 201, headers: { "x-request-id": requestId, "Cache-Control": "no-store" } });
  } catch (err) { return errorResponse(err, requestId); }
}
export async function GET(request: Request) {
  const requestId = getRequestId(request);
  try {
    await ensureInitialised();
    const ctx = await requireWorkspaceContext(request, { permission: "rfq:read" });
    const drafts = await getDb().select().from(agentSupplierDrafts).where(eq(agentSupplierDrafts.workspaceId, ctx.activeWorkspace.id)).orderBy(desc(agentSupplierDrafts.createdAt)).limit(20);
    return NextResponse.json({ drafts, simulated: true, requestId }, { headers: { "x-request-id": requestId, "Cache-Control": "no-store" } });
  } catch (err) { return errorResponse(err, requestId); }
}
