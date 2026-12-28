-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_business_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "business_id" TEXT NOT NULL,
    "ai_tone" TEXT NOT NULL DEFAULT 'natural_warm',
    "ai_provider" TEXT NOT NULL DEFAULT 'auto',
    "language" TEXT NOT NULL DEFAULT 'en',
    "context_summary" TEXT,
    "draft_count" INTEGER NOT NULL DEFAULT 4,
    "max_draft_length" INTEGER NOT NULL DEFAULT 400,
    "allow_custom_edit" BOOLEAN NOT NULL DEFAULT true,
    "show_keywords_hint" BOOLEAN NOT NULL DEFAULT true,
    "max_draft_regens" INTEGER NOT NULL DEFAULT 3,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "business_settings_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_business_settings" ("ai_tone", "allow_custom_edit", "business_id", "context_summary", "created_at", "draft_count", "id", "max_draft_regens", "show_keywords_hint", "updated_at") SELECT "ai_tone", "allow_custom_edit", "business_id", "context_summary", "created_at", "draft_count", "id", "max_draft_regens", "show_keywords_hint", "updated_at" FROM "business_settings";
DROP TABLE "business_settings";
ALTER TABLE "new_business_settings" RENAME TO "business_settings";
CREATE UNIQUE INDEX "business_settings_business_id_key" ON "business_settings"("business_id");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
