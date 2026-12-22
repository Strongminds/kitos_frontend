import { expect, test } from './support/fixtures';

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
