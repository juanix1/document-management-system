import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL, issuer=process.env.NEON_AUTH_ISSUER, databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const clean=(v:unknown,min=1,max=200)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max?v.trim():null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization, token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;
 try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw new Error();userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const body=req.body&&typeof req.body==="object"?req.body:{};
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl);
  const memberships=await sql`SELECT organisation_id AS scope_id, role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(memberships.length!==1)return res.status(memberships.length?409:403).json({error:memberships.length?"Select a workspace before continuing.":"Workspace membership required."});
  if(!["owner","admin","editor"].includes(memberships[0].role))return res.status(403).json({error:"Your workspace role cannot perform this operation."});
  const scopeId=memberships[0].scope_id;
  
  const title=clean(body.title,2,200),type=clean(body.document_type,2,80),folderId=body.folder_id?clean(body.folder_id,36,36):null,expires=body.expires_on?clean(body.expires_on,10,10):null;
  if(!title||!type||(expires&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(expires)))return res.status(400).json({error:"Enter a title, document type and valid optional expiry date."});
  if(folderId){const folder=await sql`SELECT id FROM public.folders WHERE id=${folderId} AND organisation_id=${scopeId}`;if(!folder.length)return res.status(400).json({error:"Choose a folder in this workspace."});}
  const rows=await sql`INSERT INTO public.documents(organisation_id,folder_id,title,document_type,status,owner_user_id,expires_on) VALUES(${scopeId},${folderId},${title},${type},'draft',${userId},${expires}) RETURNING id,title,document_type,status,expires_on`;
  return res.status(201).json({document:rows[0]});
 }catch(error){
  if(error&&typeof error==="object"&&"code" in error&&(error as any).code==="23505")return res.status(409).json({error:"A duplicate or conflicting record already exists."});
  return res.status(503).json({error:"The operation could not be completed. Please check the details and try again."});
 }
}
