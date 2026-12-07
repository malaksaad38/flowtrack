"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderPen, Loader2, Pencil, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

async function fetchCategories(): Promise<string[]> {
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
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: async ({ from, to }: { from: string; to: string }) => {
      const response = await fetch("/api/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, to }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update category.");
      return { from, to: result.category as string };
    },
    onSuccess: async ({ from, to }) => {
      queryClient.setQueryData<string[]>(["categories"], (current = []) =>
        [...new Set(current.map((category) => category === from ? to : category))]
          .sort((a, b) => a.localeCompare(b))
      );
      await queryClient.invalidateQueries({ queryKey: ["transactions"] });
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
    mutation.mutate({ from: category, to: nextName });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FolderPen className="h-4 w-4 text-primary" />
          Categories
        </CardTitle>
        <CardDescription>Rename a category across all of its transactions.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Loading categories…</p>}
        {isError && <p className="text-sm text-destructive">Could not load categories. Try again later.</p>}
        {!isLoading && !isError && categories.length === 0 && (
          <p className="text-sm text-muted-foreground">Categories will appear here after you add transactions.</p>
        )}
        {categories.map((category) => (
          <div key={category} className="flex items-center gap-2 rounded-lg border border-border p-2">
            {editing === category ? (
              <>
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
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{category}</span>
                <Button size="sm" variant="ghost" onClick={() => beginEdit(category)}>
                  <Pencil className="mr-2 h-4 w-4" /> Edit
                </Button>
              </>
            )}
          </div>
        ))}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
