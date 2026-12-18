import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validators";
import { setAuthCookie, signToken } from "@/lib/auth";
import { isPostgresAvailable } from "@/lib/db-mode";
import { getDemoStore } from "@/lib/demo-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 10);

    let user: {
      id: string;
      name: string;
      email: string;
      role: "PASSENGER" | "ADMIN";
      createdAt: Date | string;
    };

    if (await isPostgresAvailable()) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 }
        );
      }

      user = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "PASSENGER",
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });
    } else {
      const store = getDemoStore();
      if (store.users.some((u) => u.email === email)) {
        return NextResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 }
        );
      }
      const newUser = {
        id: `user_${Date.now()}`,
        name,
        email,
        passwordHash,
        role: "PASSENGER" as const,
        createdAt: new Date().toISOString(),
      };
      store.users.push(newUser);
      user = {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        createdAt: newUser.createdAt,
      };
    }

    const token = await signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const res = NextResponse.json({ user }, { status: 201 });
    setAuthCookie(res, token);
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Failed to register user" },
      { status: 500 }
    );
  }
}
