"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminGate } from "../../../../shared/ui/admin-access";
import { CrimFigLogo } from "./CrimFigLogo";
import { Button } from "./ui/button";

/** An Ads admin page, or the message that says what is missing. */
export function AdminPage({ page, full = false, children }: { page?: string; full?: boolean; children: ReactNode }) {
  return (
    <AdminGate
      page={page}
      full={full}
      logo={full && <CrimFigLogo variant="brand" app="Ads" href="/" />}
      back={<Button asChild variant="outline"><Link href="/dashboard">Go to Advertiser Studio</Link></Button>}
      retry={again => <Button type="button" onClick={again}>Try again</Button>}
    >
      {children}
    </AdminGate>
  );
}
