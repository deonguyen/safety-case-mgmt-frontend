import { Suspense } from "react";
import LoginClientPage from "../../src/app/login/login-client-page";
import { SessionProvider } from "next-auth/react";

export default function Login() {
  return (
    <Suspense fallback={null}>
      <SessionProvider>
        <LoginClientPage />
      </SessionProvider>
    </Suspense>
  );
}
