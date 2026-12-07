import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/db/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const transactions = await prisma.transaction.findMany({
    where: { userId: session.id },
    select: { category: true },
  });
  const categories = [...new Set(transactions.map(({ category }) => category.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  return NextResponse.json(categories);
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const body = await request.json();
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

    return NextResponse.json({ category: to, updated: result.count });
  } catch {
    return NextResponse.json({ error: "Could not update category." }, { status: 400 });
  }
}
