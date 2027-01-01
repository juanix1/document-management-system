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
 const documentId=typeof req.body?.document_id==="string"?req.body.document_id:"",reviewers=Array.isArray(req.body?.reviewer_user_ids)?req.body.reviewer_user_ids:[];
 if(!/^[0-9a-f-]{36}$/i.test(documentId)||reviewers.length<1||reviewers.length>10||reviewers.some((x:any)=>typeof x!=="string"||x.length<1||x.length>128)||new Set(reviewers).size!==reviewers.length||reviewers.includes(userId))return res.status(400).json({error:"Choose a document and between one and ten distinct reviewers other than yourself."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select an organisation before submitting a document.":"Organisation membership required."});
  if(!["owner","admin","editor"].includes(m[0].role))return res.status(403).json({error:"Your role cannot submit documents for approval."});
  const rows=await sql`WITH target AS (SELECT d.id,d.status FROM public.documents d WHERE d.id=${documentId} AND d.organisation_id=${m[0].organisation_id} FOR UPDATE), selected AS (SELECT x.user_id,ROW_NUMBER() OVER(ORDER BY x.ordinality)::integer AS step_number FROM jsonb_array_elements_text(${JSON.stringify(reviewers)}::jsonb) WITH ORDINALITY AS x(user_id,ordinality) JOIN public.memberships mm ON mm.auth_user_id=x.user_id AND mm.organisation_id=${m[0].organisation_id} AND mm.role IN ('owner','admin','reviewer')), created AS (INSERT INTO public.approval_requests(document_id,requested_by,status) SELECT id,${userId},'pending' FROM target WHERE status IN ('draft','rejected') AND (SELECT COUNT(*) FROM selected)=${reviewers.length} RETURNING id,document_id), steps AS (INSERT INTO public.approval_steps(request_id,step_number,reviewer_user_id) SELECT c.id,s.step_number,s.user_id FROM created c CROSS JOIN selected s RETURNING id), changed AS (UPDATE public.documents d SET status='in_review' FROM created c WHERE d.id=c.document_id RETURNING d.id,d.title,d.status) SELECT c.id AS approval_request_id,d.id AS document_id,d.title,d.status,COUNT(s.id) AS reviewer_count FROM created c JOIN changed d ON d.id=c.document_id CROSS JOIN steps s GROUP BY c.id,d.id,d.title,d.status`;
  if(!rows.length)return res.status(409).json({error:"The document must be a draft or rejected, and every reviewer must be an owner, administrator or reviewer in this organisation."});
  return res.status(201).json({approval:rows[0]});
 }catch{return res.status(503).json({error:"The approval request could not be created. Please try again."});}
}