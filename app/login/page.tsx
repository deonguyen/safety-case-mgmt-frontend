import { Suspense } from "react";
import LoginClientPage from "../../src/app/login/login-client-page";

export default function Login() {
  return (
    <Suspense fallback={null}>
      <LoginClientPage />
    </Suspense>
  );
}
