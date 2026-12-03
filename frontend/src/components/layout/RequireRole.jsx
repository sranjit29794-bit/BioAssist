import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import LogoMark from "@/components/brand/LogoMark";
import Skeleton from "@/components/kit/Skeleton";
import { useAuth } from "@/context/AuthContext";

function Booting() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <LogoMark className="size-12 animate-pulse" />
      <div className="w-40 space-y-2">
        <Skeleton className="h-2.5 w-full" />
        <Skeleton className="mx-auto h-2.5 w-2/3" />
      </div>
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink/35">Restoring session</p>
    </div>
  );
}

export default function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login", replace: true });
      return;
    }
    if (user.must_change_password) {
      navigate({ to: "/change-password", replace: true });
      return;
    }
    if (role && user.role !== role) {
      navigate({ to: "/forbidden", replace: true });
    }
  }, [user, loading, role, navigate]);

  if (loading) return <Booting />;
  if (!user) return null;
  if (user.must_change_password) return null;
  if (role && user.role !== role) return null;

  return children;
}