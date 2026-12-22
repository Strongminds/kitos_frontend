import { expect, test } from './support/fixtures';
import { usageRoutes } from './support/usage-routes';

test('local administrator renames the organization', async ({ page, open }) => {
  await open('/', {
    'GET /api/v2/internal/organizations/*/permissions': 'organizations/organization-permissions-local-admin',
    'PATCH /api/v2/internal/organizations/*/patch': { json: {} },
  });
  await page.getByTestId('profile-menu').hover();
  await page.getByTestId('local-admin-menu-item').click();
  const save = page.waitForRequest('**/organizations/*/patch');
  await page.getByTestId('name-input').locator('input').fill('Test Kommune');
  await page.getByTestId('info-title').click();
  expect((await save).postDataJSON()).toMatchObject({ name: 'Test Kommune' });
});

test('roll back a failed recommendation and show the retried change on the usage', async ({ page, open }) => {
  const field = { key: 'ItSystemUsages.organization.responsibleOrganization', enabled: true, recommended: true };
  const path = '/api/v2/internal/organizations/*/ui-customization/ItSystemUsages';
  let saved = false;
  let rejectNextSave = true;
  await open('/local-admin/system', {
    ...usageRoutes,
    'GET /api/v2/internal/organizations/*/permissions': 'organizations/organization-permissions-local-admin',
    'GET /api/v2/internal/organizations/*/system-usage-deletion-restriction': {
      json: { restrictSystemUsageDeletion: true },
    },
    ['GET ' + path]: () => ({ json: { module: 'ItSystemUsages', nodes: saved ? [field] : [] } }),
    ['PUT ' + path]: () => {
      if (rejectNextSave) {
        rejectNextSave = false;
        return { status: 500 };
      }
      saved = true;
      return { json: { module: 'ItSystemUsages', nodes: [field] } };
    },
  });
  const option = page.locator('.field-config-option').filter({ hasText: 'Ansvarlig organisationsenhed' });
  const recommended = option.locator('.recommended-checkbox input');
  const failure = page.waitForResponse(response => response.request().method() === 'PUT');
  await recommended.click();
  expect((await failure).status()).toBe(500);
  await expect(recommended).not.toBeChecked();
  const save = page.waitForRequest(request => request.method() === 'PUT');
  await recommended.check();
  expect((await save).postDataJSON().nodes).toContainEqual(field);
  await page.goto('/it-systems/it-system-usages');
  await page.getByText('System 3', { exact: true }).click();
  const tab = page.locator('app-navigation-drawer app-button').filter({ hasText: 'Organisation' });
  await expect(tab.locator('.recommended-badge')).toHaveText('✓');
});

test('hide the system module from organization navigation', async ({ page, open }) => {
  await open('/local-admin/system', {
    'GET /api/v2/internal/organizations/*/permissions': 'organizations/organization-permissions-local-admin',
    'GET /api/v2/internal/organizations/*/system-usage-deletion-restriction': { json: { restrictSystemUsageDeletion: true } },
    'PATCH /api/v2/internal/organizations/*/ui-root-config': 'local-admin/it-system/ui-root-config-no-system-module',
  });
  const item = page.getByTestId('it-system-nav-bar-item');
  await expect(item).toBeVisible();
  const save = page.waitForRequest(request => request.method() === 'PATCH');
  await page.getByTestId('toggle-module-button').click();
  expect((await save).postDataJSON().showItSystemModule).toBe(false);
  await expect(item).toBeHidden();
});
