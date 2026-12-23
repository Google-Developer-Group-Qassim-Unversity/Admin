import { PageTitle } from "@/components/page-title";

/**
 * The head of every top-level page: its title, one line saying what the page is
 * for, and its main action at the end. On wide screens the title moves to the
 * top bar (`PageTitle`) and the rest is one row under it.
 */
export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  /** One line under the title, or a control that narrows the page (the events stages). */
  description?: React.ReactNode;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:gap-x-6">
      <PageTitle title={title} back={back} className="min-w-min flex-1" />
      {description ? (
        <div className="text-ink-2 max-w-[80ch] min-w-0 text-[15px] leading-relaxed text-pretty max-lg:order-1 max-lg:w-full lg:flex-1">
          {description}
        </div>
      ) : null}
      {children ? (
        // One action sits beside the title; several take a row of their own on a phone.
        <div className="ms-auto flex max-w-full min-w-0 flex-wrap items-center gap-2 max-sm:has-[>:nth-child(2)]:order-2 max-sm:has-[>:nth-child(2)]:w-full max-sm:has-[>:nth-child(2)]:*:flex-1">
          {children}
        </div>
      ) : null}
    </header>
  );
}
