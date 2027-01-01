# Document Management — Technical Architecture

## Architecture decision
Standalone React + TypeScript application, Supabase Auth/PostgreSQL, and private object storage. Use server-side functions for permission-sensitive operations and a dedicated Supabase/Vercel project.

## Application modules
Organisation and access administration; folders and metadata; upload/download; search; versioning; approvals; expiry reminders; audit and retention.

## Core data domains
Organisations, memberships/roles, departments, folders, documents, document_versions, document_permissions, approval_requests, approval_steps, comments, retention_rules, and audit_events.

## Key rules
- Storage buckets remain private; every download is authorised before a short-lived signed URL is issued.
- Object paths include opaque identifiers, not sensitive filenames or user-provided paths.
- Database RLS and Storage policies enforce tenant and document permissions.
- Version files are immutable; replacing a document creates a new version.
- Log sensitive reads/downloads and permission changes according to a defined audit policy.
- File type, size, malware scanning, retention, backup, and recovery rules must be defined before production.

## Integrations
Email reminders and optional OCR/virus scanning through server-side services. Do not expose service-role keys in the browser.

## Quality gates
Test cross-tenant access, signed URL expiry, revoked access, version restore, upload validation, audit completeness, and backup restoration.
