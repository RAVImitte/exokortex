import {
  ClerkProvider,
  SignIn,
  SignedIn,
  SignedOut,
  useAuth,
  UserButton,
} from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { api, setSessionToken } from "./api/client.js";
import type { Me } from "./api/types.js";
import { Shell } from "./layout/Shell.js";
import { LandingPage } from "./pages/LandingPage.js";
import { AuthLayout } from "./pages/LoginPage.js";
import { AppRoutes, Loading } from "./routes.js";

const appearance = {
  variables: {
    colorPrimary: "var(--solid)",
    colorPrimaryForeground: "var(--solid-text)",
    colorBackground: "var(--glass)",
    colorForeground: "var(--text)",
    colorMutedForeground: "var(--text-muted)",
    colorInput: "var(--glass)",
    colorInputForeground: "var(--text)",
    colorNeutral: "var(--text)",
    colorDanger: "var(--danger)",
    fontFamily: "var(--font-sans)",
    borderRadius: "4px",
  },
};

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? "";

export default function ClerkApp() {
  if (!clerkKey) {
    return (
      <AuthLayout>
        <p className="card">Set VITE_CLERK_PUBLISHABLE_KEY to use Clerk.</p>
      </AuthLayout>
    );
  }
  return (
    <ClerkProvider publishableKey={clerkKey} appearance={appearance}>
      <SignedOut>
        <Routes>
          <Route path="/" element={<LandingPage signedIn={false} />} />
          <Route
            path="/login"
            element={
              <AuthLayout>
                <SignIn routing="hash" />
              </AuthLayout>
            }
          />
          <Route path="*" element={<LandingPage signedIn={false} />} />
        </Routes>
      </SignedOut>
      <SignedIn>
        <Routes>
          <Route path="/" element={<LandingPage signedIn />} />
          <Route path="*" element={<ClerkSession />} />
        </Routes>
      </SignedIn>
    </ClerkProvider>
  );
}

function ClerkSession() {
  const { getToken, signOut } = useAuth();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  setSessionToken(() => getToken());
  useEffect(() => () => setSessionToken(null), []);
  useEffect(() => {
    api<Me>("/api/me")
      .then(setMe)
      .catch(() => setMe(null));
  }, [getToken]);
  if (me === undefined) return <Loading />;
  return (
    <Shell
      me={me ?? undefined}
      account={<UserButton />}
      onSignOut={() => {
        void signOut();
      }}
    >
      {me === null ? <p className="error-text">Sign-in could not be verified.</p> : <AppRoutes />}
    </Shell>
  );
}
