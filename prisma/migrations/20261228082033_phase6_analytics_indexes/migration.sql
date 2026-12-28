-- CreateIndex
CREATE INDEX "feedback_sessions_business_id_redirected_to_google_created_at_idx" ON "feedback_sessions"("business_id", "redirected_to_google", "created_at");

-- CreateIndex
CREATE INDEX "feedback_sessions_rating_created_at_idx" ON "feedback_sessions"("rating", "created_at");

-- CreateIndex
CREATE INDEX "usage_logs_session_id_event_type_idx" ON "usage_logs"("session_id", "event_type");
