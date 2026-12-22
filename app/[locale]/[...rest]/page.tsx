import { notFound } from "next/navigation";

/**
 * Any path under a locale that matches no route renders the locale's 404. The metadata raises it
 * too: the browser takes the page's title from the metadata, which would otherwise be the layout's.
 */
export function generateMetadata(): never {
  notFound();
}

export default function UnknownPage() {
  notFound();
}
