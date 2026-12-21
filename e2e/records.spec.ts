import { usageRoutes } from './usage-routes';
import { expect, fixture, test } from './fixtures';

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

test('create a contract linked to the selected system usage', async ({ page, open }) => {
  const contracts = { json: [] };
  const created = fixture('it-contracts/it-contracts-with-newly-associated-contract');
  await open('/it-systems/it-system-usages', {
    ...usageRoutes,
    'GET /api/v2/it-contracts': contracts,
    'POST /api/v2/it-contracts': () => {
      contracts.json = created;
      return { json: created[0] };
    },
  });
  await page.getByText('System 3', { exact: true }).click();
  await page.locator('app-navigation-drawer').getByText('Kontrakter').click();
  await page.getByTestId('open-create-and-associate-contract-dialog-button').click();
  await page.getByTestId('contract-name-input').locator('input').fill('New contract');
  const save = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/it-contracts'));
  await page.getByTestId('create-and-associate-contract-button').click();
  const request = await save;
  expect(request.postDataJSON()).toMatchObject({
    name: 'New contract',
    systemUsageUuids: [fixture('it-system-usage/it-system-usage').uuid],
  });
  await expect(page.getByText('New contract', { exact: true })).toBeVisible();
});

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

test('select the main contract for a data processing registration', async ({ page, open }) => {
  await open('/data-processing', {
    'GET /odata/DataProcessingRegistrationReadModels': 'dpr/data-processings-odata',
    'GET /api/v1/data-processing-registration/available-options-in/organization/*': 'dpr/data-processing-options',
    'GET /api/v2/data-processing-registrations/permissions': 'shared/create-permissions',
    'GET /api/v2/data-processing-registrations/*/permissions': 'shared/permissions',
    'GET /api/v2/data-processing-registrations/*': 'dpr/data-processing-registration',
    'GET /api/v2/data-processing-registration-basis-for-transfer-types': 'dpr/choice-types/basis-for-transfer-types',
    'GET /api/v2/data-processing-registration-data-responsible-types': 'dpr/choice-types/data-responsible-types',
    'PATCH /api/v2/data-processing-registrations/*': 'dpr/data-processing-registration-patch',
  });
  await page.getByText('Dpa 1', { exact: true }).click();
  await page.locator('app-navigation-drawer').getByText('IT Kontrakter').click();
  await page.getByTestId('dpr-main-contract').locator('input').click();
  const save = page.waitForRequest(request => request.method() === 'PATCH');
  await page.locator('ng-dropdown-panel').getByText('DefaultTestItContract').click();
  expect((await save).postDataJSON()).toMatchObject({ general: { mainContractUuid: 'c06074f6-6a3c-43b9-862e-47ea6421d1e0' } });
});

const contractRoutes = {
  'GET /odata/ItContractOverviewReadModels': 'it-contracts/it-contracts',
  'GET /api/v2/it-contracts/permissions': 'shared/create-permissions',
  'GET /api/v2/internal/it-contracts/grid-roles/*': 'it-contracts/grid-roles',
  'GET /api/v2/it-contract-contract-types': 'it-contracts/choice-types/contract-types',
  'GET /api/v2/it-contract-contract-template-types': 'it-contracts/choice-types/contract-templates',
  'GET /api/v2/it-contract-criticality-types': 'it-contracts/choice-types/criticality-types',
  'GET /api/v2/it-contract-procurement-strategy-types': 'it-contracts/choice-types/procurement-strategies',
  'GET /api/v2/it-contract-purchase-types': 'it-contracts/choice-types/purchase-types',
  'GET /api/v2/it-contract-agreement-extension-option-types': 'it-contracts/choice-types/extension-options',
  'GET /api/v2/it-contract-notice-period-month-types': 'it-contracts/choice-types/notice-period-month-types',
  'GET /api/v2/it-contract-payment-frequency-types': 'it-contracts/choice-types/frequency-types',
  'GET /api/v2/it-contract-payment-model-types': 'it-contracts/choice-types/payment-model',
  'GET /api/v2/it-contract-price-regulation-types': 'it-contracts/choice-types/price-regulation-types',
  'GET /api/v2/it-contracts': 'it-contracts/it-contracts-by-it-system-usage-uuid',
  'GET /api/v2/it-contracts/*': 'it-contracts/it-contract',
  'GET /api/v2/it-contracts/*/permissions': 'it-contracts/it-contract-permissions',
  'GET /api/v2/internal/it-contracts/applied-procurement-plans/*': { json: [] },
  'GET /api/v2/organizations/*/users': 'organizations/organization-users',
};

