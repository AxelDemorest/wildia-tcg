"use client";

import { useActionState } from "react";
import { SettingError } from "@/components/admin/setting-error";
import { setAdvantageCodeActiveAction } from "@/server/actions/admin-advantage-codes";

type Props = {
  id: string;
  active: boolean;
  activate: string;
  deactivate: string;
  failed: string;
};

/** Turns one Code avantage on or off. The browser sends only the id and the next state. */
export function AdvantageCodeActiveButton({ id, active, activate, deactivate, failed }: Props) {
  const [result, formAction, pending] = useActionState(setAdvantageCodeActiveAction, null);

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <button
        type="submit"
        disabled={pending}
        className="h-9 cursor-pointer rounded-[8px] border border-admin-line-strong bg-white px-3 text-sm font-semibold text-admin-ink disabled:cursor-default"
      >
        {active ? deactivate : activate}
      </button>
      {result?.ok === false && <SettingError>{failed}</SettingError>}
    </form>
  );
}
