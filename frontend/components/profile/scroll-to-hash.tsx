"use client"

import { useEffect } from "react"

export function ScrollToHash({ id }: { id: string }) {
  useEffect(() => {
    if (window.location.hash === `#${id}` && window.scrollY === 0) document.getElementById(id)?.scrollIntoView()
  }, [id])
  return null
}
