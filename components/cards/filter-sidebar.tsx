"use client";

import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";

/** A collapsible filter group: a chevron, a title, then one row per option. */
export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1.5 text-sm font-semibold text-white outline-none [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon className="size-3.5 shrink-0 text-white/70 transition-transform -rotate-90 group-open:rotate-0" />
        {title}
      </summary>
      <ul className="mt-0.5 flex flex-col">{children}</ul>
    </details>
  );
}

type RowProps = {
  active: boolean;
  onClick: () => void;
  label: string;
  /** A colour mark in front of the label, such as a rarity diamond. */
  marker?: ReactNode;
  count?: number;
};

/** One option of a filter group: label, optional mark, optional count on the right. */
export function FilterRow({ active, onClick, label, marker, count }: RowProps) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`flex w-full items-center gap-2.5 rounded-md px-1 py-1.5 text-left text-sm transition-colors ${
          active ? "font-medium text-white" : "text-white/75 hover:bg-white/[0.04] hover:text-white"
        }`}
      >
        {marker}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {count !== undefined && (
          <span className="shrink-0 tabular-nums text-muted">{count}</span>
        )}
      </button>
    </li>
  );
}
