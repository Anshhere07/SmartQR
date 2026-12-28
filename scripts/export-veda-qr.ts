import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/db/prisma";
import { renderQrCodeAsset } from "@/lib/services/qr.service";

async function main() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const veda = await prisma.business.findUnique({
    where: { slug: "veda-clothing" },
    include: { qrCodes: true },
  });

  if (!veda) {
    throw new Error("Veda Clothing not found in database. Run `npx prisma db seed` first.");
  }

  const primaryQr = veda.qrCodes.find((q) => q.code === "veda-main") ?? veda.qrCodes[0];
  if (!primaryQr) {
    throw new Error("No QR code found for Veda Clothing.");
  }

  const outDir = path.resolve(process.cwd(), "exports/qr/veda-clothing");
  fs.mkdirSync(outDir, { recursive: true });

  const exportsToGenerate = [
    { filename: "veda-clothing-slug-1024.svg", format: "svg" as const, mode: "slug" as const },
    { filename: "veda-clothing-slug-1024.png", format: "png" as const, mode: "slug" as const },
    { filename: "veda-main-qr-1024.svg", format: "svg" as const, mode: "qr" as const },
    { filename: "veda-main-qr-1024.png", format: "png" as const, mode: "qr" as const },
  ];

  for (const item of exportsToGenerate) {
    const asset = await renderQrCodeAsset(veda.id, primaryQr.id, baseUrl, {
      format: item.format,
      size: 1024,
      errorCorrectionLevel: "H",
      mode: item.mode,
    });
    const outPath = path.join(outDir, item.filename);
    fs.writeFileSync(outPath, asset.body);
    console.log(`Generated ${outPath} -> ${asset.targetUrl}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
