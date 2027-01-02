import type { Metadata } from 'next'
import { SettingsFrame } from '@/components/settings/settings-frame'
import { sectionTitle } from '@/lib/server/section-title'
import { getI18n } from '@/lib/server/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: await sectionTitle(t("Settings"), ` · ${t("Settings")}`) }
}

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <SettingsFrame>{children}</SettingsFrame>
}
