import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { api, messageOf } from "../api/client.js";
import type { DashboardSnapshot, ScanRow } from "../api/types.js";
import { scanView } from "../status.js";
import { useToast } from "../ui/Toast.js";

const POLL_MS = 4000;

interface DashboardState {
  data: DashboardSnapshot | null;
  scans: ScanRow[] | null;
  running: ScanRow | null;
  error: string;
  refresh: () => Promise<void>;
  startScan: () => Promise<void>;
  starting: boolean;
}

const DashboardContext = createContext<DashboardState | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [scans, setScans] = useState<ScanRow[] | null>(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const { pathname } = useLocation();
  const toast = useToast();
  const wasRunning = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const [snapshot, recent] = await Promise.all([
        api<DashboardSnapshot>("/api/dashboard"),
        api<{ scans: ScanRow[] }>("/api/scans"),
      ]);
      setData(snapshot);
      setScans(recent.scans);
      setError("");
    } catch (err) {
      setError(messageOf(err, "Could not load your workspace"));
    }
  }, []);

  const startScan = useCallback(async () => {
    setStarting(true);
    try {
      await api("/api/scans", { method: "POST" });
      await refresh();
    } catch (err) {
      toast.error(messageOf(err, "The scan could not start"));
    } finally {
      setStarting(false);
    }
  }, [refresh, toast]);

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  const running = scans?.find((scan) => scanView(scan).running) ?? null;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [running !== null, refresh]);

  useEffect(() => {
    if (wasRunning.current && !running && scans?.[0]) {
      const latest = scans[0];
      if (latest.error) toast.error(latest.error);
      else if (latest.state === "PENDING_APPROVAL")
        toast.info("Scan finished. A change needs you.");
      else toast.success("Scan finished.");
    }
    wasRunning.current = running !== null;
  }, [running, scans, toast]);

  const value = useMemo(
    () => ({ data, scans, running, error, refresh, startScan, starting }),
    [data, scans, running, error, refresh, startScan, starting],
  );
  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard(): DashboardState {
  const value = useContext(DashboardContext);
  if (!value) throw new Error("useDashboard needs a DashboardProvider");
  return value;
}
