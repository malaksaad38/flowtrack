import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/db/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const [transactions, user] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId: session.id },
      select: { category: true },
    }),
    prisma.user.findUnique({
      where: { id: session.id },
      select: { accountCategories: true },
    }),
  ]);
  const accountCategories = new Set(user?.accountCategories ?? []);
  const categories = [...new Set([
    ...transactions.map(({ category }) => category.trim()).filter(Boolean),
    ...(user?.accountCategories ?? []),
  ])]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name, isAccount: accountCategories.has(name) }));

  return NextResponse.json(categories);
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const body = await request.json();
    if (body.action === "create-account") {
      const category = typeof body.category === "string"
        ? body.category.trim().replace(/\s+/g, " ")
        : "";
      if (!category) {
        return NextResponse.json({ error: "Enter an account name." }, { status: 400 });
      }
      if (category.length > 60) {
        return NextResponse.json({ error: "Account names must be 60 characters or fewer." }, { status: 400 });
      }

      const user = await prisma.user.findUnique({
        where: { id: session.id },
        select: { accountCategories: true },
      });
      const current = user?.accountCategories ?? [];
      if (!current.includes(category)) {
        await prisma.user.update({
          where: { id: session.id },
          data: { accountCategories: [...current, category] },
        });
      }
      return NextResponse.json({ category, isAccount: true });
    }

    if (body.action === "toggle-account") {
      const category = typeof body.category === "string" ? body.category.trim() : "";
      if (!category) {
        return NextResponse.json({ error: "Choose a category first." }, { status: 400 });
      }

      const exists = await prisma.transaction.findFirst({
        where: { userId: session.id, category },
        select: { id: true },
      });
      if (!exists) return NextResponse.json({ error: "Category not found." }, { status: 404 });

      const user = await prisma.user.findUnique({
        where: { id: session.id },
        select: { accountCategories: true },
      });
      const current = user?.accountCategories ?? [];
      const isAccount = !current.includes(category);
      const next = isAccount
        ? [...current, category]
        : current.filter((name) => name !== category);

      await prisma.user.update({
        where: { id: session.id },
        data: { accountCategories: next },
      });

      return NextResponse.json({ category, isAccount });
    }

    const from = typeof body.from === "string" ? body.from.trim() : "";
    const to = typeof body.to === "string" ? body.to.trim().replace(/\s+/g, " ") : "";

    if (!from || !to) {
      return NextResponse.json({ error: "Enter a category name." }, { status: 400 });
    }
    if (to.length > 60) {
      return NextResponse.json({ error: "Category names must be 60 characters or fewer." }, { status: 400 });
    }

    const result = await prisma.transaction.updateMany({
      where: { userId: session.id, category: from },
      data: { category: to },
    });

    if (result.count === 0) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { accountCategories: true },
    });
    if (user?.accountCategories.includes(from)) {
      await prisma.user.update({
        where: { id: session.id },
        data: {
          accountCategories: [...new Set(user.accountCategories.map((name) => name === from ? to : name))],
        },
      });
    }

    return NextResponse.json({ category: to, updated: result.count });
  } catch {
    return NextResponse.json({ error: "Could not update category." }, { status: 400 });
  }
}
