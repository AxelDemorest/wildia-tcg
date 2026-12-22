import { refresh, revalidatePath } from "next/cache";
import { cardPagePaths } from "@/lib/cards/card-page-paths";

/** Drops the cached pages of a card, then refreshes the admin page that triggered the change. */
export function refreshCardPages(slug: string): void {
  for (const path of cardPagePaths(slug)) revalidatePath(path);
  refresh();
}
