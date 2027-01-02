import { expect, it } from "vite-plus/test"
import type { Resolver } from "react-hook-form"
import { withLocalizedErrors } from "@/lib/i18n/resolver"

interface Values {
  name: string
  rules: { code: string }[]
}

it("translates messages at every depth and keeps the rest", async () => {
  const resolver: Resolver<Values> = () => ({
    values: {},
    errors: { name: { type: "min", message: "a" }, rules: [undefined, { code: { type: "length", message: "b" } }] },
  })
  const { errors } = await withLocalizedErrors(resolver, (s) => s.toUpperCase())({ name: "", rules: [] }, undefined, {
    fields: {},
    shouldUseNativeValidation: false,
  })
  expect(errors).toEqual({ name: { type: "min", message: "A" }, rules: [undefined, { code: { type: "length", message: "B" } }] })
})
