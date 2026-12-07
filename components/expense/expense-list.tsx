"use client";

import { useEffect, useMemo, useState } from "react";
import { endOfDay, endOfMonth, format, isSameDay, isSameMonth, parseISO, startOfDay, startOfMonth, subDays, subMonths } from "date-fns";
import { ExpenseRow, ExpenseTableRow } from "./expense-row";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
    ArrowDownRight,
    ArrowUpRight,
    ArrowUpDown,
    CalendarDays,
    Check,
    CircleDollarSign,
    FolderKanban,
    Loader2,
    Search,
    ReceiptText,
    ChevronDown, SlidersHorizontal,
} from "lucide-react";
import { useAppStore } from "@/store/app-store";
import { formatCurrency, type Transaction } from "@/lib/transactions";

type DatePreset = "ALL" | "TODAY" | "YESTERDAY" | "THIS_MONTH" | "LAST_MONTH" | "MONTH" | "LAST_7_DAYS" | "CUSTOM";
type PageSize = "10" | "20" | "30" | "ALL";
type SortOption = "NEWEST" | "OLDEST" | "AMOUNT_HIGH" | "AMOUNT_LOW";

interface ExpenseListProps {
  isRefreshing?: boolean;
  limit?: number;
  showFilters?: boolean;
  fallbackTransactions?: Transaction[];
}


function getPresetLabel(preset: DatePreset, rangeStart: string, rangeEnd: string, selectedMonth: string) {
  if (preset === "TODAY") {
    return "Today";
  }
  if (preset === "YESTERDAY") {
    return "Yesterday";
  }
  if (preset === "THIS_MONTH") {
    return "This month";
  }
  if (preset === "LAST_MONTH") return "Previous month";
  if (preset === "MONTH") return selectedMonth ? format(parseISO(`${selectedMonth}-01`), "MMMM yyyy") : "Choose a month";
  if (preset === "LAST_7_DAYS") {
    return "Last 7 days";
  }
  if (preset === "CUSTOM") {
    if (!rangeStart && !rangeEnd) {
      return "Custom range";
    }

    const from = rangeStart ? format(parseISO(rangeStart), "MMM d, yyyy") : "Any start";
    const to = rangeEnd ? format(parseISO(rangeEnd), "MMM d, yyyy") : "Any end";
    return `${from} - ${to}`;
  }

  return "All dates";
}

function matchesDatePreset(transactionDate: Date, preset: DatePreset, rangeStart: string, rangeEnd: string, selectedMonth: string) {
  const now = new Date();

  if (preset === "ALL") {
    return true;
  }

  if (preset === "TODAY") {
    return isSameDay(transactionDate, now);
  }

  if (preset === "YESTERDAY") {
    return isSameDay(transactionDate, subDays(now, 1));
  }

  if (preset === "THIS_MONTH") {
    return isSameMonth(transactionDate, now);
  }
  if (preset === "LAST_MONTH") {
    const previousMonth = subMonths(now, 1);
    return transactionDate >= startOfMonth(previousMonth) && transactionDate <= endOfMonth(previousMonth);
  }
  if (preset === "MONTH") return Boolean(selectedMonth) && format(transactionDate, "yyyy-MM") === selectedMonth;

  if (preset === "LAST_7_DAYS") {
    const start = startOfDay(subDays(now, 6));
    const end = endOfDay(now);
    return transactionDate >= start && transactionDate <= end;
  }

  const start = rangeStart ? startOfDay(parseISO(rangeStart)) : null;
  const end = rangeEnd ? endOfDay(parseISO(rangeEnd)) : null;

  if (start && transactionDate < start) {
    return false;
  }

  if (end && transactionDate > end) {
    return false;
  }

  return true;
}

function getTransactionTime(transaction: Transaction) {
  const primaryTime = new Date(transaction.createdAt).getTime();
  if (!Number.isNaN(primaryTime)) {
    return primaryTime;
  }

  const fallbackTime = new Date(transaction.date).getTime();
  return Number.isNaN(fallbackTime) ? 0 : fallbackTime;
}

