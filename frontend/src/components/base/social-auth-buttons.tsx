import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { DEFAULT_AUTHED_ROUTE } from "@/lib/auth-routes";

export interface SocialAuthButtonsProps {
  /** "signin" -> "Continue with Google", "signup" -> "Sign up with Google". Default "signin". */
  mode?: "signin" | "signup";
  className?: string;
}

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

export function SocialAuthButtons({
  mode = "signin",
  className,
}: SocialAuthButtonsProps) {
  const { signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buttonLabel =
    mode === "signup" ? "Sign up with Google" : "Continue with Google";

  const handleGoogleAuth = async () => {
    setError(null);
    setPending(true);
    try {
      const { error: authError } = await signInWithGoogle();
      if (authError) {
        const message = authError.message || "Google authentication failed.";
        if (message.includes("popup-closed-by-user")) {
          setError("Sign-in popup was closed. Please try again.");
        } else {
          setError(message);
        }
        return;
      }
      navigate(DEFAULT_AUTHED_ROUTE, { replace: true });
    } catch {
      setError("Something went wrong during Google sign-in. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={pending}
        className={cn(
          "flex h-12 w-full items-center justify-center gap-3 rounded-lg border px-4 text-[15px] font-medium",
          "transition-colors disabled:cursor-not-allowed disabled:opacity-60",
          "border-[#747775] bg-white text-[#1f1f1f] hover:bg-[#f7f8f8] dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3] dark:hover:bg-[#1e1f20]"
        )}
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <GoogleMark />
        )}
        <span>{pending ? "Connecting to Google..." : buttonLabel}</span>
      </button>
      {error && <p className="text-center text-sm text-red-500">{error}</p>}
    </div>
  );
}
