import type { FieldErrors, FieldValues, Resolver } from "react-hook-form"

type Text = (english: string) => string

function localized(error: unknown, text: Text): unknown {
  if (Array.isArray(error)) return error.map((item) => localized(item, text))
  if (!error || typeof error !== "object") return error
  if ("type" in error && typeof error.type === "string") {
    return "message" in error && typeof error.message === "string" ? { ...error, message: text(error.message) } : error
  }
  return Object.fromEntries(Object.entries(error).map(([name, nested]) => [name, localized(nested, text)]))
}

export function withLocalizedErrors<T extends FieldValues, C, O>(resolver: Resolver<T, C, O>, text: Text): Resolver<T, C, O> {
  return async (values, context, options) => {
    const result = await resolver(values, context, options)
    return Object.keys(result.errors).length > 0 ? { values: {}, errors: localized(result.errors, text) as FieldErrors<T> } : result
  }
}


