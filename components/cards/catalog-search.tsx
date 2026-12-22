"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { SearchIcon } from "@/components/ui/icons";
import { parseCatalogSearchTerm } from "@/lib/cards/catalog-browse";

const SEARCH_DEBOUNCE_MS = 200;

type Props = {
  term: string;
  label: string;
  placeholder: string;
};

/** Catalogue search: the term follows each typed character and lives in the URL (`?q=`). */
export function CatalogSearch({ term, label, placeholder }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(term);
  const [shown, setShown] = useState(term);
  if (shown !== term) {
    const typed = parseCatalogSearchTerm(value);
    setShown(term);
    // Back/forward updates the field. Typing ahead of the URL keeps what was typed.
    if (typed === shown) setValue(term);
  }

  useEffect(() => {
    const next = parseCatalogSearchTerm(value);
    if (next === term) return;

    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("page");
      if (next === "") params.delete("q");
      else params.set("q", next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [value, term, pathname, router, searchParams]);

  return (
    <div role="search" className="mx-auto w-full max-w-xl">
      <label htmlFor="catalog-search" className="sr-only">
        {label}
      </label>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          id="catalog-search"
          type="search"
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="h-11 w-full rounded-lg bg-white/[0.04] py-2.5 pr-3 pl-10 text-sm text-white placeholder:text-muted ring-1 ring-inset ring-border focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
      </div>
    </div>
  );
}
