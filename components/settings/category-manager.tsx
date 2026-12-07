"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {FolderPen, Loader2, Pencil, Check, X, PlusCircleIcon, MinusCircleIcon} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface CategorySetting {
  name: string;
  isAccount: boolean;
}

async function fetchCategories(): Promise<CategorySetting[]> {
  const response = await fetch("/api/categories");
  if (!response.ok) throw new Error("Could not load categories.");
  return response.json();
}

export function CategoryManager() {
  const queryClient = useQueryClient();
  const { data: categories = [], isLoading, isError } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [newAccountName, setNewAccountName] = useState("");
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: async (change:
      | { action: "rename"; from: string; to: string }
      | { action: "toggle-account"; category: string }
      | { action: "create-account"; category: string }
    ) => {
      const response = await fetch("/api/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update category.");
      return { ...change, result };
    },
    onSuccess: async (mutationResult) => {
      queryClient.setQueryData<CategorySetting[]>(["categories"], (current = []) => {
        const updated = mutationResult.action === "rename"
          ? current.map((item) => item.name === mutationResult.from
              ? { ...item, name: mutationResult.result.category }
              : item)
          : mutationResult.action === "toggle-account"
            ? current.map((item) => item.name === mutationResult.category
                ? { ...item, isAccount: mutationResult.result.isAccount }
                : item)
            : [...current, { name: mutationResult.result.category, isAccount: true }];
        const unique = new Map<string, CategorySetting>();
        for (const item of updated) {
          const existing = unique.get(item.name);
          unique.set(item.name, {
            name: item.name,
            isAccount: item.isAccount || existing?.isAccount === true,
          });
        }
        return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
      });
      await queryClient.invalidateQueries({ queryKey: ["transactions"] });
      setNewAccountName("");
      setEditing(null);
      setError("");
    },
      onError: (cause: Error) => setError(cause.message),
  });

  function beginEdit(category: string) {
    setEditing(category);
    setName(category);
    setError("");
  }

  function save(category: string) {
    const nextName = name.trim().replace(/\s+/g, " ");
    if (!nextName) {
      setError("Enter a category name.");
      return;
    }
    if (nextName === category) {
      setEditing(null);
      return;
    }
    mutation.mutate({ action: "rename", from: category, to: nextName });
  }

  function addAccount() {
    const category = newAccountName.trim().replace(/\s+/g, " ");
    if (!category) {
      setError("Enter an account name.");
      return;
    }
    mutation.mutate({ action: "create-account", category });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FolderPen className="h-4 w-4 text-primary" />
          Categories
        </CardTitle>
        <CardDescription>Rename categories or turn one into a bank or e-wallet balance.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input
            aria-label="New account name"
            placeholder="Add an account, e.g. Bank or E-wallet"
            maxLength={60}
            value={newAccountName}
            onChange={(event) => setNewAccountName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addAccount();
              }
            }}
          />
          <Button variant="outline" disabled={mutation.isPending} onClick={addAccount}>
            Add account
          </Button>
        </div>
        {isLoading && <p className="text-sm text-muted-foreground">Loading categories…</p>}
        {isError && <p className="text-sm text-destructive">Could not load categories. Try again later.</p>}
        {!isLoading && !isError && categories.length === 0 && (
          <p className="text-sm text-muted-foreground">Categories will appear here after you add transactions.</p>
        )}
        {categories.map(({ name: category, isAccount }) => (
          <div key={category} className="flex flex-wrap  items-center gap-2 rounded-lg border border-border p-2">
            {editing === category ? (
              <div className={"flex w-full gap-2"}>
                <Input
                  aria-label={`Rename ${category}`}
                  autoFocus
                  maxLength={60}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") save(category);
                    if (event.key === "Escape") setEditing(null);
                  }}
                />
                <Button size="icon" aria-label="Save category" disabled={mutation.isPending} onClick={() => save(category)}>
                  {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                </Button>
                <Button size="icon" variant="ghost" aria-label="Cancel rename" onClick={() => setEditing(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{category}</span>
                {isAccount && <Badge variant="secondary">Added</Badge>}
                <Button
                  size="sm"
                  variant={isAccount ? "secondary" : "outline"}
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ action: "toggle-account", category })}
                >
                  {isAccount ? <MinusCircleIcon/> : <PlusCircleIcon/> }
                </Button>
                <Button size="sm"  onClick={() => beginEdit(category)}>
                  <Pencil  />
                </Button>
              </>
            )}
          </div>
        ))}
        {categories.some((item) => item.isAccount) && (
          <p className="pt-1 text-xs text-muted-foreground">
            For account categories, OUT adds a deposit to the account and IN records a withdrawal.
          </p>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
