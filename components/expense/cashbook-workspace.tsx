"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
    ArrowDownRight,
    ArrowUpRight,
    Landmark,
    CalendarDays,
    TrendingUp,
    TrendingDown,
    Loader2,
    CloudOff,
    WalletCards,
    Eye,
    EyeOff,
    ChevronDown,
    ChevronUp,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useAppStore } from "@/store/app-store";
import { ExpenseForm } from "./expense-form";
import { ExpenseList } from "./expense-list";
import {
    calculateTransactionSummary,
    formatCurrency,
    type Transaction,
} from "@/lib/transactions";
import {
  getAllTransactions,
  onTransactionsChange,
  putAllTransactions,
  readTransactionsSnapshot,
} from "@/lib/indexeddb";
import { useNetworkStatus } from "@/lib/use-network-status";

const TRANSACTIONS_QUERY_KEY = ["transactions"];
const CATEGORIES_QUERY_KEY = ["categories"];

interface CategorySetting {
    name: string;
    isAccount: boolean;
}

async function fetchTransactions() {
    const response = await fetch("/api/transactions", { cache: "no-store" });
    if (!response.ok) throw new Error("Failed to load transactions.");
    return (await response.json()) as Transaction[];
}

interface CashbookWorkspaceProps {
    initialTransactions: Transaction[];
    mode?: "dashboard" | "add" | "list";
}

/* ─── Daily Summary Strip ────────────────────────────────────────── */
interface DailySummaryProps {
    todayIn: number;
    todayOut: number;
}

