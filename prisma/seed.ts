import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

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
        "https://local.google.com/place?placeid=ChIJ_6XViCQYDTkRTgTdwgxiF60&utm_medium=noren&utm_source=gbp&utm_campaign=2026",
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
        "https://local.google.com/place?placeid=ChIJ_6XViCQYDTkRTgTdwgxiF60&utm_medium=noren&utm_source=gbp&utm_campaign=2026",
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

  const vedaKeywords = [
    { keyword: "fabric quality", categoryTag: "product", weight: 3 },
    { keyword: "fitting and sizing", categoryTag: "product", weight: 2 },
    { keyword: "staff assistance", categoryTag: "service", weight: 3 },
    { keyword: "collection variety", categoryTag: "product", weight: 2 },
    { keyword: "store ambiance", categoryTag: "experience", weight: 1 },
  ];

  for (const kw of vedaKeywords) {
    await prisma.businessKeyword.upsert({
      where: {
        businessId_keyword: {
          businessId: veda.id,
          keyword: kw.keyword,
        },
      },
      update: {},
      create: {
        businessId: veda.id,
        keyword: kw.keyword,
        categoryTag: kw.categoryTag,
        weight: kw.weight,
        isActive: true,
      },
    });
  }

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
