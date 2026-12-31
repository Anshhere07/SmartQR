import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DR_PRADEEP_KEYWORDS } from "../src/lib/data/dr-pradeep-keywords";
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

  // Seed Business 2: Dr. Pradeep Kumar Yadav (Orthopedic Surgeon, Shahjahanpur)
  const drPradeep = await prisma.business.upsert({
    where: { slug: "dr-pradeep-kumar-yadav" },
    update: {
      googleReviewUrl:
        "https://search.google.com/local/writereview?placeid=ChIJy4jtgKi9nzkRoBSWZEIB_YQ",
      isActive: true,
    },
    create: {
      name: "Dr. Pradeep Kumar Yadav",
      slug: "dr-pradeep-kumar-yadav",
      category: "Healthcare / Orthopedic Surgeon",
      address: "Near Vrindavan Gardens, Azizganj, Shahjahanpur, Uttar Pradesh 242001",
      location: "Shahjahanpur, Uttar Pradesh, India",
      logoUrl: null,
      primaryColor: "#0F766E",
      secondaryColor: "#F0FDFA",
      googleReviewUrl:
        "https://search.google.com/local/writereview?placeid=ChIJy4jtgKi9nzkRoBSWZEIB_YQ",
      isActive: true,
      settings: {
        create: {
          aiTone: "professional",
          contextSummary:
            "Dr. Pradeep Kumar Yadav is a Consultant Orthopedic Surgeon at Satyanand Hospital, Shahjahanpur, specializing in knee & hip replacements, fracture & trauma care, spine care, pediatric orthopedics, deformity correction, and sports injuries (https://www.drpradeepyadavortho.com/).",
          draftCount: 4,
          allowCustomEdit: true,
          showKeywordsHint: true,
          maxDraftRegens: 5,
        },
      },
    },
  });

  await prisma.qrCode.upsert({
    where: { code: "dr-pradeep-main" },
    update: {},
    create: {
      businessId: drPradeep.id,
      code: "dr-pradeep-main",
      label: "OPD Reception Desk",
      locationHint: "Satyanand Hospital, Azizganj",
      isActive: true,
    },
  });

  for (const kw of DR_PRADEEP_KEYWORDS) {
    await prisma.businessKeyword.upsert({
      where: {
        businessId_keyword: {
          businessId: drPradeep.id,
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
        businessId: drPradeep.id,
        keyword: kw.keyword,
        categoryTag: kw.categoryTag,
        weight: kw.weight,
        isApproved: true,
        isActive: true,
      },
    });
  }

  await prisma.keywordRefreshLog.create({
    data: {
      businessId: drPradeep.id,
      status: "SUCCESS",
      addedCount: DR_PRADEEP_KEYWORDS.length,
      updatedCount: 0,
      skippedCount: 0,
      disabledCount: 0,
      totalApproved: DR_PRADEEP_KEYWORDS.length,
      shortfallFlag: false,
      notes: `Seeded ${DR_PRADEEP_KEYWORDS.length} verified orthopedic keywords for Dr. Pradeep Kumar Yadav.`,
      nextScheduledAt: nextRefresh,
    },
  });

  console.log(`Seeded Dr. Pradeep Kumar Yadav (${drPradeep.id}) successfully.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
