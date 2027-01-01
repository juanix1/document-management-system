import { neon } from "@neondatabase/serverless";
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL,bucket=process.env.DOCUMENTS_BUCKET;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const s3=new S3Client({region:process.env.AWS_REGION,endpoint:process.env.AWS_ENDPOINT_URL_S3,forcePathStyle:true,credentials:{accessKeyId:process.env.AWS_ACCESS_KEY_ID||"",secretAccessKey:process.env.AWS_SECRET_ACCESS_KEY||""}});
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl||!bucket)return res.status(503).json({error:"Private document storage is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const docId=typeof req.body?.document_id==="string"?req.body.document_id:"",key=typeof req.body?.object_key==="string"?req.body.object_key:"",filename=typeof req.body?.filename==="string"?req.body.filename.trim():"",mime=typeof req.body?.mime_type==="string"?req.body.mime_type:"";
 if(!/^[0-9a-f-]{36}$/i.test(docId)||!filename||filename.length>240||!key||!mime)return res.status(400).json({error:"Upload details are incomplete."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select an organisation before completing upload.":"Workspace membership required."});
  const prefix="org/"+m[0].organisation_id+"/documents/"+docId+"/";
  if(!key.startsWith(prefix)||key.length>1024)return res.status(400).json({error:"The uploaded object key is invalid."});
  const d=await sql`SELECT id FROM public.documents WHERE id=${docId} AND organisation_id=${m[0].organisation_id} AND (owner_user_id=${userId} OR ${["owner","admin"].includes(m[0].role)} OR EXISTS(SELECT 1 FROM public.document_permissions p WHERE p.document_id=documents.id AND p.subject_type='user' AND p.subject_id=${userId} AND p.permission IN ('edit','manage')) OR EXISTS(SELECT 1 FROM public.document_permissions p WHERE p.document_id=documents.id AND p.subject_type='role' AND p.subject_id=${m[0].role} AND p.permission IN ('edit','manage')))`;
  if(!d.length)return res.status(403).json({error:"You do not have permission to upload this document."});
  const head=await s3.send(new HeadObjectCommand({Bucket:bucket,Key:key}));
  const size=Number(head.ContentLength||0),contentType=head.ContentType||"";
  if(size<1||size>25*1024*1024||contentType!==mime)return res.status(400).json({error:"The uploaded file does not match the permitted size or content type."});
  const rows=await sql`WITH locked AS MATERIALIZED (SELECT id FROM public.documents WHERE id=${docId} AND organisation_id=${m[0].organisation_id} FOR UPDATE), next_version AS (SELECT COALESCE(MAX(v.version_number),0)+1 AS n FROM public.document_versions v JOIN locked d ON d.id=v.document_id), inserted AS (INSERT INTO public.document_versions(document_id,version_number,object_key,original_filename,mime_type,byte_size,uploaded_by) SELECT d.id,n.n,${key},${filename},${mime},${size},${userId} FROM locked d CROSS JOIN next_version n RETURNING id,document_id,version_number,original_filename,mime_type,byte_size,created_at) SELECT * FROM inserted`;
  if(!rows.length)return res.status(404).json({error:"Document not found."});
  return res.status(201).json({version:rows[0]});
 }catch{return res.status(503).json({error:"Upload could not be registered. Please contact an administrator if the file was uploaded."});}
}