function DailySummary({ todayIn, todayOut }: DailySummaryProps) {
    const net = todayIn - todayOut;
    const isPositive = net >= 0;

    return (
        <Card className="border border-zinc-200/80 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 shadow-sm">

            <CardContent className="px-4  sm:px-5 sm:py-4">
                {/*<div className="flex sm:hidden items-center mb-3  gap-1.5 text-xs font-semibold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">*/}
                {/*    <CalendarDays className="h-3.5 w-3.5" />*/}
                {/*    Today*/}
                {/*</div>*/}

                {/* ── Mobile: compact 3-column pill grid ── */}
                <div className="grid grid-cols-3 gap-2 sm:hidden">
                    <div className="flex flex-col items-center gap-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 px-2 py-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">IN</span>
                        <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums truncate w-full text-center">
              {formatCurrency(todayIn)}
            </span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 px-2 py-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">OUT</span>
                        <span className="text-sm font-bold text-rose-700 dark:text-rose-300 tabular-nums truncate w-full text-center">
              {formatCurrency(todayOut)}
            </span>
                    </div>
                    <div className={`flex flex-col items-center gap-0.5 rounded-lg px-2 py-2 ${isPositive ? "bg-zinc-50 dark:bg-zinc-800/50" : "bg-rose-50/50 dark:bg-rose-900/10"}`}>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">NET</span>
                        <span className={`text-sm font-bold tabular-nums w-full text-center flex items-center justify-center gap-0.5 ${isPositive ? "text-zinc-700 dark:text-zinc-200" : "text-rose-600 dark:text-rose-400"}`}>
              {isPositive
                  ? <TrendingUp className="h-3 w-3 shrink-0" />
                  : <TrendingDown className="h-3 w-3 shrink-0" />}
                            {formatCurrency(Math.abs(net))}
            </span>
                    </div>
                </div>

                {/* ── Desktop: horizontal pill row ── */}
                <div className="hidden sm:flex items-center gap-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                        <CalendarDays className="h-3.5 w-3.5" />
                        Today
                    </div>
                    <Separator orientation="vertical" className="h-4" />
                    <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="gap-1.5 rounded-full border border-emerald-200/60 bg-emerald-50 text-emerald-700 dark:border-emerald-700/30 dark:bg-emerald-900/20 dark:text-emerald-400 font-medium text-xs px-3 py-1">
                            <ArrowDownRight className="h-3 w-3" />
                            IN {formatCurrency(todayIn)}
                        </Badge>
                        <Badge variant="secondary" className="gap-1.5 rounded-full border border-rose-200/60 bg-rose-50 text-rose-700 dark:border-rose-700/30 dark:bg-rose-900/20 dark:text-rose-400 font-medium text-xs px-3 py-1">
                            <ArrowUpRight className="h-3 w-3" />
                            OUT {formatCurrency(todayOut)}
                        </Badge>
                        <Separator orientation="vertical" className="h-4" />
                        <span className={`text-xs font-semibold flex items-center gap-1 ${isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {isPositive
                  ? <TrendingUp className="h-3.5 w-3.5" />
                  : <TrendingDown className="h-3.5 w-3.5" />}
                            Net {formatCurrency(Math.abs(net))}
            </span>
                    </div>
                </div>

            </CardContent>
        </Card>
    );
}

/* ─── Main Component ─────────────────────────────────────────────── */
export function CashbookWorkspace({
                                      initialTransactions,
                                      mode = "dashboard",
                                  }: CashbookWorkspaceProps) {
    const isOnline = useNetworkStatus();
    const hasLoadedTransactions = useAppStore((s) => s.hasLoadedTransactions);
    const transactions = useAppStore((s) => s.transactions);
    const setTransactions = useAppStore((s) => s.setTransactions);
    const [accountsOpen, setAccountsOpen] = useState(false);
    const [balancesVisible, setBalancesVisible] = useState(false);

    useEffect(() => {
        setBalancesVisible(localStorage.getItem("flowtrack-account-balances-visible") === "true");
    }, []);

    function toggleBalances() {
        setBalancesVisible((visible) => {
            const next = !visible;
            localStorage.setItem("flowtrack-account-balances-visible", String(next));
            return next;
        });
    }

    const activeTransactions = hasLoadedTransactions ? transactions : initialTransactions;
    const summary = calculateTransactionSummary(activeTransactions);

    const query = useQuery({
        queryKey: TRANSACTIONS_QUERY_KEY,
        queryFn: fetchTransactions,
        initialData: initialTransactions,
        // Don't refetch when offline
        enabled: isOnline,
    });
    const categoriesQuery = useQuery({
        queryKey: CATEGORIES_QUERY_KEY,
        queryFn: async (): Promise<CategorySetting[]> => {
            const response = await fetch("/api/categories");
            if (!response.ok) throw new Error("Could not load categories.");
            return response.json();
        },
        enabled: isOnline,
    });
    const accountBalances = (categoriesQuery.data ?? [])
        .filter((category) => category.isAccount)
        .map(({ name }) => ({
            name,
            balance: activeTransactions.reduce((balance, transaction) => {
                if (transaction.category !== name) return balance;
                return balance + (transaction.type === "OUT" ? transaction.amount : -transaction.amount);
            }, 0),
        }));
    const totalAccountBalance = accountBalances.reduce((total, account) => total + account.balance, 0);

    useLayoutEffect(() => {
        const snapshot = readTransactionsSnapshot();
        if (snapshot && snapshot.length > 0) {
            setTransactions(snapshot as unknown as Transaction[]);
        }
    }, [setTransactions]);

    // Keep the store aligned with IndexedDB changes from any page or sync pass.
    useEffect(() => {
        async function syncTransactionsFromIDB() {
            try {
                const idbTransactions = await getAllTransactions();
                if (idbTransactions.length > 0) {
                    setTransactions(idbTransactions as unknown as Transaction[]);
                } else {
                    setTransactions(initialTransactions);
                }
            } catch {
                setTransactions(initialTransactions);
            }
        }

        void syncTransactionsFromIDB();
        return onTransactionsChange(() => {
            void syncTransactionsFromIDB();
        });
    }, [initialTransactions, setTransactions]);

    // When server data arrives, update both state and IndexedDB
    useEffect(() => {
        if (query.data && isOnline) {
            setTransactions(query.data);
            // Save to IndexedDB for offline access
            putAllTransactions(query.data as unknown as Record<string, unknown>[]).catch((err) =>
                console.error("[Workspace] Failed to cache transactions to IndexedDB:", err)
            );
        }
    }, [query.dataUpdatedAt, query.data, setTransactions, isOnline]);

    /* ── List mode ── */
    if (mode === "list") {
        return (
            <ExpenseList
                isRefreshing={query.isFetching}
                fallbackTransactions={activeTransactions}
            />
        );
    }

    /* ── Add mode ── */
    if (mode === "add") {
        return (
            <div className="space-y-3 sm:space-y-4">
                <ExpenseForm />
                <ExpenseList
                    isRefreshing={query.isFetching}
                    limit={5}
                    showFilters={false}
                    fallbackTransactions={activeTransactions}
                />
            </div>
        );
    }

    /* ── Dashboard mode ── */
    return (
        <div className="space-y-3 sm:space-y-4">
            {/* Syncing indicator */}
            {query.isFetching && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 animate-pulse">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Syncing…
                </div>
            )}

            {/* Offline data notice */}
            {!isOnline && (
                <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                    <CloudOff className="h-3 w-3" />
                    Showing cached data
                </div>
            )}

            <section aria-label="Lifetime balances" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-700 via-teal-700 to-cyan-800 p-4 text-white shadow-lg shadow-emerald-900/15 sm:rounded-3xl sm:p-6">
                <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-white/10" />
                <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-16 h-48 w-48 rounded-full border border-white/10" />
                <div className="relative">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                            <Landmark className="h-4 w-4" />
                        </div>
                        <div className="flex-1">
                            <p className="text-sm font-semibold tracking-wide">FlowTrack</p>
                            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/60">Personal cash account</p>
                        </div>
                        <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/80">PKR</span>
                    </div>
                    <p className="mt-5 text-xs font-medium text-white/70">Available balance</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatCurrency(summary.balance)}</p>
                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-3 sm:mt-6 sm:pt-4">
                        <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 sm:text-xs"><ArrowDownRight className="h-3.5 w-3.5" /> Lifetime in</p>
                            <p className="mt-1 truncate text-base font-semibold tabular-nums sm:text-xl">{formatCurrency(summary.totalIn)}</p>
                        </div>
                        <div className="min-w-0 border-l border-white/15 pl-3 sm:pl-5">
                            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-rose-100/80 sm:text-xs"><ArrowUpRight className="h-3.5 w-3.5" /> Lifetime out</p>
                            <p className="mt-1 truncate text-base font-semibold tabular-nums sm:text-xl">{formatCurrency(summary.totalOut)}</p>
                        </div>
                    </div>
                </div>
            </section>

            {accountBalances.length > 0 && (
                <section aria-label="Account balances" className="rounded-2xl border border-border/60 bg-card px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                        <WalletCards className="mr-1 h-4 w-4 text-primary" />
                        <h2 className="min-w-0 flex-1 text-sm font-semibold">Accounts</h2>
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={balancesVisible ? "Hide account balances" : "Show account balances"}
                            title={balancesVisible ? "Hide balances" : "Show balances"}
                            onClick={toggleBalances}
                        >
                            {balancesVisible ? <EyeOff /> : <Eye />}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-expanded={accountsOpen}
                            onClick={() => setAccountsOpen((open) => !open)}
                        >
                            {accountsOpen ? "Hide" : "Show"}
                            {accountsOpen ? <ChevronUp /> : <ChevronDown />}
                        </Button>
                    </div>
                    {accountsOpen && (
                        <div className="mt-1 border-t border-border/50">
                            <div className="divide-y divide-border/50">
                                {accountBalances.map(({ name, balance }) => (
                                    <div key={name} className="flex min-h-9 items-center gap-3 py-1.5 text-sm">
                                        <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                                        <span className="shrink-0 font-semibold tabular-nums">
                                            {balancesVisible ? formatCurrency(balance) : "••••••"}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="flex items-center justify-between border-t border-border/50 py-2 text-sm font-semibold">
                                <span>Total</span>
                                <span className="tabular-nums">{balancesVisible ? formatCurrency(totalAccountBalance) : "••••••"}</span>
                            </div>
                        </div>
                    )}
                </section>
            )}

            {/* Daily Summary */}
            <DailySummary todayIn={summary.todayIn} todayOut={summary.todayOut} />

            {/* Add Transaction Form */}
            <ExpenseForm />

            {/* Transaction List */}
            <ExpenseList
                isRefreshing={query.isFetching}
                fallbackTransactions={activeTransactions}
            />
        </div>
    );
}
