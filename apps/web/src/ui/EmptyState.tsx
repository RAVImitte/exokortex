import type { ReactNode } from "react";
import { BlankFrame } from "./Film.js";

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-film" aria-hidden="true">
        <div className="strip-film">
          <BlankFrame />
          <BlankFrame />
          <BlankFrame />
          <BlankFrame />
          <BlankFrame />
          <BlankFrame />
        </div>
      </div>
      <div className="empty-body">
        <h2>{title}</h2>
        {children ? <p>{children}</p> : null}
        {action ? <div className="cluster">{action}</div> : null}
      </div>
    </div>
  );
}
