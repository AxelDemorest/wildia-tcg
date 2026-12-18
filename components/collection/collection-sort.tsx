"use client";

import { usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { FilterGroup, FilterRow } from "@/components/cards/filter-sidebar";
import type { CollectionSortOption } from "@/lib/inventory/collection";

const SORTS: CollectionSortOption[] = ["rarity", "name", "quantity"];

/** How the binder is ordered, as a filter group under the rarity list. */
export function CollectionSort() {
  const t = useTranslations("Collection");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = (searchParams.get("sort") as CollectionSortOption | null) ?? "rarity";

  function setSort(value: CollectionSortOption) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    if (value === "rarity") params.delete("sort");
    else params.set("sort", value);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <FilterGroup title={t("sortLabel")}>
      {SORTS.map((sort) => (
        <FilterRow
          key={sort}
          active={current === sort}
          onClick={() => setSort(sort)}
          label={t(`sort.${sort}`)}
        />
      ))}
    </FilterGroup>
  );
}
