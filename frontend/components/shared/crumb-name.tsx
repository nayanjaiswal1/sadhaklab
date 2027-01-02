import { CRUMB_META } from "@/lib/breadcrumb-labels";

interface CrumbNameProps {
  href: string;
  name: string;
}

export function CrumbName({ href, name }: CrumbNameProps) {
  return <meta content={name} name={CRUMB_META} property={href} />;
}
