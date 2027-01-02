import { expect, test } from '../../src/fixtures';
import { issue, stillOpen } from '../../src/issues';

test('S11 the queue tiles on the overview open their queues', issue(794), async ({ page }) => {
  await page.goto('/platform');
  const queues = [
    { link: page.getByRole('link', { name: /open tickets/i }), href: /\/platform\/queues\/tickets/ },
    { link: page.getByRole('link', { name: /content reports/i }), href: /\/platform\/queues\/reports/ },
  ];
  let waiting = 0;
  for (const { link, href } of queues) {
    if ((await link.count()) === 0) continue;
    waiting += 1;
    await expect(link).toHaveAttribute('href', href);
  }
  test.skip(waiting === 0, 'Both queues are empty');
});

test.describe('S12 jobs', () => {
  test('the job list opens without a filter', issue(794), async ({ app }) => {
    await app.expectPageAt('/platform/jobs');
  });

  test('a dead job opens to show why it failed', issue(794), async ({ app, page }) => {
    await page.goto('/platform/jobs?status=dead');
    const job = page.getByRole('main').getByRole('table').locator('a[href*="/platform/jobs/"]').first();
    test.skip((await job.count()) === 0, 'No dead jobs to open');
    await job.click();
    await expect(page).toHaveURL(/\/platform\/jobs\/[^/?]+$/);
    await expect(app.crash).toBeHidden();
  });
});

test.describe('S13 AI usage and email', () => {
  test('AI calls are counted against an organization', stillOpen(794, 'AI usage not attributed to orgs'), async ({ page }) => {
    await page.goto('/platform/ai-usage/orgs');
    await expect(page.getByRole('main')).not.toContainText(/no organization/i);
  });

  test('the weekly digest can be opted out of', issue(794), async ({ page }) => {
    await page.goto('/platform/email');
    const weekly = page.getByRole('row').filter({ hasText: /your week on mindforge/i });
    test.skip((await weekly.count()) === 0, 'No weekly digest in the log');
    await expect(weekly.first()).not.toContainText(/transactional/i);
  });

  test('email subjects are written for people', issue(794), async ({ page }) => {
    await page.goto('/platform/email');
    await expect(page.getByRole('main')).not.toContainText(/\b(auth_verify|session_evicted)\b/);
  });
});
