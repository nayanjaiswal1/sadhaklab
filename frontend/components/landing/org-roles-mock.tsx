"use client";

import { Check } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

import { OTHER_ROLES, ROLE_COLUMNS, ROLE_MATRIX, roleLabel } from "@/components/landing/org-landing-content";

export function OrgRolesMock() {
  const reduce = useReducedMotion();
  return (
    <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-card text-start shadow-lg">
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">What each role can do</caption>
        <colgroup>
          <col className="w-[30%] sm:w-[36%]" />
          {ROLE_COLUMNS.map((role) => (
            <col key={role} />
          ))}
        </colgroup>
        <thead className="border-b border-border bg-muted text-xs text-muted-foreground">
          <tr>
            <th className="pe-1 ps-3 py-3 text-start font-normal sm:px-6" scope="col">
              Can they
            </th>
            {ROLE_COLUMNS.map((role) => (
              <th className="py-3 text-center font-normal tracking-tighter sm:px-1 sm:tracking-normal" key={role} scope="col">
                {roleLabel(role)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {ROLE_MATRIX.map(({ label, roles }, row) => (
            <tr key={label}>
              <th className="pe-1 ps-3 py-3.5 text-start font-medium sm:px-6" scope="row">
                {label}
              </th>
              {ROLE_COLUMNS.map((role) => {
                const allowed = roles.includes(role);
                return (
                  <td className="px-1 py-3.5" key={role}>
                    <span className="flex justify-center">
                      {allowed ? (
                        <motion.span
                          aria-hidden
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-background"
                          initial={{ opacity: 0, scale: 0.6 }}
                          transition={{ delay: reduce ? 0 : 0.2 + row * 0.25, duration: reduce ? 0 : 0.3 }}
                          viewport={{ once: true }}
                          whileInView={{ opacity: 1, scale: 1 }}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </motion.span>
                      ) : (
                        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-border" />
                      )}
                      <span className="sr-only">{allowed ? "Yes" : "No"}</span>
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-border px-3 py-3 text-xs text-muted-foreground sm:px-6">
        Also built in: {OTHER_ROLES.map(roleLabel).join(", ")}.
      </p>
    </div>
  );
}
