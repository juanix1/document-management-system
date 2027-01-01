# Document Management — Technical Architecture

## Architecture decision
Standalone React + TypeScript application with Neon-hosted PostgreSQL and private object storage. Use server-side API routes/functions for permission-sensitive operations. Deploy independently on Vercel. Neon stores metadata and permissions; document bytes live in a separate private object-storage service.

## Platform boundaries
- Database: one dedicated Neon project/database for Document Management; use pooled connections for serverless workloads.
- Backend: server-side functions authorise uploads/downloads and issue short-lived signed URLs.
- Authentication: provider and session strategy remain an explicit implementation decision; enforce document-level permissions server-side.
- File storage: private object storage (Cloudflare R2 is a candidate, subject to validation); never make sensitive buckets public.
- Hosting/source: dedicated Vercel project and this GitHub repository.

## Application modules
Organisation and access administration; folders and metadata; upload/download; search; versioning; approvals; expiry reminders; audit and retention.

## Core data domains
Organisations, memberships/roles, departments, folders, documents, document_versions, document_permissions, approval_requests, approval_steps, comments, retention_rules, and audit_events.

## Key rules
- Every download is authorised before a short-lived signed URL is issued.
- Object paths use opaque identifiers, not sensitive filenames or user-provided paths.
- Database queries enforce tenant and document permissions; object storage remains private.
- Version files are immutable; replacing a document creates a new version.
- Log sensitive reads/downloads and permission changes according to a defined audit policy.
- File type, size, malware scanning, retention, backup, and recovery rules must be defined before production.
- Database and storage credentials remain server-side.

## Integrations
Email reminders and optional OCR/virus scanning through server-side services.

## Quality gates
Test cross-tenant access, signed URL expiry, revoked access, version restore, upload validation, audit completeness, and backup restoration.
