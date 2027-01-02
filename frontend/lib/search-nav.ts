import { FileText, type LucideIcon } from "lucide-react";
import ROUTES from "@/lib/routes";
import { FEATURES, type Feature } from "@/lib/features";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { isPermitted } from "@/lib/auth/permission-filter";

interface SearchEntry {
  label: string;
  href: string;
  description?: string;
  parent?: string;
  features?: Feature[];
  requiredPermission?: string | string[];
}

export interface SearchFlags {
  orgFeatures: ReadonlySet<Feature>;
  entitlements: ReadonlySet<Feature>;
}

interface Parent {
  href: string;
  icon: LucideIcon;
}

const PREFS = ROUTES.SETTINGS_PREFERENCES;
const PROFILE = ROUTES.SETTINGS_PROFILE;
const PROFILE_EDIT = ROUTES.settingsProfileTab("edit");
const SECURITY = ROUTES.SETTINGS_SECURITY;
const INTEGRATIONS = ROUTES.SETTINGS_INTEGRATIONS;

export const SEARCH_ENTRIES: SearchEntry[] = [
  { label: "Appearance", href: `${PREFS}#appearance`, parent: PREFS, description: "Theme, dark mode, light mode, font, text size, accent colour" },
  { label: "Learning preferences", href: `${PREFS}#learning`, parent: PREFS, description: "Experience level, goals and topics" },
  { label: "Schedule", href: `${PREFS}#schedule`, parent: PREFS, description: "Weekly target, starting page" },
  { label: "Language and region", href: `${PREFS}#region`, parent: PREFS, description: "Time zone, language, date format, 12 or 24 hour clock, first day of the week" },
  { label: "Notifications", href: `${PREFS}#notifications`, parent: PREFS, description: "Email and push notices" },
  { label: "Basic information", href: `${PROFILE_EDIT}#basic-info`, parent: PROFILE, description: "Name, bio and avatar" },
  { label: "Social links", href: `${PROFILE_EDIT}#social-links`, parent: PROFILE, description: "LinkedIn, GitHub, portfolio" },
  { label: "Skills", href: `${PROFILE_EDIT}#skills`, parent: PROFILE },
  { label: "Import from resume", href: `${PROFILE_EDIT}#resume`, parent: PROFILE, description: "Upload your CV" },
  { label: "Achievements", href: `${ROUTES.settingsProfileTab("activity")}#achievements`, parent: PROFILE, description: "Badges, stats and activity" },
  { label: "Password & sign-in", href: `${SECURITY}#sign-in`, parent: SECURITY, description: "Change password, two-factor, MFA, passkeys, sessions" },
  { label: "MCP connections", href: `${INTEGRATIONS}#mcp`, parent: INTEGRATIONS, features: [FEATURES.AI_CONNECTOR], description: "Connect Claude, ChatGPT and other AI tools" },
  { label: "LeetCode sync", href: `${INTEGRATIONS}#leetcode`, parent: INTEGRATIONS, features: [FEATURES.PATH_TRACKER], requiredPermission: PERMISSIONS.CONTENT.PATHS },
  { label: "GitLab connection", href: `${INTEGRATIONS}#gitlab`, parent: INTEGRATIONS, description: "Connect your GitLab account" },
  { label: "Integration activity", href: ROUTES.SETTINGS_INTEGRATIONS_ACTIVITY, parent: INTEGRATIONS, description: "What connected AI tools did" },

  { label: "Board", href: ROUTES.BOARD, requiredPermission: PERMISSIONS.CONTENT.TASKS, description: "Your task board" },
  { label: "Plan day", href: ROUTES.PLAN, requiredPermission: PERMISSIONS.CONTENT.TASKS, description: "Rank tasks and block time" },
  { label: "What Now?", href: ROUTES.NOW, features: [FEATURES.WHAT_NOW], requiredPermission: PERMISSIONS.CONTENT.TASKS, description: "The next task to work on" },
  { label: "Focus wall", href: ROUTES.FOCUS_WALL, requiredPermission: PERMISSIONS.CONTENT.TASKS },
  { label: "My boards", href: ROUTES.LEARNING_BOARDS, features: [FEATURES.SYSTEM_DESIGN], requiredPermission: PERMISSIONS.CONTENT.SYSTEM_DESIGN, description: "System design drawing boards" },

  { label: "Mistakes", href: ROUTES.LEARNING_MISTAKES, parent: ROUTES.LEARNING },
  { label: "Job description plan", href: ROUTES.LEARNING_JD, parent: ROUTES.LEARNING, description: "Prepare from a JD" },
  { label: "Monthly recap", href: ROUTES.MONTHLY_RECAP, parent: ROUTES.WEEKLY_RECAP },
  { label: "New journal entry", href: ROUTES.JOURNAL_NEW, parent: ROUTES.JOURNAL },
  { label: "Archived courses", href: ROUTES.COURSES_ARCHIVED, parent: ROUTES.COURSES },
  { label: "Course wishlist", href: ROUTES.COURSES_WISHLIST, parent: ROUTES.COURSES },
  { label: "New course bundle", href: ROUTES.BUNDLE_NEW, requiredPermission: PERMISSIONS.COURSES.CREATE, features: [FEATURES.COURSES] },
  { label: "New path", href: ROUTES.PATHS_NEW, parent: ROUTES.PATHS },
  { label: "Generate a path", href: ROUTES.PATHS_GENERATE, parent: ROUTES.PATHS, description: "Build a roadmap with AI" },
  { label: "My assessments", href: ROUTES.ASSESSMENTS_MINE, parent: ROUTES.ASSESSMENTS },
  { label: "Assessed skills", href: ROUTES.ASSESSMENTS_SKILLS, parent: ROUTES.ASSESSMENTS, requiredPermission: PERMISSIONS.PRACTICE.USE },
  { label: "New assessment", href: ROUTES.ASSESSMENT_NEW, parent: ROUTES.ASSESSMENTS, requiredPermission: PERMISSIONS.ASSESSMENTS.CREATE },
  { label: "New contest", href: ROUTES.CONTEST_NEW, parent: ROUTES.CONTESTS, requiredPermission: PERMISSIONS.CONTESTS.MANAGE },
  { label: "Interview progress", href: ROUTES.INTERVIEW_PROGRESS, parent: ROUTES.INTERVIEW_PREP },
  { label: "Interview skills", href: ROUTES.INTERVIEW_SKILLS, parent: ROUTES.INTERVIEW_PREP },
  { label: "Share an interview experience", href: ROUTES.INTERVIEW_EXP_NEW, features: [FEATURES.INTERVIEW_EXP], requiredPermission: PERMISSIONS.CONTENT.INTERVIEW_EXP },
  { label: "Interview FAQ", href: ROUTES.INTERVIEW_EXP_FAQ, features: [FEATURES.INTERVIEW_EXP], requiredPermission: PERMISSIONS.CONTENT.INTERVIEW_EXP },
  { label: "Lab recordings", href: ROUTES.LAB_RECORDINGS, parent: ROUTES.LABS_CATALOG },
  { label: "Lab blocks", href: ROUTES.LAB_BUILDER_BLOCKS, parent: ROUTES.LAB_BUILDER },
  { label: "Learner lab recordings", href: ROUTES.MENTOR_LAB_RECORDINGS, parent: ROUTES.MENTOR_LABS },
  { label: "Mentoring conversations", href: ROUTES.MENTORING_CONVERSATIONS, requiredPermission: PERMISSIONS.MENTORING.CLAIM_TICKETS },
  { label: "New workspace", href: ROUTES.WORKSPACES_NEW, parent: ROUTES.WORKSPACES, requiredPermission: PERMISSIONS.PROJECTS.CREATE },
  { label: "Discover workspaces", href: ROUTES.WORKSPACES_DISCOVER, parent: ROUTES.WORKSPACES },
  { label: "Group projects", href: ROUTES.GROUP_PROJECTS, features: [FEATURES.GITLAB_INTEGRATION], requiredPermission: PERMISSIONS.PROJECTS.MANAGE },
  { label: "New group project", href: ROUTES.GROUP_PROJECTS_NEW, features: [FEATURES.GITLAB_INTEGRATION], requiredPermission: PERMISSIONS.PROJECTS.MANAGE },
  { label: "GitLab issues", href: ROUTES.GITLAB_ISSUES, features: [FEATURES.GITLAB_INTEGRATION] },
  { label: "Course earnings", href: ROUTES.EARNINGS_COURSES, parent: ROUTES.EARNINGS },
  { label: "Redeem a code", href: ROUTES.REDEEM, description: "Gift or access code" },
  { label: "Apply to a group", href: ROUTES.ADMISSIONS, description: "Open admissions" },

  { label: "Permissions", href: ROUTES.ADMIN_RBAC_PERMISSIONS, parent: ROUTES.ADMIN_RBAC_ROLES, requiredPermission: PERMISSIONS.ADMIN.MANAGE_PERMISSIONS },
  { label: "Lab usage", href: ROUTES.ADMIN_LABS_USAGE, requiredPermission: PERMISSIONS.ADMIN.MANAGE_ORG },
  { label: "Engagement report", href: ROUTES.ORG_REPORTS_ENGAGEMENT, parent: ROUTES.ORG_REPORTS },
  { label: "Performance report", href: ROUTES.ORG_REPORTS_PERFORMANCE, parent: ROUTES.ORG_REPORTS },
  { label: "Skills report", href: ROUTES.ORG_REPORTS_SKILLS, parent: ROUTES.ORG_REPORTS },

  { label: "AI usage by organization", href: ROUTES.PLATFORM_AI_USAGE_ORGS, parent: ROUTES.PLATFORM_AI_USAGE },
  { label: "AI settings", href: ROUTES.PLATFORM_AI_USAGE_SETTINGS, parent: ROUTES.PLATFORM_AI_USAGE, description: "Platform AI models and limits" },
  { label: "Change request history", href: ROUTES.PLATFORM_CHANGE_REQUESTS_HISTORY, parent: ROUTES.PLATFORM_CHANGE_REQUESTS },
  { label: "Email suppressions", href: ROUTES.PLATFORM_EMAIL_SUPPRESSIONS, parent: ROUTES.PLATFORM_EMAIL },
  { label: "Erased users", href: ROUTES.PLATFORM_USERS_ERASED, parent: ROUTES.PLATFORM_USERS },
  { label: "Revenue", href: ROUTES.PLATFORM_PAYMENTS_REVENUE, parent: ROUTES.PLATFORM_PAYMENTS },
  { label: "Subscriptions", href: ROUTES.PLATFORM_PAYMENTS_SUBSCRIPTIONS, parent: ROUTES.PLATFORM_PAYMENTS },
  { label: "Taxes", href: ROUTES.PLATFORM_PAYMENTS_TAXES, parent: ROUTES.PLATFORM_PAYMENTS },
  { label: "Payment webhooks", href: ROUTES.PLATFORM_PAYMENTS_WEBHOOKS, parent: ROUTES.PLATFORM_PAYMENTS },

  { label: "New lab", href: ROUTES.labBuilderNew(), parent: ROUTES.LAB_BUILDER },
  { label: "New lab block", href: ROUTES.labBuilderBlockNew(), parent: ROUTES.LAB_BUILDER },
  { label: "Lab economics", href: ROUTES.PLATFORM_LAB_ECONOMICS, parent: ROUTES.PLATFORM_LABS },
  { label: "Lab warm pools", href: ROUTES.ADMIN_LABS_WARM_POOLS, parent: ROUTES.PLATFORM_HOME },
  { label: "Confusing content", href: ROUTES.PLATFORM_HIGHLIGHTS, parent: ROUTES.PLATFORM_HOME, description: "Highlights students ask AI to explain" },
  { label: "Confusing content by source", href: ROUTES.PLATFORM_HIGHLIGHTS_BY_SOURCE, parent: ROUTES.PLATFORM_HOME },
  { label: "Confusing content by model", href: ROUTES.PLATFORM_HIGHLIGHTS_BY_MODEL, parent: ROUTES.PLATFORM_HOME },

  { label: "Contact us", href: ROUTES.CONTACT },
  { label: "Terms of service", href: ROUTES.LEGAL_TERMS },
  { label: "Privacy policy", href: ROUTES.LEGAL_PRIVACY },
  { label: "Refund policy", href: ROUTES.LEGAL_REFUND_POLICY },
  { label: "Cookie policy", href: ROUTES.LEGAL_COOKIES },
  { label: "Acceptable use", href: ROUTES.LEGAL_ACCEPTABLE_USE },
  { label: "Data processing agreement", href: ROUTES.LEGAL_DPA },
  { label: "Security policy", href: ROUTES.LEGAL_SECURITY },
  { label: "Grievance officer", href: ROUTES.LEGAL_GRIEVANCE },
];

export function extraSearchPages(pages: Parent[], perms: ReadonlySet<string>, flags?: SearchFlags) {
  const byHref = new Map(pages.map((p) => [p.href, p]));
  const enabled = (f: Feature) => !flags || (flags.orgFeatures.has(f) && flags.entitlements.has(f));
  return SEARCH_ENTRIES.filter(
    (e) => (!e.parent || byHref.has(e.parent)) && isPermitted(e, perms) && (e.features ?? []).every(enabled),
  ).map(({ label, href, description, parent }) => ({
    label,
    href,
    description,
    icon: (parent && byHref.get(parent)?.icon) || FileText,
    exact: true,
  }));
}
