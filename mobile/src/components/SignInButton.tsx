import { useState } from "react";
import { GoogleIcon } from "@/components/google-icon";
import { buttonClass } from "@/lib/ui";
import { useSession } from "../session";

export function SignInButton() {
  const { signIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          setError(await signIn());
          setBusy(false);
        }}
        className={buttonClass("secondary", "lg", "w-full")}
      >
        <GoogleIcon />
        {busy ? "Signing in..." : "Sign in with Google"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
