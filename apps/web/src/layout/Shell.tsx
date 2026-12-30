import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import type { Me } from "../api/types.js";
import { DashboardProvider } from "../hooks/useDashboard.js";
import { MobileNav } from "./MobileNav.js";
import { Sidebar } from "./Sidebar.js";

export function Shell({
  me,
  children,
  account,
  onSignOut,
}: {
  me?: Me;
  children: ReactNode;
  account?: ReactNode;
  onSignOut?: () => void;
}) {
  const navigate = useNavigate();
  const signOut =
    onSignOut ??
    (() => {
      void api("/api/logout", { method: "POST" }).then(() => navigate(0));
    });

  return (
    <DashboardProvider>
      <div className="app">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <div className="rail-slot">
          <Sidebar me={me} account={account} onSignOut={signOut} />
        </div>
        <MobileNav me={me} account={account} onSignOut={signOut} />
        <main id="main" className="page" tabIndex={-1}>
          {children}
        </main>
      </div>
    </DashboardProvider>
  );
}
