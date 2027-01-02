import { expect, type Locator, type Page } from '@playwright/test';

export class AppShell {
  readonly mainNav: Locator;
  readonly notFound: Locator;
  readonly refused: Locator;
  readonly crash: Locator;
  readonly footer: Locator;
  readonly finder: Locator;

  constructor(readonly page: Page) {
    this.mainNav = page.getByRole('navigation', { name: /main navigation/i });
    this.notFound = page.getByRole('heading', { name: /page not found|^404$/i });
    this.refused = page.getByRole('heading', { name: /not available for your account/i });
    this.crash = page.getByRole('heading', { name: /something went wrong/i });
    this.footer = page.getByRole('contentinfo');
    this.finder = page.getByPlaceholder('Search pages…').filter({ visible: true });
  }

  async openMenu(): Promise<Locator> {
    await this.mainNav.getByRole('button', { name: 'Menu', exact: true }).click();
    const menu = this.page.getByRole('menu');
    await expect(menu).toBeVisible();
    return menu;
  }

  message(text: string | RegExp): Locator {
    return this.page.getByRole('status').or(this.page.getByRole('alert')).filter({ hasText: text });
  }

  async expectPageAt(path: string): Promise<void> {
    await this.page.goto(path);
    await expect(this.page.getByRole('main').first()).toBeVisible();
    await expect(this.notFound, `${path} should not be a 404`).toBeHidden();
    await expect(this.crash, `${path} should not crash`).toBeHidden();
  }

  async expectRefused(path: string): Promise<void> {
    await this.page.goto(path);
    await expect(this.notFound.or(this.refused), `${path} should be refused`).toBeVisible();
  }

  async expectSpecificTitle(): Promise<void> {
    await expect(this.page).toHaveTitle(/\S \| MindForge$/);
    await expect(this.page).not.toHaveTitle(/forge your knowledge/i);
  }

  async search(query: string): Promise<Locator> {
    await expect(async () => {
      await this.page.keyboard.press('ControlOrMeta+K');
      await expect(this.finder).toBeFocused({ timeout: 1_000 });
    }).toPass();
    await this.finder.fill(query);
    return this.page.getByRole('option');
  }
}
