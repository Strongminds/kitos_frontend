import { expect, fixture, test } from './support/fixtures';

test('change which system exposes an interface', async ({ page, open }) => {
  const updated = fixture('it-interfaces/it-interface');
  updated.exposedBySystem = { uuid: '33260834-333a-4820-8e1f-d1b05edf6dd0', name: 'System 2' };
  await open('/it-systems/it-interfaces', {
    'GET /odata/ItInterfaces': 'it-interfaces/odata/it-interfaces',
    'GET /api/v2/it-interfaces/permissions': 'shared/create-permissions',
    'GET /api/v2/it-interfaces/*/permissions': 'it-interfaces/it-interfaces-permissions',
    'GET /api/v2/it-interfaces/*': 'it-interfaces/it-interface',
    'GET /api/v2/it-interface-interface-types': 'it-interfaces/it-interfaces-types',
    'GET /api/v2/it-interface-interface-data-types': 'it-interfaces/it-interfaces-data-types',
    'GET /api/v2/internal/it-systems/search': 'it-system-catalog/it-systems-internal-search',
    'PATCH /api/v2/it-interfaces/*': { json: updated },
  });
  await page.getByText('Interface 1', { exact: true }).click();
  await page.getByTestId('interface-system').locator('input').click();
  const save = page.waitForRequest(request => request.method() === 'PATCH');
  await page.locator('ng-dropdown-panel').getByText('System 2').click();
  expect((await save).postDataJSON()).toEqual({ exposedBySystemUuid: '33260834-333a-4820-8e1f-d1b05edf6dd0' });
  await expect(page.getByTestId('interface-system')).toContainText('System 2');
});
