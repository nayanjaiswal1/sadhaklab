"use client";

import { useI18n } from "@/lib/i18n/context";
import { parseAsString, useQueryState } from "nuqs";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { LabeledField } from "@/components/shared/labeled-field";
import { EMAIL_SEARCH_MAX } from "@/lib/platform-email";
import { addSuppressionAction } from "./actions";

export function SuppressionForm() {
  const { t, text } = useI18n();
  const [search, setSearch] = useQueryState("search", parseAsString.withDefault("").withOptions({ shallow: false, throttleMs: 400 }));
  const [email, setEmail] = useState("");
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      const result = await addSuppressionAction(email);
      if (result.error) toast.error(text(result.error));
      else {
        toast.success(t("Address blocked."));
        setEmail("");
      }
    });

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <LabeledField className="w-full sm:w-96" htmlFor="suppression-search" label={t("Search blocked addresses")}>
        <Input
          id="suppression-search"
          maxLength={EMAIL_SEARCH_MAX}
          onChange={(e) => void setSearch(e.target.value || null)}
          type="search"
          value={search}
        />
      </LabeledField>
      <form
        className="flex w-full items-end gap-2 sm:ms-auto sm:w-auto"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <LabeledField className="w-full sm:w-72" htmlFor="suppression-email" label={t("Block an address")}>
          <Input
            id="suppression-email"
            maxLength={EMAIL_SEARCH_MAX}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            value={email}
          />
        </LabeledField>
        <Button disabled={pending || email.trim() === ""} type="submit">
          {pending ? t("Blocking…") : t("Block")}
        </Button>
      </form>
    </div>
  );
}
