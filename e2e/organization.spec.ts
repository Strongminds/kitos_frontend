import { expect, test } from './support/fixtures';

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
