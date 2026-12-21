import { expect, fixture, test } from './support/fixtures';

test('stop using a catalog system in the current organization', async ({ page, open }) => {
  const systems = fixture('it-system-catalog/it-systems');
  const organization = fixture('organizations/organizations')[0].uuid;
  const system = systems.value[0];
  system.Usages[0].Organization.Uuid = organization;
  const remove = `/api/v2/internal/it-system-usages/system/${system.Uuid}/organization/${organization}`;
  const permissions = { create: false, delete: false };
  await open('/it-systems/it-system-catalog', {
    'GET /odata/ItSystems': { json: systems },
    'GET /api/v2/it-systems/permissions': 'shared/create-permissions',
    'GET /api/v2/business-types': 'shared/business-types',
    'GET /api/v2/it-system-usages/permissions': { json: permissions },
    'GET /api/v2/it-system-usages': { json: [{ uuid: '040c3098-45c7-4e25-9d10-1232918bfaa4' }] },
    ['DELETE ' + remove]: () => {
      system.Usages = [];
      return { status: 204 };
    },
  });
  const usage = page.locator('tr').filter({ hasText: 'System 1' }).getByRole('switch');
  await expect(usage).toHaveAttribute('aria-checked', 'true');
  await expect(usage).toBeDisabled();
  permissions.delete = true;
  await page.reload();
  await usage.click();
  const deleted = page.waitForResponse(remove);
  await page.getByRole('button', { name: 'Bekræft' }).click();
  expect((await deleted).status()).toBe(204);
  await expect(usage).toHaveAttribute('aria-checked', 'false');
});

test('moving a usage refreshes system deletion conflicts and resets acknowledgement', async ({ page, open }) => {
  const org = fixture('organizations/organizations')[0];
  const conflicts = {
    usingOrganizations: [org],
    childSystems: [{ uuid: 'a89c83f5-85ca-41b1-9c95-d5c83ce640b1', name: 'Child system' }],
    exhibitedInterfaces: [],
  };
  await open('/it-systems/it-system-catalog', {
    'GET /odata/ItSystems': 'it-system-catalog/it-systems',
    'GET /api/v2/it-systems/permissions': 'shared/create-permissions',
    'GET /api/v2/it-systems/*': 'it-system-catalog/it-system',
    'GET /api/v2/it-systems/*/permissions': {
      json: { read: true, delete: true, canDeleteWithConflicts: true, deletionConflicts: ['HasChildSystems'] },
    },
    'GET /api/v2/business-types': 'shared/business-types',
    'GET /api/v2/kle-options/': 'it-system-catalog/kle/kles',
    'GET /api/v2/internal/it-systems/search': 'it-system-catalog/it-systems-v2',
    'GET /api/v2/internal/it-systems/*/conflicts': { json: conflicts },
    'GET /api/v2/it-system-usages/permissions': 'shared/create-permissions',
    'GET /api/v2/it-system-usages': { json: [] },
    'GET /api/v2/internal/it-system-usages/migration/permissions': 'it-system-catalog/migration-permissions',
    'GET /api/v2/internal/it-system-usages/migration/unused-it-systems': 'it-system-catalog/it-systems-v2',
    'GET /api/v2/internal/it-system-usages/search': 'it-system-usage/it-system-usages-v2',
    'GET /api/v2/internal/it-system-usages/*/migration': 'it-system-catalog/migration',
    'POST /api/v2/internal/it-system-usages/*/migration': () => {
      conflicts.usingOrganizations = [];
      return { status: 204 };
    },
  });
  await page.getByText('System 1', { exact: true }).click();
  await page.getByTestId('delete-it-system-button').click();
  const dialog = page.locator('app-delete-system-dialog');
  const remove = dialog.getByRole('button', { name: 'Slet', exact: true });
  const acknowledgement = dialog.getByRole('checkbox');
  await expect(dialog).toContainText('Child system');
  await expect(remove).toBeDisabled();
  await acknowledgement.check();
  await expect(remove).toBeEnabled();
  await dialog.getByRole('button', { name: 'Flyt anvendelse for ' + org.name }).click();
  await page.getByTestId('connected-dropdown-selector').locator('input').fill('System 2');
  await page.locator('ng-dropdown-panel').getByText('System 2').click();
  await page.getByTestId('confirm-button').click();
  const move = page.waitForRequest(request => request.method() === 'POST');
  await page.getByTestId('execute-migration-button').click();
  expect(new URL((await move).url()).searchParams.get('toSystemUuid')).toBe('ede11fff-cf8d-4fb4-8b89-d8822cce64b0');
  await expect(dialog).not.toContainText(org.name);
  await expect(dialog).toContainText('Child system');
  await expect(acknowledgement).not.toBeChecked();
  await expect(remove).toBeDisabled();
});
