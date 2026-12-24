import { cn } from "@/lib/utils";

/**
 * What the member wrote. The backend turns their Markdown into a short list of
 * safe tags, so this only gives those tags the console's look. Each paragraph
 * takes its own direction, and code is always left to right.
 */
export function ProjectText({ html, className }: { html: string; className?: string }) {
  return (
    <div
      dir="auto"
      className={cn(
        "max-w-[75ch] text-[16px] leading-[1.8] wrap-anywhere [&>*+*]:mt-4",
        "[&_:is(h1,h2,h3,h4,h5,h6)]:font-extrabold [&_:is(h1,h2)]:text-[21px] [&_:is(h3,h4,h5,h6)]:text-[17px] [&_:is(h1,h2,h3)]:mt-7",
        "[&_a]:text-blue [&_a]:underline [&_a]:underline-offset-4",
        "[&_ul]:list-disc [&_ol]:list-decimal [&_:is(ul,ol)]:ps-6 [&_li+li]:mt-1.5",
        "[&_code]:bg-surface-2 [&_code]:rounded-[6px] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[14px]",
        "[&_pre]:bg-surface-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:p-4 [&_pre]:text-start [&_pre]:leading-relaxed [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:[overflow-wrap:normal]",
        "[&_blockquote]:border-line-strong [&_blockquote]:text-ink-2 [&_blockquote]:border-s-[3px] [&_blockquote]:ps-4",
        "[&_table]:block [&_table]:overflow-x-auto [&_:is(td,th)]:border-line [&_:is(td,th)]:border [&_:is(td,th)]:px-3 [&_:is(td,th)]:py-2 [&_:is(td,th)]:text-start",
        "[&_hr]:border-line",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
