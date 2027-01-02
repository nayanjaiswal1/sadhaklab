"use client";

import { useEffect } from "react";
import { setCrumbName } from "@/lib/crumb-names";

interface CrumbNameProps {
  href: string;
  name: string;
}

export function CrumbName({ href, name }: CrumbNameProps) {
  useEffect(() => setCrumbName(href, name), [href, name]);
  return null;
}
