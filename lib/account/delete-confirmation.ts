import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import type { AppLocale } from "@/i18n/routing";

/** The word a player types to confirm the deletion of their account, in the page's language. */
export const DELETE_CONFIRMATION_WORDS: Record<AppLocale, string> = {
  fr: "SUPPRIMER",
  en: "DELETE",
};

/** Whether `typed` is the page locale's confirmation word, ignoring spaces around it and case. */
export function isDeleteConfirmed(locale: string, typed: string | null): boolean {
  if (typed === null) return false;
  const word = DELETE_CONFIRMATION_WORDS[knownLocaleOrDefault(locale)];
  return typed.trim().toUpperCase() === word;
}
