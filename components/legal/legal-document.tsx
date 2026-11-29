import type { ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/surface";
import { BINDING_LOCALE, type LegalDocument as LegalDocumentData } from "@/lib/legal/documents";

type Props = {
  document: LegalDocumentData;
  locale: string;
  /** Rendered after the body, inside the same panel: a document's dynamic part. */
  children?: ReactNode;
};

// The title is the page's only h1: a Markdown `#` heading is rendered as an h2.
const components: Components = {
  h1: ({ children }) => (
    <h2 className="mt-8 text-xl font-bold text-foreground first:mt-0">{children}</h2>
  ),
  h2: ({ children }) => (
    <h2 className="mt-8 text-xl font-bold text-foreground first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="mt-6 text-lg font-semibold text-foreground">{children}</h3>,
  p: ({ children }) => <p className="mt-3 leading-relaxed text-white/85">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-2 pl-6 text-white/85">{children}</ul>,
  ol: ({ children }) => (
    <ol className="mt-3 list-decimal space-y-2 pl-6 text-white/85">{children}</ol>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      className="font-medium text-secondary underline underline-offset-2 hover:text-white"
    >
      {children}
    </a>
  ),
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  code: ({ children }) => (
    <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm">{children}</code>
  ),
};

/** A static legal document: title, effective date, a translation notice when not binding, then the body and the children. */
export async function LegalDocument({ document, locale, children }: Props) {
  const t = await getTranslations("Legal");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <PageHeader
        title={document.title}
        subtitle={t("effectiveDate", { date: document.effectiveDate })}
      />
      {locale !== BINDING_LOCALE && (
        <p
          role="note"
          className="rounded-md border border-border bg-white/[0.03] p-4 text-sm text-muted"
        >
          {t("bindingNotice")}
        </p>
      )}
      <Surface className="p-5 sm:p-8">
        <Markdown components={components}>{document.body}</Markdown>
        {children}
      </Surface>
    </div>
  );
}
