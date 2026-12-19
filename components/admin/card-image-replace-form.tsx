"use client";

import { useState, useTransition } from "react";
import { replaceCardImageAction } from "@/server/actions/replace-card-image";

type Labels = {
  file: string;
  replace: string;
  replaced: string;
  error: string;
  invalidType: string;
  tooLarge: string;
};

type Props = {
  cardId: string;
  labels: Labels;
};

/** Uploads a new photo; the server converts it to WebP and drops the previous Storage object. */
export function CardImageReplaceForm({ cardId, labels }: Props) {
  const [status, setStatus] = useState<
    "idle" | "replaced" | "error" | "invalid_type" | "too_large"
  >("idle");
  const [pending, startTransition] = useTransition();
  const [fileName, setFileName] = useState("");

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        data.set("cardId", cardId);
        startTransition(async () => {
          const result = await replaceCardImageAction(data);
          if (result.ok) {
            setStatus("replaced");
            setFileName("");
            form.reset();
          } else if (result.error === "invalid_type") {
            setStatus("invalid_type");
          } else if (result.error === "too_large") {
            setStatus("too_large");
          } else {
            setStatus("error");
          }
        });
      }}
    >
      <label className="flex flex-col gap-1 text-sm text-admin-ink">
        {labels.file}
        <input
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(event) => {
            setFileName(event.target.files?.[0]?.name ?? "");
            setStatus("idle");
          }}
          className="text-sm file:mr-3 file:h-8 file:cursor-pointer file:rounded-[8px] file:border-0 file:bg-admin-neutral-soft file:px-3 file:font-semibold"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="submit"
          className="h-8 cursor-pointer rounded-[8px] bg-brand px-3 font-semibold text-white disabled:cursor-default disabled:opacity-40"
          disabled={!fileName || pending}
        >
          {labels.replace}
        </button>
        <p role="status" className="font-medium text-brand-strong">
          {status === "replaced" && labels.replaced}
        </p>
        {status === "invalid_type" && (
          <p role="alert" className="font-medium text-admin-danger">
            {labels.invalidType}
          </p>
        )}
        {status === "too_large" && (
          <p role="alert" className="font-medium text-admin-danger">
            {labels.tooLarge}
          </p>
        )}
        {status === "error" && (
          <p role="alert" className="font-medium text-admin-danger">
            {labels.error}
          </p>
        )}
      </div>
    </form>
  );
}
