import { neon } from "@neondatabase/serverless";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL,bucket=process.env.DOCUMENTS_BUCKET;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const s3=new S3Client({region:process.env.AWS_REGION,endpoint:process.env.AWS_ENDPOINT_URL_S3,forcePathStyle:true,credentials:{accessKeyId:process.env.AWS_ACCESS_KEY_ID||"",secretAccessKey:process.env.AWS_SECRET_ACCESS_KEY||""}});
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl||!bucket)return res.status(503).json({error:"Private document storage is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const versionId=typeof req.query?.version_id==="string"?req.query.version_id:"";
 if(!/^[0-9a-f-]{36}$/i.test(versionId))return res.status(400).json({error:"Choose a valid document version."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select an organisation before downloading.":"Workspace membership required."});
  const rows=await sql`SELECT v.object_key,v.original_filename,v.mime_type FROM public.document_versions v JOIN public.documents d ON d.id=v.document_id WHERE v.id=${versionId} AND d.organisation_id=${m[0].organisation_id} AND (d.owner_user_id=${userId} OR ${["owner","admin"].includes(m[0].role)} OR EXISTS(SELECT 1 FROM public.document_permissions p WHERE p.document_id=d.id AND p.subject_type='user' AND p.subject_id=${userId} AND p.permission IN ('view','download','edit','manage')) OR EXISTS(SELECT 1 FROM public.document_permissions p WHERE p.document_id=d.id AND p.subject_type='role' AND p.subject_id=${m[0].role} AND p.permission IN ('view','download','edit','manage')))`;
  if(!rows.length)return res.status(404).json({error:"Document version not found or access denied."});
  const url=await getSignedUrl(s3,new GetObjectCommand({Bucket:bucket,Key:rows[0].object_key,ResponseContentDisposition:"attachment; filename*=UTF-8''"+encodeURIComponent(rows[0].original_filename)}),{expiresIn:300});
  return res.status(200).json({download_url:url,filename:rows[0].original_filename,expires_in_seconds:300});
 }catch{return res.status(503).json({error:"Download link could not be created."});}
}