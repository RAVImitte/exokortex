import { LoaderCircle, LogOut, Monitor, Moon, Sun, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import type { Me } from "../api/types.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { scanView } from "../status.js";
import { useTheme, type ThemeChoice } from "../theme.js";
import { relativeTime } from "../time.js";
import { IconButton } from "../ui/Button.js";
import { Brand } from "./Brand.js";
import { navSections } from "./nav.js";

const nextTheme: Record<ThemeChoice, ThemeChoice> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const themeIcon = { system: Monitor, light: Sun, dark: Moon };

function ThemeToggle() {
  const { choice, setChoice } = useTheme();
  return (
    <IconButton
      icon={themeIcon[choice]}
      label={`Theme: ${choice}. Switch to ${nextTheme[choice]}`}
      size="sm"
      onClick={() => setChoice(nextTheme[choice])}
    />
  );
}

/** Always visible, so nobody has to wonder whether ExoKortex is working. */
function RailStatus() {
  const { data, scans, running } = useDashboard();
  if (!data || !scans) return null;
  if (running) {
    return (
      <Link to="/activity" className="rail-status">
        <LoaderCircle size={16} className="spinner" aria-hidden="true" />
        <span>
          <strong>Scanning now</strong>
          {scanView(running).text}
        </span>
      </Link>
    );
  }
  if (scans[0]?.error) {
    return (
      <Link to="/activity" className="rail-status rail-status-failed">
        <TriangleAlert size={16} aria-hidden="true" />
        <span>
          <strong>Last scan stopped</strong>
          See what went wrong
        </span>
      </Link>
    );
  }
  return (
    <div className="rail-status">
      <span>
        <strong>
          {data.lastScan ? `Scanned ${relativeTime(data.lastScan)}` : "Not scanned yet"}
        </strong>
        {data.nextScan ? `Next scan ${relativeTime(data.nextScan)}` : "No scan scheduled"}
      </span>
    </div>
  );
}

export function Sidebar({
  me,
  account,
  onSignOut,
}: {
  me?: Me;
  account?: ReactNode;
  onSignOut: () => void;
}) {
  const { data } = useDashboard();
  const pending = data?.pendingApprovals ?? 0;

  return (
    <div className="rail">
      <Brand />
      <nav aria-label="Main">
        {navSections.map((section) => (
          <ul key={section.label} aria-label={section.label}>
            {section.items.map(({ to, label, icon: Icon, badge }) => (
              <li key={to}>
                <NavLink to={to} className="rail-link">
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                  {badge && pending > 0 ? (
                    <span className="rail-count">
                      {pending}
                      <span className="sr-only"> waiting</span>
                    </span>
                  ) : null}
                </NavLink>
              </li>
            ))}
          </ul>
        ))}
      </nav>
      <div className="rail-end">
        <RailStatus />
        <div className="rail-account">
          {account}
          <span title={me?.email}>{me?.email ?? ""}</span>
          <div className="rail-tools">
            <ThemeToggle />
            <IconButton icon={LogOut} label="Sign out" size="sm" onClick={onSignOut} />
          </div>
        </div>
      </div>
    </div>
  );
}
