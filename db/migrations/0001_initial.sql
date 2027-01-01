-- Initial domain schema. Applied only to the isolated development branch.
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE organization_members (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner','admin','manager','staff','viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id,user_id)
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_org_created_idx ON audit_events(organization_id,created_at DESC);

CREATE TABLE folders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), parent_id uuid REFERENCES folders(id), name text NOT NULL, created_by text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE documents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), folder_id uuid REFERENCES folders(id), title text NOT NULL, document_type text, owner_user_id text NOT NULL, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','in_review','approved','archived','expired')), current_version integer NOT NULL DEFAULT 1, expiry_date date, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE document_versions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE, version_number integer NOT NULL, object_key text NOT NULL, original_filename text NOT NULL, mime_type text NOT NULL, size_bytes bigint NOT NULL CHECK(size_bytes>=0), checksum text, uploaded_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(document_id,version_number));
CREATE TABLE document_access_grants (document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE, subject_type text NOT NULL CHECK(subject_type IN ('user','role')), subject_id text NOT NULL, permission text NOT NULL CHECK(permission IN ('view','edit','manage')), granted_by text NOT NULL, PRIMARY KEY(document_id,subject_type,subject_id));
CREATE TABLE document_reviews (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), document_id uuid NOT NULL REFERENCES documents(id), reviewer_user_id text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), comments text, decided_at timestamptz);
CREATE TABLE document_metadata (document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE, key text NOT NULL, value jsonb NOT NULL, PRIMARY KEY(document_id,key));
