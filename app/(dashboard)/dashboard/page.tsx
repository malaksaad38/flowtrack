import Link from "next/link";
import { getSession } from "@/lib/session";
import { prisma } from "@/db/prisma";
import { CashbookWorkspace } from "@/components/expense/cashbook-workspace";
import type { Transaction } from "@/lib/transactions";

export const metadata = {
  title: "Cashbook - FlowTrack",
  description: "Simple IN and OUT tracking for daily cash flow.",
};

export default async function DashboardPage() {
  const session = await getSession();

  if (!session) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-muted-foreground">
          Session expired. <Link href="/login" className="text-primary underline">Log in again</Link>
        </p>
      </div>
    );
  }

  const transactions = (await prisma.transaction
    .findMany({
      where: { userId: session.id },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    })
    .catch(() => [])
  ).map(
    (transaction): Transaction => ({
      ...transaction,
      date: transaction.date.toISOString(),
      createdAt: transaction.createdAt.toISOString(),
    })
  );

  return (
    <div className="space-y-3 sm:space-y-4">
      <CashbookWorkspace initialTransactions={transactions} />
    </div>
  );
}
