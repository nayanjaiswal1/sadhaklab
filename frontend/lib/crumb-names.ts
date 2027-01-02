type CrumbNames = ReadonlyMap<string, string>;

export const NO_CRUMB_NAMES: CrumbNames = new Map();

let names = NO_CRUMB_NAMES;
const listeners = new Set<() => void>();

export function setCrumbName(href: string, name: string): void {
  if (names.get(href) === name) return;
  names = new Map(names).set(href, name);
  for (const listener of listeners) listener();
}

export const getCrumbNames = (): CrumbNames => names;

export function subscribeCrumbNames(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
