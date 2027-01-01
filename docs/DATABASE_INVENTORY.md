# Development database inventory

**Environment:** Neon development branch `document-management-system-dev`  
**Database:** `neondb`  
**Status:** Existing schema inspected; no schema changes made during this inventory.

## Existing application tables

- `approval_requests`
- `approval_steps`
- `audit_events`
- `document_permissions`
- `document_versions`
- `documents`
- `folders`
- `memberships`
- `organisations`

## Membership roles observed

`owner`, `admin`, `editor`, `reviewer`, `viewer`.

## Verified document model details

- Documents are organisation-scoped, optionally assigned to a folder, and have title, document type, status, owner user ID, optional expiry date, and creation timestamp.
- Observed document statuses: `draft`, `in_review`, `approved`, `rejected`, `archived`.

## Baseline notes

- Private file storage, version integrity, permission enforcement, approval transitions, retention and audit behavior still require implementation and testing.
- Managed Auth tables live in `neon_auth`; do not manually alter them.
- This is an observed baseline, not a migration. Make future changes additive and versioned.
