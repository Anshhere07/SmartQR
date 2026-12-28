-- CreateTable
CREATE TABLE "businesses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "address" TEXT,
    "location" TEXT NOT NULL,
    "logo_url" TEXT,
    "primary_color" TEXT NOT NULL DEFAULT '#111827',
    "secondary_color" TEXT NOT NULL DEFAULT '#F3F4F6',
    "google_review_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "business_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "ai_tone" TEXT NOT NULL DEFAULT 'natural_warm',
    "context_summary" TEXT,
    "draft_count" INTEGER NOT NULL DEFAULT 3,
    "allow_custom_edit" BOOLEAN NOT NULL DEFAULT true,
    "show_keywords_hint" BOOLEAN NOT NULL DEFAULT true,
    "max_draft_regens" INTEGER NOT NULL DEFAULT 3,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "business_settings_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "qr_codes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "location_hint" TEXT,
    "scan_count" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "qr_codes_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "business_keywords" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "category_tag" TEXT,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "business_keywords_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "feedback_questions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "prompt_text" TEXT NOT NULL,
    "input_type" TEXT NOT NULL DEFAULT 'CHIPS',
    "options_json" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "feedback_questions_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "feedback_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "qr_code_id" TEXT,
    "rating" INTEGER,
    "free_text_note" TEXT,
    "copied_to_clipboard" BOOLEAN NOT NULL DEFAULT false,
    "redirected_to_google" BOOLEAN NOT NULL DEFAULT false,
    "redirected_at" DATETIME,
    "user_agent_hash" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "feedback_sessions_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "feedback_sessions_qr_code_id_fkey" FOREIGN KEY ("qr_code_id") REFERENCES "qr_codes" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "feedback_answers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "answer_value" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "feedback_answers_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "feedback_answers_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "feedback_sessions" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "feedback_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "feedback_questions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "review_drafts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "draft_index" INTEGER NOT NULL,
    "draft_text" TEXT NOT NULL,
    "edited_text" TEXT,
    "is_selected" BOOLEAN NOT NULL DEFAULT false,
    "model_used" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "review_drafts_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "review_drafts_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "feedback_sessions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "usage_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "qr_code_id" TEXT,
    "session_id" TEXT,
    "event_type" TEXT NOT NULL,
    "metadata_json" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "usage_logs_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "usage_logs_qr_code_id_fkey" FOREIGN KEY ("qr_code_id") REFERENCES "qr_codes" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "usage_logs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "feedback_sessions" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "admin_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'BUSINESS_OWNER',
    "business_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "admin_users_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "businesses_slug_key" ON "businesses"("slug");

-- CreateIndex
CREATE INDEX "businesses_is_active_idx" ON "businesses"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "business_settings_business_id_key" ON "business_settings"("business_id");

-- CreateIndex
CREATE UNIQUE INDEX "qr_codes_code_key" ON "qr_codes"("code");

-- CreateIndex
CREATE INDEX "qr_codes_business_id_is_active_idx" ON "qr_codes"("business_id", "is_active");

-- CreateIndex
CREATE INDEX "business_keywords_business_id_is_active_idx" ON "business_keywords"("business_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "business_keywords_business_id_keyword_key" ON "business_keywords"("business_id", "keyword");

-- CreateIndex
CREATE INDEX "feedback_questions_business_id_is_active_sort_order_idx" ON "feedback_questions"("business_id", "is_active", "sort_order");

-- CreateIndex
CREATE INDEX "feedback_sessions_business_id_created_at_idx" ON "feedback_sessions"("business_id", "created_at");

-- CreateIndex
CREATE INDEX "feedback_sessions_qr_code_id_idx" ON "feedback_sessions"("qr_code_id");

-- CreateIndex
CREATE INDEX "feedback_answers_business_id_session_id_idx" ON "feedback_answers"("business_id", "session_id");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_answers_session_id_question_id_key" ON "feedback_answers"("session_id", "question_id");

-- CreateIndex
CREATE INDEX "review_drafts_business_id_session_id_idx" ON "review_drafts"("business_id", "session_id");

-- CreateIndex
CREATE UNIQUE INDEX "review_drafts_session_id_draft_index_key" ON "review_drafts"("session_id", "draft_index");

-- CreateIndex
CREATE INDEX "usage_logs_business_id_event_type_created_at_idx" ON "usage_logs"("business_id", "event_type", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_email_key" ON "admin_users"("email");

-- CreateIndex
CREATE INDEX "admin_users_business_id_is_active_idx" ON "admin_users"("business_id", "is_active");
