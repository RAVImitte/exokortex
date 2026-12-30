import { Menu, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import type { Me } from "../api/types.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { useModal } from "../hooks/useModal.js";
import { ButtonLink, IconButton } from "../ui/Button.js";
import { Brand } from "./Brand.js";
import { Sidebar } from "./Sidebar.js";

export function MobileNav(props: { me?: Me; account?: ReactNode; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { data } = useDashboard();
  const pending = data?.pendingApprovals ?? 0;
  const ref = useModal(open, () => setOpen(false));

  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <header className="topbar">
        <IconButton
          icon={Menu}
          label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        />
        <Brand />
        {pending > 0 && pathname !== "/approvals" ? (
          <ButtonLink to="/approvals" variant="mark" size="sm">
            {pending} to review
          </ButtonLink>
        ) : null}
      </header>
      <dialog ref={ref} className="drawer" aria-label="Menu">
        <Sidebar {...props} />
        <IconButton
          className="drawer-close"
          icon={X}
          label="Close menu"
          onClick={() => setOpen(false)}
        />
      </dialog>
    </>
  );
}
