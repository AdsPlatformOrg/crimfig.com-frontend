import { adminMenu, adminPageAt, type AdminItem, type AdminTab } from "../../../../shared/ui/frame/admin-menu";
import {
  ChartNoAxesCombined,
  CircleHelp,
  Globe,
  House,
  Layers,
  Landmark,
  SlidersHorizontal,
  Trophy,
  Wallet,
} from "lucide-react";

export type WorkspaceRole = "advertiser" | "promoter" | "admin";

export type WorkspaceTab = AdminTab;
export type WorkspaceItem = AdminItem;
export interface AppOrigins {
  auth?: string;
  billing?: string;
}

const advertiser: WorkspaceItem[] = [
  { id: "dashboard", label: "Home", icon: House, href: "/dashboard" },
  { id: "campaigns", label: "Campaigns", icon: Layers, href: "/campaigns" },
  { id: "reports", label: "Reports", icon: ChartNoAxesCombined, href: "/reports" },
  { id: "billing_escrow", label: "Wallet", icon: Wallet, href: "/billing" },
  { id: "advertiser_rewards", label: "Rewards", icon: Trophy, href: "/advertiser/rewards" },
  { id: "support", label: "Help & Support", shortLabel: "Help", icon: CircleHelp, href: "/support", low: true },
];

const promoter = ({ billing }: AppOrigins): WorkspaceItem[] => [
  {
    id: "promoter_home",
    label: "Home",
    icon: House,
    href: "/publisher",
    tabs: [
      { id: "promoter_dashboard", label: "Overview", href: "/publisher" },
      { id: "quality", label: "Account status", href: "/publisher/quality" },
    ],
  },
  { id: "websites", label: "Websites", icon: Globe, href: "/publisher/websites" },
  { id: "promoter_reports", label: "Reports", icon: ChartNoAxesCombined, href: "/reports?workspace=promoter" },
  // Another app. Billing checks access again when the page opens.
  ...(billing ? [{ id: "payouts", label: "Payouts", icon: Landmark, href: `${billing}/payouts` }] : []),
  { id: "adstation", label: "AdStation", icon: SlidersHorizontal, href: "/publisher/adstation" },
  { id: "promoter_cfig", label: "Rewards", icon: Trophy, href: "/publisher/rewards" },
  { id: "support", label: "Help & Support", shortLabel: "Help", icon: CircleHelp, href: "/support?workspace=promoter", low: true },
];

/** The menu for one place, main pages first. Admin is the shared list, and with `open` it has only those pages. */
export function workspaceNavigation(
  role: WorkspaceRole,
  open?: string[],
  origins: AppOrigins = {},
): WorkspaceItem[] {
  if (role === "admin")
    return adminMenu({ ads: "", billing: origins.billing, account: origins.auth }, open);
  return role === "promoter" ? promoter(origins) : advertiser;
}

/** Which place an address belongs to, and the page or tab it shows. The second value is empty for pages that are not in a menu. */
export function resolveWorkspaceContext(
  pathname: string,
  utilityRole: WorkspaceRole = "advertiser",
): [WorkspaceRole, string] {
  const path = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const role: WorkspaceRole =
    path === "/admin" || path.startsWith("/admin/")
      ? "admin"
      : path === "/publisher" || path.startsWith("/publisher/")
        ? "promoter"
        : [
              "/profile",
              "/settings",
              "/notifications",
              "/support",
              "/billing",
              "/reports",
            ].includes(path) || path.startsWith("/support/")
          ? utilityRole
          : "advertiser";
  if (role === "admin" && /^\/admin\/house-ads\/.*performance$/.test(path))
    return [role, "house_performance"];
  if (role === "admin" && path.startsWith("/admin/promoters/"))
    return [role, "admin_websites"];
  if (role === "admin") return [role, adminPageAt("ads", path)];
  if (role === "promoter" && (path === "/publisher/slots" || path.startsWith("/publisher/slots/")))
    return [role, "websites"];
  const selected = workspaceNavigation(role)
    .flatMap((item): { id: string; href: string }[] => item.tabs ?? [item])
    .filter(({ href }) => {
      const base = href.split("?")[0];
      return path === base || path.startsWith(base + "/");
    })
    .sort((a, b) => b.href.length - a.href.length)[0];
  return [role, selected?.id ?? ""];
}
