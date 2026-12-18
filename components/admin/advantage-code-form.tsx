"use client";

import { useActionState, useId, useState } from "react";
import { SettingError } from "@/components/admin/setting-error";
import {
  ADVANTAGE_CARD_LIMIT,
  ADVANTAGE_CARD_QUANTITY,
  ADVANTAGE_CODE_MAX_LENGTH,
  ADVANTAGE_COIN_AMOUNT,
} from "@/lib/advantage/code";
import { createAdvantageCodeAction } from "@/server/actions/admin-advantage-codes";

type CardOption = { id: string; name: string };

type Line = { key: number; cardId: string; quantity: string };

type Labels = {
  title: string;
  help: string;
  code: string;
  codeHint: string;
  usage: string;
  usageSingle: string;
  usagePerPlayer: string;
  reward: string;
  rewardCoins: string;
  rewardCards: string;
  amount: string;
  amountUnit: string;
  card: string;
  quantity: string;
  addCard: string;
  removeCard: string;
  save: string;
  saved: string;
  duplicate: string;
  unknownCard: string;
  failed: string;
  codeInvalid: string;
  amountInvalid: string;
  cardsInvalid: string;
  noCards: string;
};

type Props = {
  cards: CardOption[];
  labels: Labels;
};

const fieldClass =
  "h-10 w-full rounded-[8px] border border-admin-line-strong bg-white px-3 text-admin-ink";

/**
 * The form that creates a Code avantage. The browser checks nothing (`noValidate`): the server
 * does. Fields stay controlled so a refusal keeps what was typed.
 */
