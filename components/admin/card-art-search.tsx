"use client";

import Form from "next/form";
import { useState } from "react";
import { AdminSearchIcon } from "@/components/admin/admin-icons";

type Props = {
  action: string;
  term: string;
  label: string;
  submitLabel: string;
};

/** Centred search of the illustrations page: a GET form, so the term lives in the URL (`?q=`). */
export function CardArtSearch({ action, term, label, submitLabel }: Props) {
  const [value, setValue] = useState(term);
  const [shown, setShown] = useState(term);
  if (shown !== term) {
    setShown(term);
    setValue(term);
  }

  return (
    <Form
      action={action}
      role="search"
      className="mx-auto flex w-full max-w-[560px] items-center gap-2"
    >
      <label htmlFor="card-art-search" className="sr-only">
        {label}
      </label>
      <div className="relative min-w-0 flex-1">
        <AdminSearchIcon className="pointer-events-none absolute top-3.5 left-3 size-4 text-admin-muted lg:top-3" />
        <input
          id="card-art-search"
          type="search"
          name="q"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={label}
          className="h-11 w-full rounded-[8px] border border-admin-line-strong bg-white pr-3 pl-9 text-admin-ink lg:h-10"
        />
      </div>
      <button
        type="submit"
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-brand font-semibold text-white lg:h-10 lg:w-auto lg:px-4"
      >
        <AdminSearchIcon className="size-[18px] lg:hidden" />
        <span className="max-lg:sr-only">{submitLabel}</span>
      </button>
    </Form>
  );
}
