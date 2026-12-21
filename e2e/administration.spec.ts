import { usageRoutes } from './usage-routes';
import { expect, test } from './fixtures';

const userRoutes = {
  'GET /odata/GetUsersByUuid*': 'organizations/users/organization-odata-users',
  'GET /api/v2/internal/organization/*/users/permissions': 'organizations/users/org-users-permissions',
  'GET /api/v2/data-processing-registration-role-types': 'dpr/data-processing-registration-role-types',
  'GET /api/v2/it-contract-role-types': 'it-contracts/notifications/it-contract-role-types',
  'GET /api/v2/it-system-usage-role-types': 'it-system-usage/notifications/it-system-usage-role-types',
  'GET /api/v2/organization-unit-role-types': 'organizations/organization-unit-roles',
  'GET /api/v2/internal/organization/*/users/find-any-by-email': { json: null },
};

test('replace a local administrator role with contract administrator', async ({ page, open }) => {
  await open('/organization/users', {
    ...userRoutes,
    'PATCH /api/v2/internal/organization/*/users/*/patch': { json: {} },
  });
  await page.locator('tr').filter({ hasText: 'local-local-admin-user@kitos.dk' }).getByTestId('grid-edit-button').click();
  await page.getByTestId('roles-dropdown').locator('.ng-select-container').click();
  await page.getByTestId('contract-admin-option').click();
  await page.getByTestId('local-admin-option').click();
  const save = page.waitForRequest('**/users/*/patch');
  await page.getByTestId('save-button').click();
  expect((await save).postDataJSON().roles.sort()).toEqual(['ContractModuleAdmin', 'User']);
});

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

test('grant global administrator access to an existing user', async ({ page, open }) => {
  const grant = '/api/v2/internal/users/global-admins/47a6972c-7cee-4560-a5b2-6d3803966208';
  await open('/global-admin/global-admins', {
    'GET /api/v2/internal/users/global-admins': 'global-admin/global-admins',
    'GET /api/v2/internal/users/search': 'global-admin/users',
    ['POST ' + grant]: { json: { name: 'Api User', email: 'local-api-user@kitos.dk' } },
  });
  await page.getByTestId('add-global-admin-button').click();
  await page.getByTestId('add-global-admin-dropdown').locator('input').click();
  await page.locator('ng-dropdown-panel').getByText('Api User').click();
  await page.getByTestId('add-global-admin-dialog-button').click();
  await expect(page.locator('tbody').getByText('local-api-user@kitos.dk')).toBeVisible();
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

test('organization administrators cannot grant local administrator rights', async ({ page, open }) => {
  await open('/organization/users', {
    ...userRoutes,
    'GET /api/authorize': 'shared/authorize-organization-admin',
  });
  await page.getByTestId('grid-edit-button').first().click();
  await page.getByTestId('roles-dropdown').locator('.ng-select-container').click();
  await expect(page.getByTestId('local-admin-option').locator('input')).toBeDisabled();
  await expect(page.getByTestId('contract-admin-option').locator('input')).toBeEnabled();
});

test('create an organization user with contract access', async ({ page, open }) => {
  await open('/organization/users', {
    ...userRoutes,
    'POST /api/v2/internal/organization/*/users/create': { json: {} },
  });
  await page.getByTestId('grid-options-button').hover();
  await page.getByTestId('create-button').click();
  const email = 'new-user@example.com';
  for (const [id, value] of Object.entries({ email, 'repeat-email': email, 'first-name': 'New', 'last-name': 'User' })) {
    await page.getByTestId(id).locator('input').fill(value);
  }
  await page.locator('app-dialog [formname="roles"] .ng-select-container').click();
  await page.getByTestId('contract-admin-option').click();
  await page.getByTestId('first-name').click();
  const save = page.waitForRequest('**/users/create');
  await page.getByTestId('create-user-button').click();
  expect((await save).postDataJSON()).toMatchObject({ email, roles: expect.arrayContaining(['ContractModuleAdmin']) });
  await expect(page.getByTestId('create-user-button')).toBeHidden();
});

test('confirm transferring registrations to the selected unit', async ({ page, open }) => {
  const units = '/api/v2/internal/organizations/*/organization-units/*';
  await open('/organization/structure', {
    ['GET ' + units + '/permissions']: 'organizations/organization-unit-permissions',
    ['GET ' + units + '/registrations']: 'organizations/organization-units-registration',
    ['GET ' + units + '/roles']: { json: [] },
    'GET /api/v2/organization-unit-role-types': 'organizations/organization-unit-roles',
    ['PUT ' + units + '/registrations']: { status: 204 },
  });
  await page.getByTestId('edit-button').click();
  await page.getByTestId('select-all-button').click();
  await page.getByTestId('transfer-to-unit-select').locator('input').click();
  await page.locator('ng-dropdown-panel').getByText('Test - 1', { exact: true }).click();
  await page.getByTestId('transfer-selected-button').click();
  const dialog = page.locator('app-confirmation-dialog');
  await expect(dialog).toContainText('Vil du overføre de valgte registreringer?');
  const transfer = page.waitForRequest(request => request.method() === 'PUT');
  await dialog.getByText('Ja', { exact: true }).click();
  expect((await transfer).postDataJSON()).toMatchObject({
    targetUnitUuid: 'f4db9743-41e3-4a7a-ad62-683d10abe418',
    organizationUnitRights: [2],
    itContractRegistrations: [1],
  });
});

test('organization deletion requires acknowledging dependencies and confirming', async ({ page, open }) => {
  let deletes = 0;
  await open('/global-admin/organizations', {
    'GET /odata/Organizations': 'global-admin/organizations',
    'GET /api/v2/internal/organizations/global-option-types/country-codes': 'global-admin/country-codes',
    'GET /api/v2/internal/organizations/*/conflicts': 'global-admin/with-conflicts',
    'DELETE /api/v2/internal/organizations/*/delete': () => {
      deletes++;
      return { status: 204 };
    },
  });
  await page.getByTestId('grid-delete-button').first().click();
  const remove = page.getByTestId('delete-org-dialog-button');
  await expect(page.getByTestId('consequence-checkbox')).toBeVisible();
  await expect(remove.locator('button')).toBeDisabled();
  await page.getByTestId('consequence-checkbox').click();
  await remove.click();
  await expect(page.getByTestId('confirm-button')).toBeVisible();
  expect(deletes).toBe(0);
  await page.getByTestId('confirm-button').click();
  await expect.poll(() => deletes).toBe(1);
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
