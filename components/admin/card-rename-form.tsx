"use client";

import { useState, useTransition } from "react";
import { CARD_NAME_MAX_LENGTH } from "@/lib/admin/rename-card";
import { renameCardAction } from "@/server/actions/rename-card";

type Labels = {
  nameFr: string;
  nameEn: string;
  save: string;
  saved: string;
  error: string;
};

type Props = {
  cardId: string;
  nameFr: string;
  nameEn: string;
  labels: Labels;
};

/** Renames the card in French and in English. */
export function CardRenameForm({ cardId, nameFr, nameEn, labels }: Props) {
  const [fr, setFr] = useState(nameFr);
  const [en, setEn] = useState(nameEn);
  const [saved, setSaved] = useState({ nameFr, nameEn });
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();
  const dirty = fr.trim() !== saved.nameFr || en.trim() !== saved.nameEn;

  function save() {
    startTransition(async () => {
      const result = await renameCardAction({ cardId, nameFr: fr, nameEn: en });
      if (result.ok) {
        const next = { nameFr: fr.trim(), nameEn: en.trim() };
        setFr(next.nameFr);
        setEn(next.nameEn);
        setSaved(next);
        setStatus("saved");
      } else {
        setStatus("error");
      }
    });
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm text-admin-ink">
          {labels.nameFr}
          <input
            name="nameFr"
            value={fr}
            maxLength={CARD_NAME_MAX_LENGTH}
            onChange={(event) => {
              setFr(event.target.value);
              setStatus("idle");
            }}
            className="h-10 rounded-[8px] border border-admin-line-strong bg-white px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-admin-ink">
          {labels.nameEn}
          <input
            name="nameEn"
            value={en}
            maxLength={CARD_NAME_MAX_LENGTH}
            onChange={(event) => {
              setEn(event.target.value);
              setStatus("idle");
            }}
            className="h-10 rounded-[8px] border border-admin-line-strong bg-white px-3"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="submit"
          className="h-8 cursor-pointer rounded-[8px] bg-brand px-3 font-semibold text-white disabled:cursor-default disabled:opacity-40"
          disabled={!dirty || pending || fr.trim() === "" || en.trim() === ""}
        >
          {labels.save}
        </button>
        <p role="status" className="font-medium text-brand-strong">
          {status === "saved" && labels.saved}
        </p>
        {status === "error" && (
          <p role="alert" className="font-medium text-admin-danger">
            {labels.error}
          </p>
        )}
      </div>
    </form>
  );
}
