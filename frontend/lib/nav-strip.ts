import type { DashboardView } from "@/lib/dashboard/views";
import { ALL_NAV_ITEMS, orderForRole, type NavGroup } from "@/lib/nav";
import ROUTES from "@/lib/routes";

type Item = NavGroup["items"][number];

export interface StripMenu {
  label: string;
  sections: NavGroup[];
}

export interface NavStrip {
  pinned: Item[];
  menus: StripMenu[];
  links: Item[];
  learn: StripMenu | null;
}

interface StripInput {
  main: NavGroup[];
  learn: NavGroup[];
  platform: NavGroup[];
  lead: DashboardView;
}

const PINNED_HREFS: readonly string[] = [ROUTES.DASHBOARD, ROUTES.COURSES, ROUTES.PATHS];
const BAR_HREFS: Record<DashboardView, readonly string[]> = {
  organization: [ROUTES.USERS, ROUTES.ORG_REPORTS, ROUTES.ORG_ASSIGNMENTS, ROUTES.GROUPS],
  teaching: [ROUTES.TEACH, ROUTES.GROUPS, ROUTES.TICKETS, ROUTES.CALENDAR],
  learning: PINNED_HREFS,
};
const LEARN_GROUP_LABEL = "Learn";
const PLATFORM_MENU_LABEL = "Platform";
const MORE_LABEL = "More";
const MAX_LINKS = 3;

const items = (groups: NavGroup[]) => groups.flatMap((g) => g.items);
const pick = (pool: Item[], hrefs: readonly string[]) => hrefs.flatMap((href) => pool.filter((i) => i.href === href).slice(0, 1));

export function buildNavStrip({ main, learn, platform, lead }: StripInput): NavStrip {
  const pool = [...items(main), ...items(learn)];
  const candidates = pick(pool, PINNED_HREFS);
  const pinnedHrefs = new Set(candidates.map((i) => i.href));
  // An item the Learn menu already lists is not pinned beside it as well.
  const inLearn = new Set(items(learn).map((i) => i.href));
  const pinned = candidates.filter((i) => !inLearn.has(i.href));

  const menus: StripMenu[] = [];
  const links: Item[] = [];
  const everyday: Item[] = [];
  for (const group of main) {
    const rest = group.items.filter((i) => !pinnedHrefs.has(i.href) && i.href !== ROUTES.LEARN);
    if (!group.label || group.label === LEARN_GROUP_LABEL) everyday.push(...rest);
    else if (rest.length > 0) menus.push({ label: group.label, sections: [{ ...group, items: rest }] });
  }

  let learnMenu: StripMenu | null = null;
  if (learn.length > 0) {
    const listed = new Set(items(learn).map((i) => i.href));
    const more = everyday.filter((i) => !listed.has(i.href));
    const moreSection = { label: MORE_LABEL, items: more };
    const inLearnMenu = lead === "learning" && more.length > 0;
    learnMenu = { label: ALL_NAV_ITEMS.learn_hub.label, sections: inLearnMenu ? [...learn, moreSection] : learn };
    menus.unshift(learnMenu);
    if (!inLearnMenu && more.length > 0) menus.push({ label: MORE_LABEL, sections: [moreSection] });
  } else {
    links.unshift(...everyday);
  }

  if (platform.length > 0) menus.push({ label: PLATFORM_MENU_LABEL, sections: platform });

  const overflow = links.length > MAX_LINKS + 1 ? links.splice(MAX_LINKS) : [];
  if (overflow.length > 0) menus.push({ label: MORE_LABEL, sections: [{ items: overflow }] });

  return { pinned, menus: orderForRole(menus, lead), links, learn: learnMenu };
}

export function primaryNavItems({ main, learn, platform, lead }: StripInput): Item[] {
  const pool = [...items(main), ...items(learn)];
  const pinned = [...pick(pool, [ROUTES.DASHBOARD]), ...items(platform.slice(0, 1)).map((i) => ({ ...i, label: PLATFORM_MENU_LABEL })), ...pick(pool, BAR_HREFS[lead]), ...pick(pool, PINNED_HREFS)];
  const rest = items(main).filter((i) => !i.hideFromBottomNav);
  const ordered = [...pinned, ...rest.filter((i) => i.href === ROUTES.LEARN), ...rest];
  return ordered.filter((item, i) => ordered.findIndex((o) => o.href === item.href) === i);
}
