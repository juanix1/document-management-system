import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const issuer = process.env.NEON_AUTH_ISSUER;
const databaseUrl = process.env.DATABASE_URL;
const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

export default async function handler(request: any, response: any) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }
  const authorization = request.headers.authorization;
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return response.status(401).json({ error: "Authentication required." });
  if (!jwks || !issuer || !databaseUrl) return response.status(503).json({ error: "Overview is not configured." });
  let userId: string;
  try {
    const verified = await jwtVerify(token, jwks, { issuer });
    if (typeof verified.payload.sub !== "string" || !verified.payload.sub) return response.status(401).json({ error: "Invalid session identity." });
    userId = verified.payload.sub;
  } catch {
    return response.status(401).json({ error: "Session is invalid or expired." });
  }
  const selectedWorkspaceId = typeof request.headers["x-workspace-id"] === "string" ? request.headers["x-workspace-id"] : "";
  if (!selectedWorkspaceId) return response.status(400).json({ error: "Select an active workspace." });
  try {
    const sql = neon(databaseUrl);
    const memberships = await sql`SELECT organisation_id AS scope_id, role FROM public.memberships WHERE auth_user_id = ${userId} AND organisation_id = ${selectedWorkspaceId} LIMIT 2`;
    if (memberships.length !== 1) return response.status(403).json({ error: "The selected workspace is not available to this account." });
    const scopeId = memberships[0].scope_id;
    const canViewAll = ["owner", "admin"].includes(memberships[0].role);
    const [counts, recent] = await Promise.all([
      sql`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'in_review')::int AS review, COUNT(*) FILTER (WHERE expires_on BETWEEN CURRENT_DATE AND CURRENT_DATE + 30)::int AS expiring FROM public.documents d WHERE d.organisation_id = ${scopeId} AND (${canViewAll} = true OR d.owner_user_id = ${userId} OR EXISTS (SELECT 1 FROM public.document_permissions dp WHERE dp.document_id = d.id AND dp.permission IN ('view','download','edit','manage') AND ((dp.subject_type = 'user' AND dp.subject_id = ${userId}) OR (dp.subject_type = 'role' AND dp.subject_id = ${memberships[0].role}))))`,
      sql`SELECT id, title, document_type, status, created_at FROM public.documents d WHERE d.organisation_id = ${scopeId} AND (${canViewAll} = true OR d.owner_user_id = ${userId} OR EXISTS (SELECT 1 FROM public.document_permissions dp WHERE dp.document_id = d.id AND dp.permission IN ('view','download','edit','manage') AND ((dp.subject_type = 'user' AND dp.subject_id = ${userId}) OR (dp.subject_type = 'role' AND dp.subject_id = ${memberships[0].role})))) ORDER BY d.created_at DESC LIMIT 6`
    ]);
        const folderOptions = await sql`SELECT id, name FROM public.folders WHERE organisation_id = ${scopeId} ORDER BY name LIMIT 200`;
    const reviewerOptions = ["owner","admin","reviewer"].includes(memberships[0].role) ? await sql`SELECT auth_user_id, role FROM public.memberships WHERE organisation_id = ${scopeId} AND role IN ('owner','admin','reviewer') AND auth_user_id <> ${userId} ORDER BY role, auth_user_id LIMIT 100` : [];
    const documentFiles = await sql`SELECT d.id AS document_id,d.title,v.id AS version_id,v.version_number,v.original_filename,v.byte_size,v.created_at::text FROM public.documents d JOIN LATERAL (SELECT id,version_number,original_filename,byte_size,created_at FROM public.document_versions WHERE document_id=d.id ORDER BY version_number DESC LIMIT 1) v ON true WHERE d.organisation_id=${scopeId} AND (${canViewAll}=true OR d.owner_user_id=${userId} OR EXISTS(SELECT 1 FROM public.document_permissions dp WHERE dp.document_id=d.id AND dp.permission IN ('view','download','edit','manage') AND ((dp.subject_type='user' AND dp.subject_id=${userId}) OR (dp.subject_type='role' AND dp.subject_id=${memberships[0].role})))) ORDER BY v.created_at DESC LIMIT 100`;
    const pendingApprovals = await sql`SELECT ar.id AS approval_request_id, d.title, s.step_number, ar.created_at::text FROM public.approval_requests ar JOIN public.documents d ON d.id=ar.document_id JOIN public.approval_steps s ON s.request_id=ar.id WHERE d.organisation_id=${scopeId} AND ar.status='pending' AND s.reviewer_user_id=${userId} AND s.decision='pending' AND s.step_number=(SELECT MIN(s2.step_number) FROM public.approval_steps s2 WHERE s2.request_id=ar.id AND s2.decision='pending') ORDER BY ar.created_at LIMIT 100`;
    return response.status(200).json({ metrics: [["Controlled records", String(counts[0].total), "Documents in this workspace"], ["Awaiting review", String(counts[0].review), "Currently in review"], ["Expiring in 30 days", String(counts[0].expiring), "Based on retention dates"]], records: recent.map((r:any)=>[r.document_type, r.title, new Date(r.created_at).toLocaleDateString("en-KE"), r.status, r.id]) , folders: folderOptions, reviewers: reviewerOptions, pendingApprovals, documentFiles});
  } catch {
    return response.status(503).json({ error: "Workspace overview could not be loaded." });
  }
}
