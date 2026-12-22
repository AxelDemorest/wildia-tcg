"use client";

import { useActionState, useId, useState } from "react";
import { AdminCheckIcon } from "@/components/admin/admin-icons";
import { SettingError } from "@/components/admin/setting-error";
import type { PalierField } from "@/lib/admin/palier-values";
import type { FarmPalier } from "@/lib/economy/farm-paliers";
import { savePalier } from "@/server/actions/admin-settings";

type Labels = {
  threshold: string;
  factor: string;
  nameFr: string;
  nameEn: string;
  save: string;
  saved: string;
  failed: string;
  outOfRange: string;
  tooPrecise: string;
};

type Props = {
  palier: FarmPalier;
  title: string;
  labels: Labels;
};

function draftOf(palier: FarmPalier) {
  return {
    threshold: String(palier.thresholdCoinsPerHour),
    factor: String(palier.factor),
    nameFr: palier.nameFr,
    nameEn: palier.nameEn,
  };
}

const FORM_FIELD: Record<PalierField, keyof ReturnType<typeof draftOf>> = {
  threshold_coins_per_hour: "threshold",
  factor: "factor",
  name_fr: "nameFr",
  name_en: "nameEn",
};

export function PalierSettingsCard({ palier, title, labels }: Props) {
  const [result, formAction, pending] = useActionState(savePalier, null);
  const id = useId();
  const [draft, setDraft] = useState(() => draftOf(palier));
  const [resultShown, setResultShown] = useState(false);
  const [rendered, setRendered] = useState({ palier, result });
  const valuesChanged =
    rendered.palier.thresholdCoinsPerHour !== palier.thresholdCoinsPerHour ||
    rendered.palier.factor !== palier.factor ||
    rendered.palier.nameFr !== palier.nameFr ||
    rendered.palier.nameEn !== palier.nameEn;
  if (valuesChanged || rendered.result !== result) {
    setRendered({ palier, result });
    if (valuesChanged) setDraft(draftOf(palier));
    setResultShown(rendered.result !== result);
  }

  const refusedField = resultShown && result?.ok === false ? result.field : undefined;
  const fieldError =
    refusedField && result?.ok === false
      ? result.error === "too_precise"
        ? labels.tooPrecise
        : labels.outOfRange
      : null;
  const cardError = resultShown && result?.ok === false && !refusedField ? labels.failed : null;

  const titleId = `${id}-title`;

  function field(
    palierField: PalierField,
    label: string,
    input: {
      name: string;
      type: "number" | "text";
      value: string;
      min?: number;
      max?: number;
      step?: number;
      maxLength?: number;
    },
  ) {
    const inputId = `${id}-${input.name}`;
    const errorId = `${inputId}-error`;
    const error = refusedField === palierField ? fieldError : null;
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="font-semibold text-admin-ink">
          {label}
        </label>
        <input
          id={inputId}
          type={input.type}
          name={input.name}
          value={input.value}
          onChange={(event) => {
            setDraft({ ...draft, [FORM_FIELD[palierField]]: event.target.value });
            setResultShown(false);
          }}
          min={input.min}
          max={input.max}
          step={input.step}
          maxLength={input.maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`h-10 rounded-[8px] border bg-white px-3 text-admin-ink ${
            input.type === "number" ? "tabular-nums" : ""
          } ${error ? "border-admin-danger" : "border-admin-line-strong"}`}
        />
        {error && <SettingError id={errorId}>{error}</SettingError>}
      </div>
    );
  }

  return (
    <article
      aria-labelledby={titleId}
      className="@container flex flex-[1_1_360px] flex-col rounded-xl border border-admin-line bg-white p-6"
    >
      <form action={formAction} noValidate className="flex flex-1 flex-col gap-4">
        <input type="hidden" name="id" value={palier.id} />
        <h3 id={titleId} className="text-lg/6 font-semibold text-admin-ink">
          {title}
        </h3>
        {field("threshold_coins_per_hour", labels.threshold, {
          name: "threshold",
          type: "number",
          value: draft.threshold,
          min: 1,
          step: 1,
        })}
        {field("factor", labels.factor, {
          name: "factor",
          type: "number",
          value: draft.factor,
          min: 0,
          max: 1,
          step: 0.01,
        })}
        {field("name_fr", labels.nameFr, {
          name: "nameFr",
          type: "text",
          value: draft.nameFr,
          maxLength: 40,
        })}
        {field("name_en", labels.nameEn, {
          name: "nameEn",
          type: "text",
          value: draft.nameEn,
          maxLength: 40,
        })}
        {cardError && <SettingError>{cardError}</SettingError>}
        <div className="mt-auto flex items-center justify-end gap-3 border-t border-admin-neutral-soft pt-4">
          <p
            role="status"
            className="flex items-center gap-1.5 text-[13px]/[18px] font-medium text-brand-strong"
          >
            {resultShown && result?.ok && (
              <>
                <AdminCheckIcon className="size-4" />
                {labels.saved}
              </>
            )}
          </p>
          <button
            type="submit"
            disabled={pending}
            className="h-10 cursor-pointer rounded-[8px] bg-brand px-4 font-semibold text-white disabled:cursor-default"
          >
            {labels.save}
          </button>
        </div>
      </form>
    </article>
  );
}
