import type { FaqItem } from "@/components/landing/landing-faq";
import type { SceneTone } from "@/components/landing/landing-scene";
import type { LoopStep } from "@/components/landing/landing-loop";
import type { FeatureShowcaseItem } from "@/components/landing/landing-features";
import { SYSTEM_ROLES, type SystemRole } from "@/lib/auth/role-icons";
import { humanizeKey } from "@/lib/humanize";

export const roleLabel = (role: SystemRole) => humanizeKey(role);

export const ORG_STATS = [
  { value: String(SYSTEM_ROLES.length), unit: "roles", label: "Built in, and you can add your own" },
  { value: "10", unit: "free seats", label: "Members free on Starter" },
  { value: "1", unit: "chat", label: "Per batch, with pins and resolve" },
  { value: "1", unit: "tenant", label: "Per organization, roles never cross" },
];

export const ORG_STEPS: readonly LoopStep[] = [
  { label: "Invite", description: "Add members to your organization." },
  { label: "Assign", description: "Give each member a role and group them into batches." },
  { label: "Run", description: "Courses, batch chat and mentor sessions in one place." },
  { label: "Prove", description: "Certificates members can verify by link." },
];

type SoldPlans = ReadonlySet<string>;

const growthSold = (sold: SoldPlans) => sold.has("org_growth");
const growthPlan = (sold: SoldPlans) => (growthSold(sold) ? "Growth plan" : "Growth plan · not on sale yet");

export type OrgSceneId = "roles" | "batches" | "assessments" | "mentors" | "public-tests";

interface OrgScene {
  id: OrgSceneId;
  tone: SceneTone;
  headline: string;
  body: string;
  bullets: readonly string[];
  plan?: string;
}

export const orgScenes = (sold: SoldPlans): readonly OrgScene[] => [
  {
    id: "roles",
    tone: "light",
    headline: "Every member gets a role.",
    body: "Each role is a set of permissions. Start with the built-in ones, add your own when they don't fit, and none of them reach into another organization.",
    bullets: [`${SYSTEM_ROLES.length} built-in roles, from viewer to org owner`, "Your own roles, with the permissions you pick", "Roles never reach another organization"],
  },
  {
    id: "batches",
    tone: "light",
    headline: "One chat per batch.",
    body: "Group members into batches with their mentors. Each batch has its own chat, and staff can pin or resolve messages.",
    bullets: ["Members grouped with their mentors", "Each batch has its own chat", "Staff can pin or resolve messages"],
  },
  {
    id: "assessments",
    tone: "ink",
    headline: "Proctored tests, graded for you.",
    body: "Set fullscreen, copy and paste, tab switch and camera rules per test. Multiple choice and coding answers are graded on submit, with analytics per batch.",
    bullets: ["Fullscreen, paste, tab-switch and camera rules per test", "Multiple choice and coding graded on submit", "Analytics per batch"],
    plan: growthPlan(sold),
  },
  {
    id: "mentors",
    tone: "light",
    headline: "Slots, bookings, credits.",
    body: "Mentors publish open slots. Members book one-to-one or whole-batch sessions. Turn on credits and a one-to-one booking costs one, returned if they cancel before your cutoff.",
    bullets: ["Mentors publish open slots", "One-to-one or whole-batch sessions", "Credit returned if cancelled before your cutoff"],
  },
  {
    id: "public-tests",
    tone: "ink",
    headline: "Test anyone. No sign-up.",
    body: "Turn on a public link and anyone can take the test. Choose whether name and email are required. Anonymous and registered attempts show up side by side.",
    bullets: ["Anyone can take it from a public link", "You choose if name and email are required", "Anonymous and registered attempts side by side"],
    plan: growthPlan(sold),
  },
];

export const ROLE_COLUMNS: readonly SystemRole[] = ["member", "instructor", "mentor", "tenant_admin"];

export const OTHER_ROLES = SYSTEM_ROLES.filter((role) => !ROLE_COLUMNS.includes(role));

export const ROLE_MATRIX: readonly { label: string; permission: string; roles: readonly SystemRole[] }[] = [
  { label: "Create and edit courses", permission: "courses.edit", roles: ["instructor", "tenant_admin"] },
  { label: "See assessment results", permission: "assessments.view_results", roles: ["instructor", "mentor", "tenant_admin"] },
  { label: "Manage mentor batches", permission: "mentoring.manage_batches", roles: ["mentor", "tenant_admin"] },
  { label: "Verify mentors", permission: "mentoring.verify_mentors", roles: ["instructor", "tenant_admin"] },
  { label: "Change organization settings", permission: "admin.manage_org", roles: ["tenant_admin"] },
  { label: "View the audit log", permission: "admin.view_audit_log", roles: ["tenant_admin"] },
];

export const orgTiles = (sold: SoldPlans): FeatureShowcaseItem[] => [
  { label: "Course library", description: "Instructors publish courses under your organization. Members enroll from one shared library." },
  { label: "GitLab integration", description: "Members connect their GitLab account, and your organization can connect its own GitLab instance.", plan: growthPlan(sold) },
  { label: "AI connector", description: "Members connect their own Claude or ChatGPT. Admins can switch the connector on or off for the organization." },
  { label: "Certificates", description: "Finish a course and get a certificate that anyone can verify by link." },
  { label: "Interview board", description: "A shared code editor for live mock interviews." },
  { label: "Audit log", description: "Admins can see who changed members, invites, settings and roles, with the time and IP address." },
];

export const orgFaqs = (sold: SoldPlans): FaqItem[] => {
  const notYet = growthSold(sold) ? "" : ", which is not on sale yet";
  return [
  {
    question: "Who is this for?",
    answer: "Colleges, bootcamps and company training teams. You create an organization, invite members and give each one a role.",
  },
  {
    question: "Is our data separate from other organizations?",
    answer: "Roles and permissions are scoped to your organization, and the database rejects a role assigned under another one. Asking for another organization's role returns the same not-found as a missing one.",
  },
  {
    question: "What counts as a seat?",
    answer: "Every member of your organization, whatever their role. People who take a public test without an account are not members.",
  },
  {
    question: "What does the Starter plan include?",
    answer: "Starter is free for up to 10 members. It has every built-in role, the shared course library, batch chat, mentor session booking and an audit log for admins. Proctored and public tests and GitLab integration come with Growth.",
  },
  {
    question: "Can we screen candidates without sign-ups?",
    answer: `Public tests come with the Growth plan${notYet}. On Growth, you turn on the public link for a test and anyone can attempt it. You decide whether name and email are required, and attempts are rate limited by IP.`,
  },
  {
    question: "How are tests proctored?",
    answer: `Proctored tests come with the Growth plan${notYet}. Per test you can require fullscreen, block copy and paste, cap tab switches, and ask for a camera check. A test can submit itself when a limit is hit, and each attempt keeps a log.`,
  },
  {
    question: "How do mentor sessions and credits work?",
    answer: "Mentors publish slots and members book them. If you require credits, a one-to-one booking uses one. Cancel before the cutoff, 12 hours by default, and it comes back.",
  },
  {
    question: "When can we buy Growth or Enterprise?",
    answer: growthSold(sold) ? "Growth is on sale now. An organization admin can buy it under Organization settings, Usage. For Enterprise, contact us." : "Not yet. Both are shown on the plan cards so you can see what is planned. Nothing is charged until they go on sale.",
  },
  ];
};
