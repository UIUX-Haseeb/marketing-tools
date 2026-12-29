/**
 * TOOL REGISTRY
 * -------------
 * Every tool in the app is declared here. The dashboard, sidebar and /tools/[slug]
 * route all read from this list, so adding a tool = adding one entry + one component.
 *
 * To add a tool:
 *   1. Create your component in src/tools/<slug>/index.tsx  (default export, can be a client component)
 *   2. Add an entry below with `component: () => import("@/tools/<slug>")`
 *   3. Set `teams` to who should see it. Omit `component` while it's still in progress
 *      and the tool page shows a "coming soon" placeholder.
 */
import type { ComponentType } from "react";
import type { Team } from "@/lib/teams";

export type ToolCategory = "posts" | "booklets" | "events" | "kits" | "requests";

export interface ToolDef {
  slug: string;
  name: string;
  description: string;
  /** Teams this tool is for (shown as a tag on the home screen; no access control in the demo). */
  teams: Team[];
  category: ToolCategory;
  /** lucide icon name, see src/components/tool-icon.tsx */
  icon: string;
  /** Lazy import of the tool UI. Leave undefined while the tool is being built. */
  component?: () => Promise<{ default: ComponentType }>;
  /** Owner/team member building this tool (shown on the placeholder). */
  owner?: string;
}

