# First operational implementation

Ledgeroom — live dashboard reads document inventory, review status and expiry dates; authorized users can create folders. File upload and version storage are not yet wired. Create endpoint: `POST /api/create-record` (folders). Roles: owner, admin, editor.

## Shared security controls

- Browser requests carry the signed-in user's Neon Auth bearer token.
- Server routes verify the token signature and issuer against the project's Neon Auth JWKS.
- The server resolves the user's membership in the product's own Neon development database.
- Queries and inserts are scoped to that membership's organisation or workspace.
- Create routes enforce product-specific membership roles and validate submitted fields.
- Database credentials remain server-side; no database secret is sent to the browser.

## Verification status

SQL query shapes and insert column sets were checked against the existing development-branch PostgreSQL schemas with non-executing EXPLAIN statements. The newest frontend and API changes still require a successful Vercel preview build and authenticated browser testing before they can be called deployed or end-to-end verified.

## Next-stage operational endpoint

`POST /api/create-document` creates a draft document record with optional folder and expiry date. Binary upload, private object storage, versions and approval workflow remain to be wired.

The new endpoint is committed on the development branch. It has not yet been deployed or browser-tested; the current verification is limited to schema inspection and non-executing SQL planning checks.

## Interface connection

The dashboard now includes a document-register form with folder and expiry metadata. It creates a draft record only; no binary file is uploaded yet.

The form and API are committed to the development branch. The current deployment quota still prevents a fresh preview build, so this interface change has not yet been browser-tested.

## Additional safeguards

Document dashboard counts and recent records now respect owner/admin visibility, document ownership and explicit user/role permissions.


## Approval workflow

`POST /api/submit-document-approval` creates an ordered reviewer sequence for a draft/rejected document. `POST /api/review-document-approval` records each assigned reviewer decision and completes or rejects the request when the sequence finishes. These endpoints are not yet connected to a review UI or browser-tested.


## Approval interface
- Editors, administrators and owners can submit draft/rejected documents to an ordered reviewer sequence from the workspace.
- Reviewers see only their current pending step and can approve or reject through the protected review endpoint.
- Multi-workspace accounts now require an explicit active-workspace selection; the UI persists the selected ID and protected APIs enforce membership and tenant scope on each request.
- This workflow manages approval metadata only. File upload, binary version storage and private object storage remain outstanding.


## Build verification (1 January 2027)
- The current development-branch frontend completed its production build in an isolated Node 22 build sandbox.
- This confirms frontend compilation and bundling only; authenticated browser workflows, API runtime behaviour and provider integrations still require separate verification.
- The latest source is committed on `development`. A fresh Vercel preview deployment remains subject to the team's daily deployment quota; no new deployment is claimed here.


## Private file storage and versioning
- Enabled a private `workspace-documents` Neon Object Storage bucket on the development branch only. Production storage remains untouched.
- Added branch-scoped storage credentials and configured the Vercel development/preview environment with the storage endpoint, region, bucket and sensitive S3 credentials.
- `POST /api/create-upload-url` issues a short-lived, content-type-bound upload URL after tenant and document edit-permission checks. Allowed types are PDF, Word, Excel, PNG, JPEG and plain text; the maximum file size is 25 MB.
- `POST /api/complete-upload` verifies the stored object with S3 HeadObject and records an immutable version in `document_versions`, serializing version-number allocation with a document row lock.
- `GET /api/download-document` returns a five-minute private download URL only after tenant and document permission checks. The workspace lists latest versions and provides download controls.
- The development frontend and API TypeScript build passed in a Node 22 sandbox. Browser-to-storage CORS and a real upload/download round trip have not yet been verified; do not treat file storage as fully end-to-end tested until that check passes.


## Latest development build verification (1 January 2027)
- The current private-storage, upload, versioning and download changes passed `npm install --no-audit --no-fund` and `npm run build` in a Node 22 sandbox. The build includes TypeScript checking for serverless API source and Vite bundling. Browser CORS and a live upload/download round trip remain unverified.


## Neon Object Storage verification (1 January 2027)
- A development-branch smoke test used a short-lived presigned PUT URL to upload a text file to the private `workspace-documents` bucket, then a presigned GET URL to read back the exact content. The temporary verification object was deleted after the test.
- A browser-style OPTIONS preflight for `PUT` returned HTTP 200 with `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Methods: PUT`; the bucket therefore has CORS enabled.
- The current wildcard origin is broader than the production recommendation. Restrict CORS to the actual application origins before production exposure. The server-side upload/download smoke test does not replace a real browser upload test.
- Vercel preview deployments remain paused by the team deployment quota; no deployment was attempted for this verification.


## Final workspace and infrastructure verification — 2 January 2027

- Multi-workspace accounts now require an explicit active-workspace choice when more than one membership exists. The choice is persisted in browser storage, changing it updates the active selection, and protected interface requests send the selected workspace ID.
- Every protected API route is covered by the workspace-security test: bearer-token verification, selected-workspace header, membership validation, tenant-scoped lookup, and fail-closed handling unless exactly one membership matches.
- The development security/build workflow passed after the explicit selector change: security tests, production build, and runtime smoke test.
- The production Neon branch has its product migration applied and the public application tables verified. Production Neon Auth is provisioned, localhost origins are disabled, and the production Vercel origin is trusted.
- Production-only database and Neon Auth environment variables are saved in the matching Vercel project. This does not mean a new production deployment has occurred.
- Fresh Vercel deployments are currently blocked by the team's daily deployment API quota. The tested code remains on the `development` branch; production `main` has not been replaced.

- Document storage follow-up: a private `workspace-documents` bucket and branch-scoped credentials are configured for both development and production, with the credentials stored as Vercel secrets. Browser CORS and a live upload/download round trip still need verification.
