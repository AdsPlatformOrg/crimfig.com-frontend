import type { FrameItem } from "../../../../shared/ui/frame/menu";
import {
  BadgeDollarSign,
  ChartNoAxesCombined,
  CircleHelp,
  ClipboardCheck,
  CreditCard,
  Globe,
  Headphones,
  House,
  Image,
  KeyRound,
  Layers,
  Landmark,
  Radar,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  Trophy,
  Wallet,
} from "lucide-react";

export type WorkspaceRole = "advertiser" | "promoter" | "admin";

/** A page that shares a menu item with others. They show as tabs at the top of the page. */
export interface WorkspaceTab {
  id: string;
  label: string;
  href: string;
  /** Keeps the chosen dates and filters when moving between these tabs. */
  keepFilters?: boolean;
}
export interface WorkspaceItem extends FrameItem {
  tabs?: WorkspaceTab[];
}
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
  { id: "support", label: "Support", icon: Headphones, href: "/support", low: true },
  { id: "how_to_use", label: "Help", icon: CircleHelp, href: "/how-to-use", low: true },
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
  { id: "support", label: "Support", icon: Headphones, href: "/support?workspace=promoter", low: true },
  { id: "how_to_use", label: "Help", icon: CircleHelp, href: "/how-to-use#publishers", low: true },
];

// Each id is in the server's list of admin pages (shared/ui/admin-access.tsx), which decides what shows.
const admin = ({ auth, billing }: AppOrigins): WorkspaceItem[] => [
  { id: "admin_overview", label: "Home", icon: House, href: "/admin/overview" },
  {
    id: "reviews",
    label: "Reviews",
    icon: ClipboardCheck,
    href: "/admin/moderation",
    tabs: [
      { id: "moderation", label: "Campaigns", href: "/admin/moderation" },
      { id: "admin_website_approvals", label: "Websites", href: "/admin/websites/review" },
    ],
  },
  { id: "admin_support", label: "Support", icon: Headphones, href: "/admin/support" },
  {
    id: "websites_slots",
    label: "Websites and slots",
    shortLabel: "Websites",
    icon: Globe,
    href: "/admin/websites",
    tabs: [
      { id: "admin_websites", label: "Websites", href: "/admin/websites", keepFilters: true },
      { id: "admin_slots", label: "Ad slots", href: "/admin/ad-slots", keepFilters: true },
      { id: "admin_adstation", label: "AdStation deals", href: "/admin/adstation" },
    ],
  },
  {
    id: "house",
    label: "House ads",
    icon: Image,
    href: "/admin/house-ads",
    tabs: [
      { id: "house_ads", label: "Ads", href: "/admin/house-ads", keepFilters: true },
      { id: "house_performance", label: "Performance", href: "/admin/house-ads/performance", keepFilters: true },
    ],
  },
  {
    id: "ad_checks",
    label: "Ad checks",
    icon: Radar,
    href: "/admin/click-audit",
    tabs: [
      { id: "click_audit", label: "Click audit", href: "/admin/click-audit" },
      { id: "admin_traffic_quality", label: "Traffic quality", href: "/admin/traffic-quality" },
      { id: "admin_auction_logs", label: "Auction logs", href: "/admin/auction-logs" },
      { id: "admin_campaign_readiness", label: "Campaign checks", href: "/admin/campaigns/readiness" },
    ],
  },
  {
    id: "report_pages",
    label: "Reports",
    icon: ChartNoAxesCombined,
    href: "/admin/reports",
    tabs: [
      { id: "admin_reports", label: "Reports", href: "/admin/reports" },
      { id: "ad_feedback", label: "Ad feedback", href: "/admin/ad-feedback" },
    ],
  },
  {
    id: "rewards",
    label: "Rewards",
    icon: BadgeDollarSign,
    href: "/admin/rewards/controls",
    tabs: [
      { id: "admin_rewards_controls", label: "Program switches", href: "/admin/rewards/controls" },
      { id: "admin_cfig", label: "House ad rewards", href: "/admin/rewards/cfig" },
      { id: "cfig_policies", label: "Policies", href: "/admin/rewards/cfig/policies" },
      { id: "cfig_reserve", label: "Funding status", href: "/admin/rewards/cfig/reserve" },
    ],
  },
  {
    id: "access",
    label: "Access",
    icon: KeyRound,
    href: "/admin/access",
    tabs: [
      { id: "platform_access", label: "Platform access", href: "/admin/access" },
      { id: "admin_env_keys", label: "Admins on env keys", href: "/admin/env-keys" },
    ],
  },
  // Billing and Account check access again when their pages open.
  ...(billing
    ? [
        { id: "billing_admin", label: "Billing admin", icon: CreditCard, href: `${billing}/admin` },
        { id: "security", label: "Security", icon: ShieldAlert, href: `${billing}/admin/security` },
      ]
    : []),
  {
    id: "system",
    label: "System",
    icon: Server,
    href: "/admin/tests",
    tabs: [
      { id: "admin_tests", label: "API tests", href: "/admin/tests" },
      ...(auth
        ? [
            { id: "error_monitor", label: "Error monitor", href: `${auth}/admin/error-monitor` },
            { id: "email_templates", label: "Email templates", href: `${auth}/admin/email-templates` },
          ]
        : []),
    ],
  },
];

/** The menu for one place, main pages first. With `open`, Admin has only those pages. */
export function workspaceNavigation(
  role: WorkspaceRole,
  open?: string[],
  origins: AppOrigins = {},
): WorkspaceItem[] {
  const items =
    role === "admin" ? admin(origins) : role === "promoter" ? promoter(origins) : advertiser;
  if (!open || role !== "admin") return items;
  return items.flatMap((item) => {
    if (!item.tabs) return open.includes(item.id) ? [item] : [];
    const tabs = item.tabs.filter(({ id }) => open.includes(id));
    return tabs.length ? [{ ...item, href: tabs[0].href, tabs }] : [];
  });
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
