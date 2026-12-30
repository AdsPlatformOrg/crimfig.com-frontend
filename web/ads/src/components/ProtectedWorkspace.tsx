"use client";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { AdminGuard } from "./AdminGuard";
import { SessionGate } from "./SessionGate";
import { AdsConsoleShell } from "./console/AdsConsoleShell";
import styles from "./WorkspaceLoading.module.css";

export { resolveWorkspaceContext } from "../lib/workspace-navigation";
import {
  resolveWorkspaceContext,
  type WorkspaceRole,
} from "../lib/workspace-navigation";
import { Suspense, useSyncExternalStore } from "react";
import { readSignedInHint, watchSignedInHint } from "../lib/signed-in-hint";

function WorkspaceLoading({ cardCount = 0 }: { cardCount?: number }) {
  return (
    <div className={styles.loading}>
      <span role="status" className={styles.announcement}>Loading workspace…</span>
      <div aria-hidden="true" className={styles.placeholder}>
        <div className={styles.heading} />
        {cardCount > 0 && (
          <div className={styles.cards}>
            {Array.from({ length: cardCount }, (_, card) => (
              <div key={card} className={styles.card} />
            ))}
          </div>
        )}
        <div className={styles.chart} />
      </div>
    </div>
  );
}

/** Shown until the session is known. Only people who signed in on this browser see the menu that early. */
function PendingFrame({ role, activeNavId, children, plain }: {
  role: WorkspaceRole;
  activeNavId: string;
  children: ReactNode;
  plain: ReactNode;
}) {
  const signedInBefore = useSyncExternalStore(watchSignedInHint, readSignedInHint, () => false);
  if (!signedInBefore) return <main className={styles.checking}>{plain}</main>;
  return (
    <AdsConsoleShell role={role} activeNavId={activeNavId} pendingSession>
      {children}
    </AdsConsoleShell>
  );
}

export function ProtectedWorkspace({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<WorkspaceLoading />}>
      <WorkspaceContent>{children}</WorkspaceContent>
    </Suspense>
  );
}
function WorkspaceContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const value = useSearchParams().get("workspace");
  const utilityRole: WorkspaceRole =
    value === "promoter" || value === "admin" ? value : "advertiser";
  const [role, activeNavId] = resolveWorkspaceContext(
    pathname,
    utilityRole || "advertiser",
  );

  const workspace = (
    <AdsConsoleShell role={role} activeNavId={activeNavId}>
      {children}
    </AdsConsoleShell>
  );

  // Safe Guarding: The ENTIRE /admin subtree requires AdminGuard
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const showPublicShell = role !== "admin" && !isAdminPath;
  const renderPendingShell = (content: ReactNode, plain = content) => (
    <PendingFrame role={role} activeNavId={activeNavId} plain={plain}>{content}</PendingFrame>
  );
  const skeletonCards = pathname === "/dashboard" ? 3 : pathname === "/publisher" ? 4 : 0;
  return (
    <SessionGate
      loadingShell={showPublicShell
        ? renderPendingShell(<WorkspaceLoading cardCount={skeletonCards} />, <p role="status">Checking your sign-in…</p>)
        : <WorkspaceLoading />}
      recoveryShell={showPublicShell ? (content) => renderPendingShell(content) : undefined}
    >
      {role === "admin" || isAdminPath ? (
        <AdminGuard key={pathname}>{workspace}</AdminGuard>
      ) : (
        workspace
      )}
    </SessionGate>
  );
}
