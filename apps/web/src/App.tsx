import { MotionConfig } from "motion/react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { api } from "./api/client.js";
import type { Me } from "./api/types.js";
import { Shell } from "./layout/Shell.js";
import { LandingPage } from "./pages/LandingPage.js";
import { LoginPage } from "./pages/LoginPage.js";
import { AppRoutes, Loading } from "./routes.js";
import { ToastProvider } from "./ui/Toast.js";

const authMode = import.meta.env.VITE_AUTH_MODE ?? "dev";
const ClerkApp = lazy(() => import("./ClerkApp.js"));

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        {authMode === "clerk" ? (
          <Suspense fallback={<Loading />}>
            <ClerkApp />
          </Suspense>
        ) : (
          <DevApp />
        )}
      </ToastProvider>
    </MotionConfig>
  );
}

function DevApp() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    api<Me>("/api/me")
      .then(setMe)
      .catch(() => setMe(null));
  }, []);
  if (me === undefined) return <Loading />;
  return (
    <Routes>
      <Route path="/" element={<LandingPage signedIn={Boolean(me)} />} />
      <Route
        path="/login"
        element={me ? <Navigate to="/dashboard" replace /> : <LoginPage onDone={setMe} />}
      />
      <Route
        path="*"
        element={
          me ? (
            <Shell me={me}>
              <AppRoutes />
            </Shell>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
    </Routes>
  );
}
