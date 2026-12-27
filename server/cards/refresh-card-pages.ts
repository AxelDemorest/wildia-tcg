import { refresh, revalidatePath } from "next/cache";
import { cardPagePaths, catalogPagePaths } from "@/lib/cards/card-page-paths";

/**
 * Drops the cached pages that show a card (its own page and the catalogue grid), then refreshes
 * the admin page that triggered the change.
 */
export function refreshCardPages(slug: string): void {
  for (const path of [...cardPagePaths(slug), ...catalogPagePaths()]) revalidatePath(path);
  refresh();
}
