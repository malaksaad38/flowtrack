"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, StickyNote, Pencil } from "lucide-react";
import { DeleteButton } from "./delete-button";
import { EditExpenseDialog } from "./edit-expense-dialog";
import { formatCurrency, formatTransactionDate, type Transaction } from "@/lib/transactions";

interface ExpenseRowProps {
  expense: Transaction;
}

export function ExpenseRow({ expense }: ExpenseRowProps) {
  return (
    <div className={`group relative flex h-full min-w-0 flex-col gap-2 overflow-hidden rounded-xl border p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${expense.type === "IN" ? "border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.08] via-background to-background hover:border-emerald-500/40" : "border-rose-500/20 bg-gradient-to-br from-rose-500/[0.08] via-background to-background hover:border-rose-500/40"}`}>
      <div className={`absolute inset-y-0 left-0 w-1 ${expense.type === "IN" ? "bg-emerald-500" : "bg-rose-500"}`} />
      <div className="flex items-start justify-between gap-2 pl-1">
        <Badge
          className={
            expense.type === "IN"
              ? "border-primary/20 bg-primary/10 text-primary group-hover:bg-primary/15 transition-colors"
              : "border-destructive/20 bg-destructive/10 text-destructive group-hover:bg-destructive/15 transition-colors"
          }
        >
          {expense.type}
        </Badge>
        <p
          className={
            expense.type === "IN"
              ? "text-lg font-bold text-primary tracking-tight sm:text-xl"
              : "text-lg font-bold text-destructive tracking-tight sm:text-xl"
          }
        >
          {expense.type === "IN" ? "+" : "-"}
          {formatCurrency(expense.amount)}
        </p>
      </div>

      <div className="min-w-0 flex-grow pl-1">
        <p className="mb-0.5 break-words text-sm font-bold tracking-tight text-foreground sm:text-base">{expense.category}</p>
        <p className="flex items-start gap-1.5 break-words text-xs leading-snug text-muted-foreground line-clamp-2 sm:text-sm">
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
          {expense.note || "No note"}
        </p>
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 border-t border-border/40 pt-2 pl-1">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground/80 sm:text-xs">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatTransactionDate(expense.date)}
        </span>
        <div className="flex items-center gap-1">
          <EditExpenseDialog expense={expense}>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-muted-foreground hover:bg-primary/10 hover:text-primary"
              aria-label="Edit transaction"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </EditExpenseDialog>
          <DeleteButton transactionId={expense.id} />
        </div>
      </div>
    </div>
  );
}

export function ExpenseTableRow({ expense }: ExpenseRowProps) {
  return (
    <tr className="group/row border-b border-border/40 hover:bg-muted/40 transition-colors last:border-0">
      <td className="px-5 py-4 align-middle">
        <Badge
          className={
            expense.type === "IN"
              ? "border-primary/20 bg-primary/10 text-primary group-hover/row:bg-primary/20 transition-colors"
              : "border-destructive/20 bg-destructive/10 text-destructive group-hover/row:bg-destructive/20 transition-colors"
          }
        >
          {expense.type}
        </Badge>
      </td>
      <td className="px-5 py-4 align-middle text-sm text-muted-foreground/90 whitespace-nowrap font-medium">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatTransactionDate(expense.date)}
        </span>
      </td>
      <td className="px-5 py-4 align-middle text-sm font-bold text-foreground whitespace-nowrap tracking-tight">
        {expense.category}
      </td>
      <td className="px-5 py-4 align-middle text-sm text-muted-foreground/90 max-w-xs truncate">
        <span className="inline-flex items-center gap-1.5">
          <StickyNote className="h-3.5 w-3.5 shrink-0" />
          {expense.note || <span className="text-muted-foreground/40 italic font-medium">No note</span>}
        </span>
      </td>
      <td className="px-5 py-4 align-middle text-right">
        <span
          className={
            expense.type === "IN"
              ? "text-base font-bold text-primary whitespace-nowrap tracking-tight"
              : "text-base font-bold text-destructive whitespace-nowrap tracking-tight"
          }
        >
          {expense.type === "IN" ? "+" : "-"}
          {formatCurrency(expense.amount)}
        </span>
      </td>
      <td className="px-5 py-4 align-middle text-right w-20">
        <div className="flex items-center justify-end gap-1">
          <EditExpenseDialog expense={expense}>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-muted-foreground hover:bg-primary/10 hover:text-primary"
              aria-label="Edit transaction"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </EditExpenseDialog>
          <DeleteButton transactionId={expense.id} />
        </div>
      </td>
    </tr>
  );
}
