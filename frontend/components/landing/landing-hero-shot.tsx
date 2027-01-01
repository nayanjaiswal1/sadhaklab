import { getImageProps } from "next/image";

const ALT = "A lesson from the Production Debugging course: the lesson list with its labs next to a reading about tracing a wrong value";

export function LandingHeroShot() {
  const shared = { alt: ALT, sizes: "(min-width: 1100px) 1024px, 100vw", loading: "eager", fetchPriority: "high" } as const;
  const { props: desktop } = getImageProps({ ...shared, src: "/landing/lesson-desktop.webp", width: 1920, height: 815 });
  const { props: phone } = getImageProps({ ...shared, src: "/landing/lesson-phone.webp", width: 760, height: 628 });
  return (
    <picture>
      <source height={desktop.height} media="(min-width: 640px)" sizes={desktop.sizes} srcSet={desktop.srcSet} width={desktop.width} />
      <img {...phone} alt={ALT} className="h-auto w-full rounded-xl border border-border shadow-lg" />
    </picture>
  );
}
