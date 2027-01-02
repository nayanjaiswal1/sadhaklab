import { expect, test } from '../../src/fixtures';
import { issue } from '../../src/issues';


test('O1 the dashboard shows the organization', issue(652), async ({ app, page }) => {
  await page.goto('/dashboard');
  const menu = await app.openMenu();
  await expect(menu.getByRole('menuitem', { name: 'Organization settings' })).toBeVisible();
});

test('O2 organization settings open', issue(652), async ({ app }) => {
  await app.expectPageAt('/org/settings');
});

test.describe('O3 creating an organization (not submitted)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/org/create');
    await page.getByLabel('Organization name').fill('QA-TEST Org');
  });

  test('the slug error clears once the slug is valid', issue(653), async ({ page }) => {
    await expect(page.getByLabel(/slug/i)).toHaveValue('qa-test-org');
    await expect(page.getByText(/slug must be at least/i)).toHaveCount(0);
  });

  test('the short ID preview follows the slug', issue(653), async ({ page }) => {
    await expect(page.getByText(/short ID for your organization: qa-test-org/)).toBeVisible();
  });
});

test('O4 members, groups, invites, roles and the audit log are reachable', issue(652), async ({ app, page }) => {
  await page.goto('/org/settings');
  for (const area of [/members/i, /invit/i, /audit/i]) {
    await expect(page.getByRole('main').getByRole('link', { name: area }).first()).toBeVisible();
  }
  const menu = await app.openMenu();
  for (const area of ['Groups', 'Roles & permissions']) await expect(menu.getByRole('menuitem', { name: area })).toBeVisible();
});