export const TOOLS: ToolDef[] = [
  // ── Agents ────────────────────────────────────────────────────────────
  {
    slug: "just-listed",
    name: "Just Listed",
    description: "Create a Just Listed post for a new property.",
    teams: ["AGENTS"],
    category: "posts",
    icon: "House",
    component: () => import("@/tools/listing/just-listed"),
  },
  {
    slug: "for-sale",
    name: "For Sale",
    description: "Create a For Sale post for a property on the market.",
    teams: ["AGENTS"],
    category: "posts",
    icon: "Tag",
    component: () => import("@/tools/listing/for-sale"),
  },
  {
    slug: "just-sold",
    name: "Just Sold",
    description: "Create a Just Sold post for a closed deal.",
    teams: ["AGENTS"],
    category: "posts",
    icon: "BadgeCheck",
    component: () => import("@/tools/listing/just-sold"),
  },
  {
    slug: "just-rented",
    name: "Just Rented",
    description: "Create a Just Rented post for a leased property.",
    teams: ["AGENTS"],
    category: "posts",
    icon: "KeyRound",
    component: () => import("@/tools/listing/just-rented"),
  },
  {
    slug: "google-review",
    name: "Google Review",
    description: "Turn a client's Google review into a shareable post — quote, reviewer, agent and headshot.",
    teams: ["AGENTS", "MARKETING"],
    category: "posts",
    icon: "Star",
    component: () => import("@/tools/google-review"),
  },
  {
    slug: "sales-achievement",
    name: "Sales Achievement",
    description: "Celebrate an agent's sales milestone — total sale value and transactions, or primary & secondary.",
    teams: ["AGENTS", "MARKETING"],
    category: "posts",
    icon: "Trophy",
    component: () => import("@/tools/sales-achievement"),
  },
  {
    slug: "project-booklet",
    name: "Project Booklet",
    description: "Pick an off-plan project and get a 4:5 brochure or a social post, filled in for you.",
    teams: ["AGENTS", "MARKETING"],
    category: "booklets",
    icon: "BookOpen",
    component: () => import("@/tools/project-booklet"),
  },
  {
    slug: "secondary-brochure",
    name: "Secondary Brochure",
    description: "Pick one or more company listings and get a PDF brochure: 4, 6 or 10 pages by price, or one page each.",
    teams: ["AGENTS", "MARKETING"],
    category: "booklets",
    icon: "FileText",
    component: () => import("@/tools/secondary-brochure"),
  },

  {
    slug: "agent-kit",
    name: "Agent Download Kit",
    description: "Company Profile, Investment Guide, social banners, the Provident logo and your business card.",
    teams: ["AGENTS"],
    category: "kits",
    icon: "Briefcase",
    component: () => import("@/tools/agent-kit"),
  },

  {
    slug: "events",
    name: "Events",
    description: "Events list, Add event and the artwork made from it — banner, grid thumbnail and a 9:16 flyer.",
    teams: ["MARKETING", "AGENTS"],
    category: "events",
    icon: "CalendarDays",
    component: () => import("@/tools/events"),
  },
  {
    slug: "event-flyers",
    name: "Event Flyers",
    description: "Pick an event and download it as a 9:16 story or a 4:5 post — with your own contact card on it.",
    teams: ["AGENTS"],
    category: "events",
    icon: "Megaphone",
    component: () => import("@/tools/events/flyers"),
  },

  // ── Marketing ─────────────────────────────────────────────────────────
  {
    slug: "qr-code-directory",
    name: "QR Code Directory",
    description: "Guest QR table tent for PVH holiday homes — your text, photo, QR and icons, as a print-ready A4.",
    teams: ["MARKETING", "OTHER"],
    category: "kits",
    icon: "ScanQrCode",
    component: () => import("@/tools/qr-code-directory"),
  },
  {
    slug: "photo-prompt",
    name: "Photo Placement Prompt",
    description: "Ready-made prompt for Claude that frames a design around your photo's focal point — fill in, copy, paste.",
    teams: ["MARKETING", "AGENTS"],
    category: "kits",
    icon: "Focus",
    component: () => import("@/tools/photo-prompt"),
  },

  // ── Everyone ──────────────────────────────────────────────────────────
  {
    slug: "design-request",
    name: "Graphic Design Request",
    description: "Ask Marketing & Design for a design — brief, formats, copy, assets and approvals, with the terms and status updates.",
    teams: ["AGENTS", "HR", "MARKETING", "OTHER"],
    category: "requests",
    icon: "Palette",
    component: () => import("@/tools/design-request"),
  },

  // ── HR ────────────────────────────────────────────────────────────────
  {
    slug: "onboarding",
    name: "Welcome Aboard",
    description: "Onboarding post for a new joiner — name, designation and photo.",
    teams: ["HR"],
    category: "posts",
    icon: "UserPlus",
    component: () => import("@/tools/onboarding"),
  },
  {
    slug: "work-anniversary",
    name: "Work Anniversary",
    description: "Anniversary post for a colleague — years, name, designation and photo.",
    teams: ["HR"],
    category: "posts",
    icon: "Award",
    component: () => import("@/tools/anniversary"),
  },
  {
    slug: "birthday",
    name: "Birthday",
    description: "Birthday posts for the month from the employee list — or create one by hand.",
    teams: ["HR", "MARKETING"],
    category: "posts",
    icon: "Cake",
    component: () => import("@/tools/birthday"),
  },
  {
    slug: "baby",
    name: "New Baby",
    description: "It's a Boy / It's a Girl congratulations post.",
    teams: ["HR", "MARKETING"],
    category: "posts",
    icon: "Baby",
    component: () => import("@/tools/baby"),
  },
  {
    slug: "promotion",
    name: "Promotion",
    description: "Congratulations post for a colleague's promotion — name, new designation and photo.",
    teams: ["HR"],
    category: "posts",
    icon: "TrendingUp",
    component: () => import("@/tools/promotion"),
  },
  {
    slug: "marriage",
    name: "Marriage",
    description: "Congratulations post for a colleague's wedding or engagement.",
    teams: ["HR"],
    category: "posts",
    icon: "Heart",
    component: () => import("@/tools/marriage"),
  },
  {
    slug: "condolence",
    name: "Condolence",
    description: "Condolence message for a bereavement.",
    teams: ["HR"],
    category: "posts",
    icon: "Flower2",
    component: () => import("@/tools/condolence"),
  },
  {
    slug: "e-business-card",
    name: "E-business Card",
    description: "A colleague's digital card for the phone — photo, title and a QR that opens their contact page.",
    teams: ["HR"],
    category: "kits",
    icon: "QrCode",
    component: () => import("@/tools/e-business-card"),
  },

];

export function getTool(slug: string) {
  return TOOLS.find((t) => t.slug === slug);
}