test('add backup to the services covered by a contract', async ({ page, open }) => {
  await open('/it-contracts', {
    ...contractRoutes,
    'GET /api/v2/it-contract-agreement-element-types': 'it-contracts/choice-types/agreement-elements',
    'GET /api/v2/internal/it-system-usages/relations/*': 'it-contracts/it-contract-system-relations',
    'PATCH /api/v2/it-contracts/*': 'it-contracts/it-contract',
  });
  await page.getByText('Contract 1', { exact: true }).click();
  await page.locator('app-navigation-drawer').getByText('IT Systemer').click();
  await page.getByTestId('add-agreement-element-button').click();
  await page.getByTestId('agreement-elements-dropdown').locator('input').click();
  await page.locator('ng-dropdown-panel').getByText('Backup').click();
  const save = page.waitForRequest(request => request.method() === 'PATCH');
  await page.getByTestId('confirm-button').click();
  expect((await save).postDataJSON().general.agreementElementUuids.sort()).toEqual([
    'aceaaf46-3c55-45d7-81bc-96925b3fc403',
    'b8fdc821-8193-4898-8e04-644e9e1d917d',
  ]);
});

test('save the first invoice date without losing the second billing period', async ({ page, open }) => {
  const contract = fixture('it-contracts/it-contract');
  contract.paymentModel.invoiceFrequency = 'HalfYearly';
  contract.paymentModel.invoiceDates = [{ period: 2, date: '2030-11-26' }];
  await page.clock.setFixedTime(new Date('2030-01-01T12:00:00Z'));
  await open('/it-contracts', {
    ...contractRoutes,
    'GET /api/v2/it-contracts/*': { json: contract },
    'PATCH /api/v2/it-contracts/*': request => {
      Object.assign(contract.paymentModel, request.postDataJSON().paymentModel);
      return { json: contract };
    },
  });
  await page.getByText('Contract 1', { exact: true }).click();
  await page.locator('app-navigation-drawer').getByText('Økonomi').click();
  const firstDate = page.getByTestId('contract-invoice-date-1').locator('input');
  const save = page.waitForRequest(request => request.method() === 'PATCH');
  await firstDate.pressSequentially('01-05-2030');
  await firstDate.blur();
  expect((await save).postDataJSON().paymentModel).toMatchObject({
    invoiceFrequency: 'HalfYearly',
    invoiceDates: [
      { period: 1, date: 'Wed May 01 2030' },
      { period: 2, date: 'Tue Nov 26 2030' },
    ],
  });
  await page.reload();
  await expect(firstDate).toHaveValue('01-05-2030');
  await expect(page.getByTestId('contract-invoice-date-2').locator('input')).toHaveValue('26-11-2030');
});

test('clearing a contract supplier survives a reload', async ({ page, open }) => {
  const contract = fixture('it-contracts/it-contract');
  contract.uuid = 'aa4d6fd4-51c8-4744-afbf-6783fc16a565';
  await open('/it-contracts', {
    ...contractRoutes,
    'GET /api/v2/it-contracts/*': { json: contract },
    'PATCH /api/v2/it-contracts/*': () => {
      contract.supplier.organization = null;
      contract.supplier.isInternal = false;
      return { json: contract };
    },
  });
  await page.getByText('Contract 1', { exact: true }).click();
  const supplier = page.getByTestId('contract-supplier');
  await expect(supplier).toContainText('Organisation 1');
  const save = page.waitForRequest(request => request.method() === 'PATCH');
  await supplier.locator('.ng-clear-wrapper').click();
  expect((await save).postDataJSON().supplier).toEqual({ organizationUuid: null, isInternal: false });
  await page.reload();
  await expect(supplier.locator('ng-select')).toBeVisible();
  await expect(supplier.locator('.ng-value')).toHaveCount(0);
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