export function AdvantageCodeForm({ cards, labels }: Props) {
  const [result, formAction, pending] = useActionState(createAdvantageCodeAction, null);
  const [code, setCode] = useState("");
  const [usage, setUsage] = useState("single");
  const [rewardKind, setRewardKind] = useState("coins");
  const [coinAmount, setCoinAmount] = useState("");
  const [lines, setLines] = useState<Line[]>([{ key: 1, cardId: "", quantity: "1" }]);
  const [nextKey, setNextKey] = useState(2);
  const codeId = useId();
  const amountId = useId();

  const [applied, setApplied] = useState<typeof result>(null);
  if (result?.ok && result !== applied) {
    setApplied(result);
    setCode("");
    setUsage("single");
    setRewardKind("coins");
    setCoinAmount("");
    setLines([{ key: 1, cardId: "", quantity: "1" }]);
  }

  const fields = result?.ok === false && result.error === "invalid" ? result.fields : null;
  const formError =
    result?.ok === false && result.error !== "invalid"
      ? result.error === "duplicate"
        ? labels.duplicate
        : result.error === "unknown_card"
          ? labels.unknownCard
          : labels.failed
      : null;

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  const chosen = new Set(lines.map((line) => line.cardId).filter(Boolean));

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-admin-line bg-white p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg/6 font-semibold text-admin-ink">{labels.title}</h2>
        <p className="text-[13px]/[18px] text-admin-muted">{labels.help}</p>
      </div>
      <form action={formAction} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={codeId} className="font-semibold text-admin-ink">
            {labels.code}
          </label>
          <input
            id={codeId}
            name="code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            maxLength={ADVANTAGE_CODE_MAX_LENGTH}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={fields?.code ? true : undefined}
            className={`${fieldClass} uppercase`}
          />
          {fields?.code && <SettingError>{labels.codeInvalid}</SettingError>}
          {formError === labels.duplicate && <SettingError>{labels.duplicate}</SettingError>}
          <p className="text-[13px]/[18px] text-admin-muted">{labels.codeHint}</p>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="font-semibold text-admin-ink">{labels.usage}</legend>
          <label className="flex items-center gap-2 text-admin-ink">
            <input
              type="radio"
              name="usage"
              value="single"
              checked={usage === "single"}
              onChange={() => setUsage("single")}
            />
            {labels.usageSingle}
          </label>
          <label className="flex items-center gap-2 text-admin-ink">
            <input
              type="radio"
              name="usage"
              value="per_player"
              checked={usage === "per_player"}
              onChange={() => setUsage("per_player")}
            />
            {labels.usagePerPlayer}
          </label>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="font-semibold text-admin-ink">{labels.reward}</legend>
          <label className="flex items-center gap-2 text-admin-ink">
            <input
              type="radio"
              name="rewardKind"
              value="coins"
              checked={rewardKind === "coins"}
              onChange={() => setRewardKind("coins")}
            />
            {labels.rewardCoins}
          </label>
          <label className="flex items-center gap-2 text-admin-ink">
            <input
              type="radio"
              name="rewardKind"
              value="cards"
              checked={rewardKind === "cards"}
              onChange={() => setRewardKind("cards")}
            />
            {labels.rewardCards}
          </label>
        </fieldset>

        {rewardKind === "coins" ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={amountId} className="font-semibold text-admin-ink">
              {labels.amount}
            </label>
            <div className="flex items-center gap-2">
              <input
                id={amountId}
                name="coinAmount"
                inputMode="numeric"
                value={coinAmount}
                onChange={(event) => setCoinAmount(event.target.value)}
                aria-invalid={fields?.coinAmount ? true : undefined}
                className={`${fieldClass} max-w-[200px] tabular-nums`}
              />
              <span className="text-admin-muted">{labels.amountUnit}</span>
            </div>
            {fields?.coinAmount && <SettingError>{labels.amountInvalid}</SettingError>}
            <p className="text-[13px]/[18px] text-admin-muted">
              {ADVANTAGE_COIN_AMOUNT.min}–{ADVANTAGE_COIN_AMOUNT.max}
            </p>
          </div>
        ) : cards.length === 0 ? (
          <p className="text-[13px]/[18px] text-admin-muted">{labels.noCards}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {lines.map((line, index) => (
              <div key={line.key} className="flex flex-wrap items-end gap-2">
                <label className="flex min-w-[220px] flex-1 flex-col gap-1.5 font-semibold text-admin-ink">
                  {labels.card}
                  <select
                    name="cardId"
                    value={line.cardId}
                    onChange={(event) => updateLine(line.key, { cardId: event.target.value })}
                    className={fieldClass}
                  >
                    <option value="">{labels.card}</option>
                    {cards
                      .filter((card) => card.id === line.cardId || !chosen.has(card.id))
                      .map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="flex w-28 flex-col gap-1.5 font-semibold text-admin-ink">
                  {labels.quantity}
                  <input
                    name="quantity"
                    inputMode="numeric"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                    className={`${fieldClass} tabular-nums`}
                  />
                </label>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                    className="h-10 cursor-pointer px-2 text-admin-muted"
                  >
                    {labels.removeCard}
                    <span className="sr-only"> {index + 1}</span>
                  </button>
                )}
              </div>
            ))}
            {fields?.cards && <SettingError>{labels.cardsInvalid}</SettingError>}
            {formError === labels.unknownCard && <SettingError>{labels.unknownCard}</SettingError>}
            {lines.length < ADVANTAGE_CARD_LIMIT && lines.length < cards.length && (
              <button
                type="button"
                onClick={() => {
                  setLines((current) => [
                    ...current,
                    { key: nextKey, cardId: "", quantity: String(ADVANTAGE_CARD_QUANTITY.min) },
                  ]);
                  setNextKey((key) => key + 1);
                }}
                className="self-start cursor-pointer text-sm font-semibold text-brand-strong"
              >
                {labels.addCard}
              </button>
            )}
          </div>
        )}

        {formError && formError !== labels.duplicate && formError !== labels.unknownCard && (
          <SettingError>{formError}</SettingError>
        )}

        <div className="flex items-center justify-end gap-3">
          <p role="status" className="text-[13px]/[18px] font-medium text-brand-strong">
            {result?.ok ? labels.saved : null}
          </p>
          <button
            type="submit"
            disabled={pending || (rewardKind === "cards" && cards.length === 0)}
            className="h-10 cursor-pointer rounded-[8px] bg-brand px-4 font-semibold text-white disabled:cursor-default"
          >
            {labels.save}
          </button>
        </div>
      </form>
    </section>
  );
}
