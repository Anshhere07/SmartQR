import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  SESSION_COOKIE_NAME,
  signAdminToken,
  verifyPassword,
} from "@/lib/auth/session";
import { adminLoginSchema } from "@/lib/validators/feedback";
import { handleApiError } from "@/lib/http/responses";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { assertSameOrigin } from "@/lib/security/csrf";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    checkRateLimit(`login:${getClientIp(request)}`, 10, 15 * 60 * 1000);
    const body = await request.json();
    const parsed = adminLoginSchema.parse(body);

    const user = await prisma.adminUser.findUnique({
      where: { email: parsed.email.toLowerCase() },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const token = await signAdminToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      businessId: user.businessId,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        businessId: user.businessId,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
