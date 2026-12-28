-- Production PostgreSQL / Supabase Row-Level Security (RLS) Policies
-- Apply this script when deploying SmartQR to PostgreSQL or Supabase.
-- Assumes the application sets `SET LOCAL app.current_business_id = '<uuid>'`
-- and `SET LOCAL app.current_role = 'SUPER_ADMIN' | 'BUSINESS_OWNER' | 'BUSINESS_STAFF'`.

ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

-- Helper function to check tenant match or super admin
CREATE OR REPLACE FUNCTION current_tenant_match(target_business_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN (
    current_setting('app.current_role', true) = 'SUPER_ADMIN'
    OR target_business_id = NULLIF(current_setting('app.current_business_id', true), '')::uuid
  );
END;
$$ LANGUAGE plpgsql STABLE;

CREATE POLICY tenant_isolation_businesses ON businesses
  USING (current_tenant_match(id));

CREATE POLICY tenant_isolation_business_settings ON business_settings
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_qr_codes ON qr_codes
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_business_keywords ON business_keywords
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_feedback_questions ON feedback_questions
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_feedback_sessions ON feedback_sessions
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_feedback_answers ON feedback_answers
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_review_drafts ON review_drafts
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_usage_logs ON usage_logs
  USING (current_tenant_match(business_id));

CREATE POLICY tenant_isolation_admin_users ON admin_users
  USING (
    current_setting('app.current_role', true) = 'SUPER_ADMIN'
    OR business_id = NULLIF(current_setting('app.current_business_id', true), '')::uuid
  );
