import crypto from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { consentRecords, getDb, sessions, users, workspaceMembers, workspaces } from "@/db";
import { ensureInitialised } from "@/db/init";
import { buildNewSessionRow, extractCookieValue, setSessionCookies } from "@/lib/auth";
import { generateOpaqueToken, hashPassword } from "@/lib/crypto";
import {
  canonicalOrigin, exchangeGoogleCode, googleOAuthConfig,
  GOOGLE_CALLBACK_PATH, GOOGLE_STATE_COOKIE, GOOGLE_VERIFIER_COOKIE,
} from "@/lib/google-oauth";
import { getClientIpHash, slugifyWorkspaceName } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = canonicalOrigin(request.url);
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/login?google=${reason}`, origin));
  const config = googleOAuthConfig();
  if (!config) return fail("not-configured");
  const params = new URL(request.url).searchParams;
  if (params.get("error")) return fail("cancelled");
  const code = params.get("code");
  const state = params.get("state");
  const expectedState = extractCookieValue(request, GOOGLE_STATE_COOKIE);
  const verifier = extractCookieValue(request, GOOGLE_VERIFIER_COOKIE);
  if (!code || !state || !expectedState || !verifier ||
      state.length !== expectedState.length ||
      !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(expectedState))) {
    return fail("expired");
  }
  try {
    const profile = await exchangeGoogleCode({
      config, code, codeVerifier: verifier,
      redirectUri: `${origin}${GOOGLE_CALLBACK_PATH}`,
    });
    if (!profile.emailVerified) return fail("email-unverified");
    await ensureInitialised();
    const db = getDb();
    const [existing] = await db.select().from(users).where(eq(users.email, profile.email)).limit(1);
    let userId: string;
    let workspaceId: string;
    if (existing) {
      if (existing.disabledAt) return fail("disabled");
      userId = existing.id;
      if (!existing.emailVerifiedAt) {
        await db.update(users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, userId));
      }
      const [member] = await db.select({ workspaceId: workspaceMembers.workspaceId })
        .from(workspaceMembers).where(eq(workspaceMembers.userId, userId))
        .orderBy(asc(workspaceMembers.createdAt)).limit(1);
      if (member) {
        workspaceId = member.workspaceId;
      } else {
        workspaceId = `ws-${crypto.randomUUID()}`;
        await db.batch([
          db.insert(workspaces).values({
            id: workspaceId, name: profile.name,
            slug: `${slugifyWorkspaceName(profile.name)}-${crypto.randomBytes(3).toString("hex")}`,
          }),
          db.insert(workspaceMembers).values({
            id: `wm-${crypto.randomUUID()}`, workspaceId, userId, role: "owner",
          }),
        ]);
      }
    } else {
      userId = `usr-${crypto.randomUUID()}`;
      workspaceId = `ws-${crypto.randomUUID()}`;
      const ipHash = getClientIpHash(request);
      await db.batch([
        db.insert(users).values({
          id: userId, email: profile.email,
          // Random unusable password; Google users sign in with Google
          // or set a password through the reset flow.
          passwordHash: await hashPassword(generateOpaqueToken(32)),
          fullName: profile.name, preferredLocale: "en",
          isPlatformAdmin: false, emailVerifiedAt: new Date(),
        }),
        db.insert(workspaces).values({
          id: workspaceId, name: profile.name,
          slug: `${slugifyWorkspaceName(profile.name)}-${crypto.randomBytes(3).toString("hex")}`,
        }),
        db.insert(workspaceMembers).values({
          id: `wm-${crypto.randomUUID()}`, workspaceId, userId, role: "owner",
        }),
        db.insert(consentRecords).values([
          { id: `cns-${crypto.randomUUID()}`, userId, workspaceId, purpose: "account_terms", version: "v1.0-2026", granted: true, locale: "en", ipHash },
          { id: `cns-${crypto.randomUUID()}`, userId, workspaceId, purpose: "dpdp_privacy", version: "v1.0-2026", granted: true, locale: "en", ipHash },
        ]),
      ]);
    }
    const { rawToken, row } = buildNewSessionRow({ userId, activeWorkspaceId: workspaceId, request });
    await db.insert(sessions).values(row);
    const response = NextResponse.redirect(new URL("/dashboard", origin));
    setSessionCookies(response, rawToken, workspaceId);
    response.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
    response.cookies.set(GOOGLE_VERIFIER_COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
    return response;
  } catch {
    return fail("failed");
  }
}
