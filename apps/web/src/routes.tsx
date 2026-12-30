import { LoaderCircle } from "lucide-react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ActivityPage } from "./pages/ActivityPage.js";
import { AiPage } from "./pages/AiPage.js";
import { ApprovalsPage } from "./pages/ApprovalsPage.js";
import { ConnectionsPage } from "./pages/ConnectionsPage.js";
import { DashboardPage } from "./pages/DashboardPage.js";
import { ProjectsPage } from "./pages/ProjectsPage.js";
import { RepositoriesPage } from "./pages/RepositoriesPage.js";
import { SettingsPage } from "./pages/SettingsPage.js";

export function Loading() {
  return (
    <div className="loading-screen" aria-busy="true">
      <LoaderCircle size={22} className="spinner" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/repositories" element={<RepositoriesPage />} />
      <Route path="/connections" element={<ConnectionsPage />} />
      <Route path="/activity" element={<ActivityPage />} />
      <Route path="/ai" element={<AiPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/projects" element={<ProjectsPage />} />
      <Route path="/approvals" element={<ApprovalsPage />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
