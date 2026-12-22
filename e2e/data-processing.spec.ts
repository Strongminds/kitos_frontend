import { expect, test } from './support/fixtures';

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
