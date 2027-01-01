import { DESIGN_ICONS, DESIGN_ICON_SIZE, type DesignIcon, type DesignIconName } from "@/lib/courses/design-icons";

export function DesignIconGlyph({ name }: { name: DesignIconName }) {
  const icon: DesignIcon = DESIGN_ICONS[name];
  return (
    <svg aria-hidden className="h-5 w-5 shrink-0" viewBox={`0 0 ${DESIGN_ICON_SIZE} ${DESIGN_ICON_SIZE}`}>
      {"fill" in icon ? (
        <polygon fill="currentColor" points={icon.fill.join(" ")} />
      ) : (
        icon.strokes.map((s) => (
          <polyline fill="none" key={s.join()} points={s.join(" ")} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={16} />
        ))
      )}
    </svg>
  );
}