function sortTransactions(transactions: Transaction[], sortBy: SortOption) {
  const sorted = [...transactions];

  sorted.sort((left, right) => {
    if (sortBy === "AMOUNT_HIGH") {
      return right.amount - left.amount || getTransactionTime(right) - getTransactionTime(left);
    }

    if (sortBy === "AMOUNT_LOW") {
      return left.amount - right.amount || getTransactionTime(right) - getTransactionTime(left);
    }

    if (sortBy === "OLDEST") {
      return getTransactionTime(left) - getTransactionTime(right);
    }

    return getTransactionTime(right) - getTransactionTime(left);
  });

  return sorted;
}

function getSortLabel(sortBy: SortOption) {
  switch (sortBy) {
    case "OLDEST":
      return "Oldest";
    case "AMOUNT_HIGH":
      return "High";
    case "AMOUNT_LOW":
      return "Low";
    default:
      return "Newest";
  }
}

export function ExpenseList({
  isRefreshing = false,
  limit,
  showFilters = true,
  fallbackTransactions = [],
}: ExpenseListProps) {
  const hasLoadedTransactions = useAppStore((state) => state.hasLoadedTransactions);
  const filterType = useAppStore((state) => state.filterType);
  const setFilterType = useAppStore((state) => state.setFilterType);
  const getFilteredTransactions = useAppStore((state) => state.getFilteredTransactions);

  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("NEWEST");
  const [pageSize, setPageSize] = useState<PageSize>("10");
  const [page, setPage] = useState(1);
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [showMore, setShowMore] = useState(false);

  const baseTransactions = hasLoadedTransactions
    ? getFilteredTransactions()
    : filterType === "ALL"
      ? fallbackTransactions
      : fallbackTransactions.filter((transaction) => transaction.type === filterType);

  const categories = useMemo(() => {
    return Array.from(
      new Set(baseTransactions.map((transaction) => transaction.category.trim()).filter(Boolean))
    ).sort((left, right) => left.localeCompare(right));
  }, [baseTransactions]);

  const transactions = useMemo(() => {
    const normalizedCategory = selectedCategory.trim();

    const filteredTransactions = baseTransactions.filter((transaction) => {
      const date = new Date(transaction.date);
      const dateMatched = matchesDatePreset(date, datePreset, rangeStart, rangeEnd, selectedMonth);
      const categoryMatched = normalizedCategory === "ALL" || transaction.category === normalizedCategory;
      const query = searchQuery.trim().toLocaleLowerCase();
      const searchable = [transaction.note, transaction.category, transaction.type, transaction.amount.toString(), transaction.date, format(date, "d MMM yyyy"), format(date, "MMMM yyyy")].filter(Boolean).join(" ").toLocaleLowerCase();
      return dateMatched && categoryMatched && (!query || searchable.includes(query));
    });

    return sortTransactions(filteredTransactions, sortBy);
  }, [baseTransactions, datePreset, rangeStart, rangeEnd, selectedMonth, selectedCategory, searchQuery, sortBy]);

  const canPaginate = typeof limit !== "number";
  const pageSizeNumber = pageSize === "ALL" ? transactions.length || 1 : Number(pageSize);
  const totalPages = canPaginate ? Math.max(1, Math.ceil(transactions.length / pageSizeNumber)) : 1;
  const currentPage = canPaginate ? Math.min(page, totalPages) : 1;
  const visibleTransactions = typeof limit === "number"
    ? transactions.slice(0, limit)
    : pageSize === "ALL"
      ? transactions
      : transactions.slice(0, currentPage * pageSizeNumber);

  useEffect(() => {
    if (canPaginate) {
      setPage(1);
    }
  }, [filterType, datePreset, selectedCategory, sortBy, rangeStart, rangeEnd, selectedMonth, searchQuery, pageSize, canPaginate]);

  useEffect(() => {
    if (canPaginate && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages, canPaginate]);

  const summary = useMemo(() => {
    return transactions.reduce(
      (summary, transaction) => {
        if (transaction.type === "IN") {
          summary.totalIn += transaction.amount;
          summary.balance += transaction.amount;
        } else {
          summary.totalOut += transaction.amount;
          summary.balance -= transaction.amount;
        }

        return summary;
      },
      { totalIn: 0, totalOut: 0, balance: 0 }
    );
  }, [transactions]);


  const periodLabel = getPresetLabel(datePreset, rangeStart, rangeEnd, selectedMonth);

  return (
    <div className="flex flex-col overflow-hidden rounded-3xl border border-border/50 bg-background/40 shadow-sm backdrop-blur-sm">
        <CardHeader className="space-y-4 border-b border-border/50 bg-muted/10 px-3 py-4 sm:px-6 sm:py-5">
            {/* Top Section */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                {/* Title */}
                <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2 text-base sm:text-lg font-semibold sm:font-bold tracking-tight">
                        <ReceiptText className="h-5 w-5 text-primary shrink-0" />
                        Transactions
                    </CardTitle>
                    <p className="text-xs sm:text-sm text-muted-foreground/80 leading-relaxed">
                        Search notes, categories, dates, amounts, and review monthly reports.
                    </p>
                </div>

                {/* Summary */}
                <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-xs text-muted-foreground sm:block sm:text-right sm:text-sm">
                    <div className="flex flex-col min-w-0 items-start ">
                        <div className={"flex gap-1 items-center justify-center "}>
                            <CircleDollarSign className="h-3 w-3" />
                            <span className=" text-[11px] sm:text-xs">Net</span>
                        </div>
                        <div className={"text-foreground"}>{formatCurrency(summary.balance)}</div>
                    </div>
                    <div className="flex flex-col gap-x-3 text-[10px] sm:mt-1 sm:flex-row sm:justify-end sm:text-[11px]">
                      <span>Income {formatCurrency(summary.totalIn)}</span><span>Spent {formatCurrency(summary.totalOut)}</span>

                    </div>
                    <div className="flex flex-col min-w-0 items-end">
                        <div className="flex items-center justify-end gap-2 sm:justify-start">
        <span className="text-[11px] sm:text-xs">
          ({transactions.length} items)
        </span>

                            {isRefreshing && (
                                <span className="inline-flex items-center gap-1 text-[11px]">
            <Loader2 className="h-3 w-3 animate-spin" />
          </span>
                            )}
                        </div>

                        <div className="col-span-2 truncate text-[10px] text-muted-foreground/70 sm:col-span-1">Report: {periodLabel}</div>
                    </div>




                </div>
                    </div>

            {/* Filters */}
            {showFilters && (
                <div className="space-y-4 rounded-2xl border border-border/50 bg-background/80 p-3 sm:p-4">

                    {/* Top row: always visible */}
                    <div className="flex flex-wrap items-center gap-2">

                        <div className="relative w-full min-w-0 sm:w-64">
                          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input aria-label="Search transactions" placeholder="Search anything…" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className="h-9 pl-9" />
                        </div>

                        {/* Type */}
                        {(["ALL", "IN", "OUT"] as const).map((type) => (
                            <Button
                                key={type}
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setFilterType(type)}
                                className={`min-w-[3.75rem] flex-1 rounded-full text-xs sm:flex-none sm:text-sm gap-1.5 ${
                                    filterType === type
                                        ? "bg-primary text-primary-foreground"
                                        : ""
                                }`}
                            >
                                {type === "IN" && <ArrowDownRight className="h-3.5 w-3.5" />}
                                {type === "OUT" && <ArrowUpRight className="h-3.5 w-3.5" />}
                                {type}
                            </Button>

                        ))}
                        <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="outline"
                                        aria-label={`Sort transactions: ${getSortLabel(sortBy)}`}
                                    >
                                        <ArrowUpDown />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent align="end" className="w-44 p-1.5">
                                    <PopoverHeader className="px-2 pt-1 pb-1.5">
                                        <PopoverTitle className="text-xs">Sort</PopoverTitle>
                                        <PopoverDescription className="text-[11px]">
                                            {getSortLabel(sortBy)}
                                        </PopoverDescription>
                                    </PopoverHeader>
                                    <div className="space-y-0.5">
                                        {([
                                            ["NEWEST", "Newest"],
                                            ["OLDEST", "Oldest"],
                                            ["AMOUNT_HIGH", "High"],
                                            ["AMOUNT_LOW", "Low"],
                                        ] as const).map(([value, label]) => (
                                            <Button
                                                key={value}
                                                type="button"
                                                variant="ghost"

                                                className={`h-8 w-full justify-between px-2 text-xs ${
                                                    sortBy === value ? "bg-muted text-foreground" : "text-muted-foreground"
                                                }`}
                                                onClick={() => setSortBy(value)}
                                            >
                                                {label}
                                                <Check
                                                    className={`h-3.5 w-3.5 ${
                                                        sortBy === value ? "opacity-100" : "opacity-0"
                                                    }`}
                                                />
                                            </Button>
                                        ))}
                                    </div>
                                </PopoverContent>
                            </Popover>
                            <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                onClick={() => setShowMore((p) => !p)}
                            >
                                <SlidersHorizontal  />
                            </Button>
                        </div>

                        {/* Category */}
                        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
                            <FolderKanban className="h-4 w-4 text-muted-foreground" />
                            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                                <SelectTrigger className="h-9 min-w-0 flex-1 sm:w-[180px] sm:flex-none">
                                    <SelectValue placeholder="Category" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All categories</SelectItem>
                                    {categories.map((c) => (
                                        <SelectItem key={c} value={c}>
                                            {c}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        {/* More button (mobile only) */}
                    </div>

                    {/* Desktop filters */}
                    <div className="hidden lg:flex flex-wrap gap-2">
                        {([
                            ["ALL", "All"],
                            ["TODAY", "Today"],
                            ["YESTERDAY", "Yesterday"],
                            ["THIS_MONTH", "This month"],
                            ["LAST_MONTH", "Previous month"],
                            ["MONTH", "Choose month"],
                            ["LAST_7_DAYS", "7d"],
                            ["CUSTOM", "Custom"],
                        ] as const).map(([preset, label]) => (
                            <Button
                                key={preset}
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setDatePreset(preset)}
                                className={`rounded-full text-xs sm:text-sm gap-1.5 ${
                                    datePreset === preset
                                        ? "bg-primary/10 text-primary border-primary/30"
                                        : ""
                                }`}
                            >
                                <CalendarDays className="h-3.5 w-3.5" />
                                {label}
                            </Button>
                        ))}
                        {datePreset === "CUSTOM" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Input
                                    type="date"
                                    value={rangeStart}
                                    onChange={(e) => setRangeStart(e.target.value)}
                                />
                                <Input
                                    type="date"
                                    value={rangeEnd}
                                    onChange={(e) => setRangeEnd(e.target.value)}
                                />
                            </div>
                        )}
                        {datePreset === "MONTH" && <Input aria-label="Choose month" type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 w-full sm:w-auto" />}

                    </div>

                    {/* Mobile expanded filters */}
                    {showMore && (
                        <div className="lg:hidden space-y-3 pt-2 border-t border-border/40">

                            <div className="flex flex-wrap gap-2">
                                {([
                                    ["ALL", "All"],
                                    ["TODAY", "Today"],
                                    ["YESTERDAY", "Yesterday"],
                                    ["THIS_MONTH", "This month"],
                                    ["LAST_MONTH", "Previous month"],
                                    ["MONTH", "Choose month"],
                                    ["LAST_7_DAYS", "7d"],
                                    ["CUSTOM", "Custom"],
                                ] as const).map(([preset, label]) => (
                                    <Button
                                        key={preset}
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setDatePreset(preset)}
                                        className={`rounded-full text-xs gap-1.5 ${
                                            datePreset === preset ? "bg-primary/10 text-primary" : ""
                                        }`}
                                    >
                                        <CalendarDays className="h-3.5 w-3.5" />
                                        {label}
                                    </Button>
                                ))}
                            </div>

                            {datePreset === "CUSTOM" && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <Input
                                        type="date"
                                        value={rangeStart}
                                        onChange={(e) => setRangeStart(e.target.value)}
                                    />
                                    <Input
                                        type="date"
                                        value={rangeEnd}
                                        onChange={(e) => setRangeEnd(e.target.value)}
                                    />
                                </div>
                            )}
                            {datePreset === "MONTH" && <Input aria-label="Choose month" type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 w-full sm:w-auto" />}
                        </div>
                    )}
                </div>            )}
        </CardHeader>
      <CardContent className="space-y-3 px-4 py-4 sm:px-6">
        {isRefreshing && visibleTransactions.length === 0 ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:hidden">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-32 w-full rounded-2xl" />
              ))}
            </div>
            <div className="hidden w-full lg:block">
              <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
          </>
        ) : visibleTransactions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-16 text-center">
            <ReceiptText className="h-8 w-8 text-muted-foreground/60" />
            <p className="font-medium text-muted-foreground">No matching transactions</p>
            <p className="text-sm text-muted-foreground/70">Try changing date, category, or type filters.</p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:hidden">
              {visibleTransactions.map((transaction) => (
                <ExpenseRow key={transaction.id} expense={transaction} />
              ))}
            </div>

            <div className="hidden w-full overflow-hidden rounded-2xl border border-border/50 bg-card/50 shadow-sm backdrop-blur-sm lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border/50 bg-muted/40 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="w-24 px-5 py-4">Type</th>
                    <th className="w-32 px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span>Date</span>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                              aria-label={`Sort transactions: ${getSortLabel(sortBy)}`}
                            >
                              <ArrowUpDown className="h-3.5 w-3.5" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent align="start" className="w-44 p-1.5">
                            <PopoverHeader className="px-2 pt-1 pb-1.5">
                              <PopoverTitle className="text-xs">Sort</PopoverTitle>
                              <PopoverDescription className="text-[11px]">
                                {getSortLabel(sortBy)}
                              </PopoverDescription>
                            </PopoverHeader>
                            <div className="space-y-0.5">
                              {([
                                ["NEWEST", "Newest"],
                                ["OLDEST", "Oldest"],
                                ["AMOUNT_HIGH", "High"],
                                ["AMOUNT_LOW", "Low"],
                              ] as const).map(([value, label]) => (
                                <Button
                                  key={value}
                                  type="button"
                                  variant="ghost"
                                  className={`h-8 w-full justify-between px-2 text-xs ${
                                    sortBy === value ? "bg-muted text-foreground" : "text-muted-foreground"
                                  }`}
                                  onClick={() => setSortBy(value)}
                                >
                                  {label}
                                  <Check
                                    className={`h-3.5 w-3.5 ${
                                      sortBy === value ? "opacity-100" : "opacity-0"
                                    }`}
                                  />
                                </Button>
                              ))}
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    </th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Note</th>
                    <th className="w-36 px-5 py-4 text-right">Amount</th>
                    <th className="w-16 px-5 py-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTransactions.map((transaction) => (
                    <ExpenseTableRow key={transaction.id} expense={transaction} />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {canPaginate ? (
          <div className="mt-4 flex items-center gap-3 border-t border-border/40 pt-4  justify-between">
            <div className="inline-flex w-auto items-center gap-2 sm:w-auto">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Items</span>
              <Select value={pageSize} onValueChange={(value) => setPageSize(value as PageSize)}>
                <SelectTrigger className="h-9 w-full min-w-0 sm:min-w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="30">30</SelectItem>
                  <SelectItem value="ALL">All</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {pageSize !== "ALL" && currentPage < totalPages && (
              <div className="flex justify-center sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPage((prev) => prev + 1)}
                  className="min-w-[140px] rounded-full bg-background/50 hover:bg-muted shadow-sm"
                >
                  Load More
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </CardContent>
    </div>
  );
}
