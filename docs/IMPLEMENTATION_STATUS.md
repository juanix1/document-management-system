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
- The overview exposes tenant-scoped reviewer options and assigned pending approvals; multiple organisation memberships fail closed pending an explicit selector.
- This workflow manages approval metadata only. File upload, binary version storage and private object storage remain outstanding.


## Build verification (1 January 2027)
- The current development-branch frontend completed its production build in an isolated Node 22 build sandbox.
- This confirms frontend compilation and bundling only; authenticated browser workflows, API runtime behaviour and provider integrations still require separate verification.
- The latest source is committed on `development`. A fresh Vercel preview deployment remains subject to the team's daily deployment quota; no new deployment is claimed here.
