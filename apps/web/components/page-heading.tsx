import type { ReactNode } from "react";
import { eyebrow, pageTitle } from "@/lib/ui";

type PageHeadingProps = {
  eyebrowText?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  mono?: boolean;
};

export function PageHeading({ eyebrowText, title, description, actions, mono = false }: PageHeadingProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        {eyebrowText && <p className={`m-0 ${eyebrow}`}>{eyebrowText}</p>}
        <h1 className={mono ? "m-0 font-mono text-[28px] font-medium break-all" : pageTitle}>{title}</h1>
        {description && <p className="m-0 text-[15px] leading-relaxed text-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-end gap-2">{actions}</div>}
    </div>
  );
}
