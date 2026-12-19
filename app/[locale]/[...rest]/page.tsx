import { notFound } from "next/navigation";

/** Any path under a locale that matches no route renders the locale's 404. */
export default function UnknownPage() {
  notFound();
}
