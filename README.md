# Ledgeroom — Document Management System

A secure, multi-tenant document workspace for registering document metadata, storing files privately, tracking versions and running sequential approval workflows.

## Current capabilities
- Neon Auth sign-in and server-side JWT verification.
- Tenant-scoped document metadata and approval records.
- Document creation and submission into an approval workflow.
- Sequential reviewer approval: each stage is reviewed in order.
- Private Neon Object Storage bucket for document files.
- Presigned upload and download URLs so file bytes do not pass through the application server.
- Upload completion verifies the stored object before saving document metadata.
- File type/size checks and permission/tenant checks in the API.
- Document download endpoint and UI upload/download controls.

## Document workflow
1. An authorised user creates a document record and requests an upload URL.
2. The browser uploads directly to private object storage using the short-lived presigned URL.
3. The completion endpoint verifies the object and records its metadata.
4. The document can enter the configured sequential approval process.
5. Authorised reviewers approve or reject their assigned stage.
6. An authorised user can request a short-lived download URL.

## Roles and security
Protected routes verify Neon Auth JWTs against JWKS and scope documents to the user's organisation. Upload/download and approval actions enforce permissions server-side. Multiple organisation memberships fail closed pending an explicit selector. Storage credentials must remain server-side.

## Technology
React, TypeScript, Vite, serverless TypeScript API routes, Neon Postgres, Neon Auth and Neon S3-compatible Object Storage.

## Local development
Requirements: Node.js 22+ and npm.

```bash
git clone https://github.com/juanix1/document-management-system.git
cd document-management-system
npm install
npm run dev
npm run build
```

## Environment variables
- `VITE_NEON_AUTH_URL` — browser-facing Neon Auth endpoint.
- `DATABASE_URL` — server-only Neon Postgres connection string.
- `NEON_AUTH_JWKS_URL` — token verification JWKS URL.
- `NEON_AUTH_ISSUER` — expected JWT issuer.
- `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` — server-side object-storage credentials.
- `AWS_ENDPOINT_URL_S3` — Neon S3-compatible endpoint.
- `AWS_REGION` — object-storage region.
- `DOCUMENTS_BUCKET` — private bucket name.

Set storage credentials only in a secure environment/secret store. Never commit them or expose them to the browser. Configure bucket CORS for the actual application origins before production.

## API overview
- `POST /api/create-document` — create document metadata.
- `POST /api/create-upload-url` — create a short-lived upload URL.
- `POST /api/complete-upload` — verify uploaded object and complete metadata.
- `GET /api/download-document` — authorise and issue a download URL.
- `POST /api/submit-document-approval` — submit into approval workflow.
- `POST /api/review-document-approval` — approve/reject the current review stage.

Protected routes require a valid bearer token and check tenant and permissions.

## Verification and limitations
The development branch passed TypeScript/API and Vite build checks. A development storage smoke test successfully uploaded and downloaded a test object, then deleted it. Browser upload testing is still outstanding. The bucket's current CORS response includes a wildcard origin; restrict it to approved application origins before production. These checks do not constitute a full security audit or production readiness.

## Planned work
File scanning/malware checks; storage quotas and retention policies; richer audit history; version comparison/restore; configurable approval templates and delegation; explicit organisation selector; browser upload/download tests and automated tenant-isolation tests.

## Project status
Active development on `development`; deployment is pending.

## Workspace selection and automated checks

After sign-in, the application loads the user's workspace memberships and displays a workspace selector with each workspace name and role. Protected interface requests send the active workspace in the `x-workspace-id` header. Protected API handlers verify the bearer token, require exactly one membership matching the selected workspace, and use the verified membership scope for tenant-owned data operations. Missing or non-member workspace selections fail closed.

GitHub Actions runs on pushes to `development` and pull requests targeting `development`. It runs the workspace security regression checks, the TypeScript/Vite production build, and a local built-application HTTP smoke test. These automated checks do not replace authenticated end-to-end tests against a live Neon database.
