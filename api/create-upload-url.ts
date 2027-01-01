import { neon } from "@neondatabase/serverless";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const bucket=process.env.DOCUMENTS_BUCKET;
const s3=new S3Client({region:process.env.AWS_REGION,endpoint:process.env.AWS_ENDPOINT_URL_S3,forcePathStyle:true,credentials:{accessKeyId:process.env.AWS_ACCESS_KEY_ID||"",secretAccessKey:process.env.AWS_SECRET_ACCESS_KEY||""}});
const allowed=new Set(["application/pdf","image/jpeg","image/png","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl||!bucket||!process.env.AWS_ACCESS_KEY_ID||!process.env.AWS_SECRET_ACCESS_KEY||!process.env.AWS_ENDPOINT_URL_S3)return res.status(503).json({error:"Private document storage is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const docId=typeof req.body?.document_id==="string"?req.body.document_id:"",filename=typeof req.body?.filename==="string"?req.body.filename.trim():"",mime=typeof req.body?.mime_type==="string"?req.body.mime_type:"",size=Number(req.body?.byte_size);
 if(!/^[0-9a-f-]{36}$/i.test(docId)||!filename||filename.length>240||/[\\/\u0000-\u001f]/.test(filename)||!allowed.has(mime)||!Number.isSafeInteger(size)||size<1||size>25*1024*1024)return res.status(400).json({error:"Choose a valid file (PDF, Word, Excel, PNG or JPEG) up to 25 MB."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select an organisation before uploading.":"Workspace membership required."});
  const d=await sql`SELECT id FROM public.documents WHERE id=${docId} AND organisation_id=${m[0].organisation_id} AND (owner_user_id=${userId} OR ${["owner","admin"].includes(m[0].role)} OR EXISTS(SELECT 1 FROM public.document_permissions p WHERE p.document_id=documents.id AND p.subject_type='user' AND p.subject_id=${userId} AND p.permission IN ('edit','manage')) OR EXISTS(SELECT 1 FROM public.document_permissions p WHERE p.document_id=documents.id AND p.subject_type='role' AND p.subject_id=${m[0].role} AND p.permission IN ('edit','manage')))`;
  if(!d.length)return res.status(403).json({error:"You do not have permission to upload a version of this document."});
  const safe=filename.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120),key="org/"+m[0].organisation_id+"/documents/"+docId+"/"+crypto.randomUUID()+"-"+safe;
  const command=new PutObjectCommand({Bucket:bucket,Key:key,ContentType:mime,Metadata:{"document-id":docId,"organisation-id":m[0].organisation_id}});
  const url=await getSignedUrl(s3,command,{expiresIn:600});
  return res.status(200).json({object_key:key,upload_url:url,headers:{"Content-Type":mime},expires_in_seconds:600,max_bytes:25*1024*1024});
 }catch{return res.status(503).json({error:"Upload could not be prepared. Please try again."});}
}