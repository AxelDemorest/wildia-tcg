"use client";

import { useState, useTransition } from "react";
import {
  CARD_IMAGE_AUTHOR_MAX_LENGTH,
  CARD_IMAGE_SOURCE_URL_MAX_LENGTH,
} from "@/lib/cards/wikimedia-credit";
import { setCardWikimediaCreditAction } from "@/server/actions/set-card-wikimedia-credit";

type Labels = {
  wikimedia: string;
  author: string;
  sourceUrl: string;
  save: string;
  saved: string;
  error: string;
};

type Props = {
  cardId: string;
  fromWikimedia: boolean;
  author: string | null;
  sourceUrl: string | null;
  labels: Labels;
};

/** Marks a card photo as Wikimedia Commons and stores author plus file page URL for the credit. */
export function CardWikimediaCreditForm({
  cardId,
  fromWikimedia,
  author,
  sourceUrl,
  labels,
}: Props) {
  const [checked, setChecked] = useState(fromWikimedia);
  const [name, setName] = useState(author ?? "");
  const [url, setUrl] = useState(sourceUrl ?? "");
  const [saved, setSaved] = useState({
    fromWikimedia,
    author: author ?? "",
    sourceUrl: sourceUrl ?? "",
  });
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();
  const dirty =
    checked !== saved.fromWikimedia ||
    (checked && (name.trim() !== saved.author.trim() || url.trim() !== saved.sourceUrl.trim()));
  const canSave = dirty && (!checked || (name.trim() !== "" && url.trim() !== ""));

  function save() {
    startTransition(async () => {
      const result = await setCardWikimediaCreditAction({
        cardId,
        fromWikimedia: checked,
        author: name,
        sourceUrl: url,
      });
      if (result.ok) {
        const nextAuthor = checked ? name.trim() : "";
        const nextUrl = checked ? url.trim() : "";
        setName(nextAuthor);
        setUrl(nextUrl);
        setSaved({ fromWikimedia: checked, author: nextAuthor, sourceUrl: nextUrl });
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
      <label className="flex items-center gap-2 text-sm text-admin-ink">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => {
            setChecked(event.target.checked);
            setStatus("idle");
          }}
        />
        {labels.wikimedia}
      </label>
      {checked && (
        <>
          <label className="flex flex-col gap-1 text-sm text-admin-ink">
            {labels.author}
            <input
              name="author"
              value={name}
              maxLength={CARD_IMAGE_AUTHOR_MAX_LENGTH}
              onChange={(event) => {
                setName(event.target.value);
                setStatus("idle");
              }}
              className="h-10 rounded-[8px] border border-admin-line-strong bg-white px-3"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-admin-ink">
            {labels.sourceUrl}
            <input
              name="sourceUrl"
              type="url"
              value={url}
              maxLength={CARD_IMAGE_SOURCE_URL_MAX_LENGTH}
              placeholder="https://commons.wikimedia.org/wiki/File:…"
              onChange={(event) => {
                setUrl(event.target.value);
                setStatus("idle");
              }}
              className="h-10 rounded-[8px] border border-admin-line-strong bg-white px-3"
            />
          </label>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="submit"
          className="h-8 cursor-pointer rounded-[8px] bg-brand px-3 font-semibold text-white disabled:cursor-default disabled:opacity-40"
          disabled={!canSave || pending}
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