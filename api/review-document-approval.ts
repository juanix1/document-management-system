import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const requestId=typeof req.body?.approval_request_id==="string"?req.body.approval_request_id:"",decision=req.body?.decision,comments=typeof req.body?.comments==="string"?req.body.comments.trim().slice(0,2000):null;
 if(!/^[0-9a-f-]{36}$/i.test(requestId)||!["approved","rejected"].includes(decision))return res.status(400).json({error:"Choose an approval request and approve or reject it."});
 try{
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select an organisation before reviewing documents.":"Organisation membership required."});
  if(!["owner","admin","reviewer"].includes(m[0].role))return res.status(403).json({error:"Your role cannot review document approvals."});
  const rows=await sql`WITH target AS (SELECT ar.id,ar.document_id FROM public.approval_requests ar JOIN public.documents d ON d.id=ar.document_id WHERE ar.id=${requestId} AND d.organisation_id=${m[0].organisation_id} AND ar.status='pending' FOR UPDATE OF ar), next_step AS (SELECT s.id,s.request_id FROM public.approval_steps s JOIN target t ON t.id=s.request_id WHERE s.reviewer_user_id=${userId} AND s.decision='pending' AND s.step_number=(SELECT MIN(s2.step_number) FROM public.approval_steps s2 WHERE s2.request_id=s.request_id AND s2.decision='pending') FOR UPDATE OF s), changed AS (UPDATE public.approval_steps s SET decision=${decision},comments=${comments},decided_at=now() FROM next_step n WHERE s.id=n.id RETURNING s.request_id,s.decision), summary AS (SELECT c.request_id,c.decision,COUNT(*) FILTER(WHERE s.decision='pending') AS pending_count FROM changed c JOIN public.approval_steps s ON s.request_id=c.request_id GROUP BY c.request_id,c.decision), closed AS (UPDATE public.approval_requests ar SET status=CASE WHEN x.decision='rejected' THEN 'rejected' ELSE 'approved' END,completed_at=now() FROM summary x WHERE ar.id=x.request_id AND (x.decision='rejected' OR x.pending_count=0) RETURNING ar.id,ar.document_id,ar.status,ar.completed_at), document_update AS (UPDATE public.documents d SET status=c.status FROM closed c WHERE d.id=c.document_id RETURNING d.id,d.title,d.status) SELECT c.id AS approval_request_id,c.status AS approval_status,c.completed_at,d.id AS document_id,d.title,d.status AS document_status FROM closed c JOIN document_update d ON d.id=c.document_id`;
  if(!rows.length){const found=await sql`SELECT ar.status FROM public.approval_requests ar JOIN public.documents d ON d.id=ar.document_id JOIN public.approval_steps s ON s.request_id=ar.id WHERE ar.id=${requestId} AND d.organisation_id=${m[0].organisation_id} AND s.reviewer_user_id=${userId}`;if(!found.length)return res.status(404).json({error:"Assigned approval step not found."});return res.status(409).json({error:"This is not your current pending approval step, or the request is already complete."});}
  return res.status(200).json({approval:rows[0]});
 }catch{return res.status(503).json({error:"The document review could not be saved. Please try again."});}
}