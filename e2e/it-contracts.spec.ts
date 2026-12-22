import { expect, fixture, test } from './support/fixtures';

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
