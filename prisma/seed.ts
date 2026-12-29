import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { VEDA_CLOTHING_KEYWORDS } from "../src/lib/data/veda-keywords";

const prisma = new PrismaClient();

async function main() {
  const superAdminPassword = await bcrypt.hash("Admin@SmartQR2026!", 12);
  const ownerPassword = await bcrypt.hash("VedaOwner@2026!", 12);

  await prisma.adminUser.upsert({
    where: { email: "admin@smartqr.local" },
    update: {},
    create: {
      email: "admin@smartqr.local",
      name: "SmartQR Super Admin",
      passwordHash: superAdminPassword,
      role: "SUPER_ADMIN",
      businessId: null,
      isActive: true,
    },
  });

  const veda = await prisma.business.upsert({
    where: { slug: "veda-clothing" },
    update: {
      googleReviewUrl:
        "https://www.google.com/search?sca_esv=3c4d28883d22f3b8&sxsrf=AKL5yDjJHdZK63w7McaKEy7Uy0tMv-uy3w:1798449635799&q=veda+clothing+reviews&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c_I8QWpRdbsLmpqW6Hm7AfGQRQimGhZybZuspm1chrLj2fflGHOI2jDQlhCZ2Rp1AbjCYdVI7KwBcVE19QUY9VHt3d1K&sa=X&ved=2ahUKEwjSicD94vWYAxUhSGwGHXyXBpsQyNoBKAB6BAgoEAA&ictx=1&biw=1920&bih=991&dpr=1",
    },
    create: {
      name: "Veda Clothing",
      slug: "veda-clothing",
      category: "Clothing / Fashion Retail",
      address: "Gurugram, Haryana, India",
      location: "Gurugram, Haryana, India",
      logoUrl: null,
      primaryColor: "#1F2937",
      secondaryColor: "#F9FAFB",
      googleReviewUrl:
        "https://www.google.com/search?sca_esv=3c4d28883d22f3b8&sxsrf=AKL5yDjJHdZK63w7McaKEy7Uy0tMv-uy3w:1798449635799&q=veda+clothing+reviews&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c_I8QWpRdbsLmpqW6Hm7AfGQRQimGhZybZuspm1chrLj2fflGHOI2jDQlhCZ2Rp1AbjCYdVI7KwBcVE19QUY9VHt3d1K&sa=X&ved=2ahUKEwjSicD94vWYAxUhSGwGHXyXBpsQyNoBKAB6BAgoEAA&ictx=1&biw=1920&bih=991&dpr=1",
      isActive: true,
      settings: {
        create: {
          aiTone: "natural_warm",
          contextSummary:
            "Veda Clothing is a fashion and clothing retail store in Gurugram, Haryana, India.",
          draftCount: 3,
          allowCustomEdit: true,
          showKeywordsHint: true,
          maxDraftRegens: 3,
        },
      },
    },
  });

  await prisma.adminUser.upsert({
    where: { email: "owner@vedaclothing.local" },
    update: {},
    create: {
      email: "owner@vedaclothing.local",
      name: "Veda Clothing Owner",
      passwordHash: ownerPassword,
      role: "BUSINESS_OWNER",
      businessId: veda.id,
      isActive: true,
    },
  });

  await prisma.qrCode.upsert({
    where: { code: "veda-main" },
    update: {},
    create: {
      businessId: veda.id,
      code: "veda-main",
      label: "Main Billing Counter",
      locationHint: "Checkout Desk",
      isActive: true,
    },
  });

  for (const kw of VEDA_CLOTHING_KEYWORDS) {
    await prisma.businessKeyword.upsert({
      where: {
        businessId_keyword: {
          businessId: veda.id,
          keyword: kw.keyword,
        },
      },
      update: {
        categoryTag: kw.categoryTag,
        weight: kw.weight,
        isApproved: true,
        isActive: true,
      },
      create: {
        businessId: veda.id,
        keyword: kw.keyword,
        categoryTag: kw.categoryTag,
        weight: kw.weight,
        isApproved: true,
        isActive: true,
      },
    });
  }

  const nextRefresh = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.keywordRefreshLog.create({
    data: {
      businessId: veda.id,
      status: "SUCCESS",
      addedCount: VEDA_CLOTHING_KEYWORDS.length,
      updatedCount: 0,
      skippedCount: 0,
      disabledCount: 0,
      totalApproved: VEDA_CLOTHING_KEYWORDS.length,
      shortfallFlag: false,
      notes: `Seeded ${VEDA_CLOTHING_KEYWORDS.length} verified fashion retail keywords for Veda Clothing.`,
      nextScheduledAt: nextRefresh,
    },
  });

  const existingQuestions = await prisma.feedbackQuestion.count({
    where: { businessId: veda.id },
  });

  if (existingQuestions === 0) {
    await prisma.feedbackQuestion.createMany({
      data: [
        {
          businessId: veda.id,
          promptText: "What stood out during your visit to Veda Clothing?",
          inputType: "CHIPS",
          optionsJson: JSON.stringify([
            "Fabric quality",
            "Collection variety",
            "Fitting & sizing",
            "Helpful staff",
            "Pricing & value",
            "Store ambiance",
          ]),
          sortOrder: 1,
          isRequired: false,
          isActive: true,
        },
        {
          businessId: veda.id,
          promptText: "Which category did you shop for?",
          inputType: "SINGLE_SELECT",
          optionsJson: JSON.stringify([
            "Ethnic wear",
            "Casual wear",
            "Festive / Occasion",
            "Just browsing",
          ]),
          sortOrder: 2,
          isRequired: false,
          isActive: true,
        },
      ],
    });
  }

  console.log(`Seeded Veda Clothing (${veda.id}) successfully.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
