"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { usePlayerRefresh } from "@/components/layout/player-session";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { ShowcaseEditor } from "@/components/profile/showcase-editor";
import type { CatalogCard } from "@/lib/cards/types";
import { SHOWCASE_SLOT_COUNT, type ShowcaseSlotView } from "@/lib/profiles/showcase";
import { saveProfileSettings, type ProfileActionState } from "@/server/actions/profile";

type Props = {
  locale: string;
  displayName: string | null;
  bio: string | null;
  isPublic: boolean;
  muteAmbiance: boolean;
  showcaseSlots: (string | null)[];
  showcaseViews: ShowcaseSlotView[];
  ownedCards: CatalogCard[];
};

const profileInitial: ProfileActionState = { ok: false };

export function ProfileSettingsForm({
  locale,
  displayName,
  bio,
  isPublic,
  muteAmbiance,
  showcaseSlots,
  showcaseViews,
  ownedCards,
}: Props) {
  const t = useTranslations("Profile");
  const { refreshProfileSettings } = usePlayerRefresh();
  const [profileState, profileAction, profilePending] = useActionState(
    async (previous: ProfileActionState, formData: FormData) => {
      const next = await saveProfileSettings(previous, formData);
      // The header and the ambiance are read by the browser: they follow what the action saved
      // (the profile is saved even when the showcase then fails).
      if (next.ok || next.message === "showcase_failed") await refreshProfileSettings();
      return next;
    },
    profileInitial,
  );

  // React resets a form after its action and a <select> never takes a new default value after
  // mount, so the showcase would fall back to its page-load value. Submitting through a
  // transition skips that reset; `action` stays for the no-JavaScript case.
  function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => profileAction(formData));
  }

  return (
    <Surface className="p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-white/85">{t("showcaseTitle")}</p>
          <p className="text-xs text-muted">{t("showcaseHint")}</p>
        </div>
        <ShowcaseEditor locale={locale} slots={showcaseViews} ownedCards={ownedCards} />
      </div>
      <form action={profileAction} onSubmit={submitProfile} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <div>
          <label htmlFor="displayName" className="block text-sm font-medium text-white/85">
            {t("displayName")}
          </label>
          <input
            id="displayName"
            name="displayName"
            defaultValue={displayName ?? ""}
            maxLength={40}
            className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm text-white focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>
        <div>
          <label htmlFor="bio" className="block text-sm font-medium text-white/85">
            {t("bio")}
          </label>
          <textarea
            id="bio"
            name="bio"
            defaultValue={bio ?? ""}
            maxLength={500}
            rows={4}
            className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm text-white focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>
        {Array.from({ length: SHOWCASE_SLOT_COUNT }, (_, index) => (
          <input
            key={`${index}-${showcaseSlots[index] ?? ""}`}
            type="hidden"
            name={`showcaseSlot${index + 1}`}
            defaultValue={showcaseSlots[index] ?? ""}
          />
        ))}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isPublic"
            value="true"
            defaultChecked={isPublic}
            className="size-4 rounded border-border accent-[var(--brand)]"
          />
          {t("isPublic")}
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="muteAmbiance"
            value="true"
            defaultChecked={muteAmbiance}
            className="mt-0.5 size-4 rounded border-border accent-[var(--brand)]"
          />
          <span>
            {t("muteAmbiance")}
            <span className="mt-0.5 block text-xs text-muted">{t("muteAmbianceHint")}</span>
          </span>
        </label>
        {profileState.message && !profileState.ok && (
          <p className="text-sm text-red-300" role="alert">
            {t(`error.${profileState.message}`)}
          </p>
        )}
        {profileState.ok && <p className="text-sm text-secondary">{t("saved")}</p>}
        <Button type="submit" disabled={profilePending}>
          {profilePending ? t("saving") : t("save")}
        </Button>
      </form>
    </Surface>
  );
}
