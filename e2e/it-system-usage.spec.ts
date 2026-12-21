import type { Page } from '@playwright/test';
import { expect, fixture, test } from './support/fixtures';
import { usageRoutes } from './support/usage-routes';

const overview = '/it-systems/it-system-usages';

async function openTab(page: Page, tab: string) {
  await page.getByText('System 3', { exact: true }).click();
  await page.locator('app-navigation-drawer').getByText(tab, { exact: true }).click();
}

test('return to the overview when a usage cannot be read', async ({ page, open }) => {
  await open(overview, {
    ...usageRoutes,
    'GET /api/v2/it-system-usages/*/permissions': { json: { read: false, modify: false, delete: false } },
  });
  await page.getByText('System 3', { exact: true }).click();
  await expect(page.getByText('Du har ikke læseadgang til dette IT System')).toBeVisible();
  await expect(page.locator('h3')).toHaveText('IT Systemer i Fælles Kommune');
});

test('read-only access prevents editing, removal and contract creation', async ({ page, open }) => {
  await open(overview, {
    ...usageRoutes,
    'GET /api/v2/it-system-usages/*/permissions': { json: { read: true, modify: false, delete: false } },
    'GET /api/v2/it-contracts/permissions': { json: { create: false } },
  });
  await page.getByText('System 3', { exact: true }).click();
  await expect(page.locator('app-textbox').filter({ hasText: 'Systemnavn (lokalt)' }).locator('input')).toBeDisabled();
  await expect(page.getByText('Fjern anvendelse')).toHaveCount(0);
  await page.locator('app-navigation-drawer').getByText('Kontrakter').click();
  await expect(page.locator('app-empty-state').getByText(/Systemet er ikke omfattet af registreringer/)).toBeVisible();
  await expect(page.getByTestId('open-create-and-associate-contract-dialog-button')).toHaveCount(0);
});

test('a late autosave response preserves the latest technical types', async ({ page, open }) => {
  const usage = fixture('it-system-usage/it-system-usage');
  const types = ['A', 'B', 'C', 'D'].map((name, i) => ({
    name, description: 'Description of ' + name, uuid: '1a2b3c4d-0001-0001-0001-00000000000' + i,
  }));
  usage.general.technicalSystemTypes = [types[0]];
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  await open(overview, {
    ...usageRoutes,
    'GET /api/v2/it-system-usage-technical-system-types': { json: types },
    'GET /api/v2/it-system-usages/*': { json: usage },
    'PATCH /api/v2/it-system-usages/*': async request => {
      const ids = request.postDataJSON().general.technicalSystemTypeUuids;
      if (ids.length === 2) await delayed;
      const technicalSystemTypes = types.filter(type => ids.includes(type.uuid));
      return { json: { ...usage, general: { ...usage.general, technicalSystemTypes } } };
    },
  });
  await page.getByText('System 3', { exact: true }).click();
  const dropdown = page.locator('app-multi-select-dropdown').filter({ hasText: 'Tekniske systemtyper' });
  await dropdown.locator('.ng-select-container').click();
  const first = page.waitForRequest(request => request.method() === 'PATCH');
  await dropdown.locator('.ng-option').filter({ hasText: 'Description of B' }).click();
  const earlier = await first;
  try {
    expect(earlier.postDataJSON().general.technicalSystemTypeUuids).toEqual(types.slice(0, 2).map(t => t.uuid));
    const latest = page.waitForResponse(response => response.request().method() === 'PATCH');
    await dropdown.locator('.ng-option').filter({ hasText: 'Description of C' }).click();
    expect((await latest).request().postDataJSON().general.technicalSystemTypeUuids).toEqual(types.slice(0, 3).map(t => t.uuid));
  } finally {
    release();
  }
  const lateResponse = await earlier.response();
  expect(lateResponse).not.toBeNull();
  await lateResponse?.finished();
  await expect(dropdown.locator('.ng-value-label')).toHaveText([/^A/, /^B/, /^C/]);
  // A subsequent edit must include C even after the older response has been processed.
  const next = page.waitForRequest(request => request.method() === 'PATCH');
  await dropdown.locator('.ng-option').filter({ hasText: 'Description of D' }).click();
  expect((await next).postDataJSON().general.technicalSystemTypeUuids).toEqual(types.map(t => t.uuid));
});

test('classify personal data and record CPR numbers without losing legal data', async ({ page, open }) => {
  const usage = fixture('it-system-usage/gdpr/it-system-usage-full-gdpr');
  await open(overview, {
    ...usageRoutes,
    'GET /api/v2/it-system-usages/*': { json: usage },
    'GET /api/v2/it-system-usage-sensitive-personal-data-types': 'it-system-usage/it-system-usage-sensitive-personal-data-types',
    'GET /api/v2/it-system-usage-registered-data-category-types': 'it-system-usage/it-system-usage-registered-data-category-types',
    'GET /api/v2/it-system-usage-personal-data-deletion-deadline-types': { json: [] },
    'GET /api/v2/organizations/*/users': { json: [] },
    'PATCH /api/v2/it-system-usages/*': request => {
      Object.assign(usage.gdpr, request.postDataJSON().gdpr);
      return { json: usage };
    },
  });
  await openTab(page, 'GDPR');
  await page.getByTestId('data-sensitivity-accordion').click();
  const cpr = page.locator('app-checkbox').filter({ hasText: 'CPR-nr.' }).locator('input');
  await expect(cpr).toBeDisabled();
  const classification = page.waitForResponse(response => response.request().method() === 'PATCH');
  await page.getByText('Almindelige personoplysninger', { exact: true }).click();
  expect((await classification).request().postDataJSON().gdpr.dataSensitivityLevels.sort()).toEqual(['LegalData', 'PersonData']);
  const save = page.waitForRequest(request => request.method() === 'PATCH');
  await cpr.check();
  expect((await save).postDataJSON().gdpr.specificPersonalData).toEqual(['CprNumber']);
});

test('create an outgoing relation and keep its direction when editing', async ({ page, open }) => {
  const usage = fixture('it-system-usage/it-system-usage');
  usage.outgoingSystemRelations = [];
  const target = fixture('it-system-usage/it-system-usages-internal')[0];
  const relationId = '38177f5a-ea9e-46f2-8605-46605b5e3c00';
  await open(overview, {
    ...usageRoutes,
    'GET /api/v2/it-system-usages/*': { json: usage },
    'GET /api/v2/it-system-usages/*/incoming-system-relations': { json: [] },
    'GET /api/v2/it-system-usage-relation-frequency-types': { json: [] },
    'GET /api/v2/internal/it-system-usages/search': { json: [target] },
    'GET /api/v2/it-interfaces': { json: [] },
    'POST /api/v2/internal/it-system-usages/*/system-relations': request => {
      usage.outgoingSystemRelations = [{
        ...request.postDataJSON()[0], uuid: relationId,
        toSystemUsage: { uuid: target.uuid, name: target.systemContext.name },
      }];
      return { status: 204 };
    },
    ['PUT /api/v2/it-system-usages/*/system-relations/' + relationId]: { status: 204 },
  });
  await openTab(page, 'Relationer');
  await page.getByText('Opret relation').click();
  const dialog = page.locator('app-system-relation-dialog');
  await dialog.locator('[formname="systemUsage"] input').click();
  await page.locator('ng-dropdown-panel').getByText('System 1').click();
  await dialog.locator('[formname="systemRelationDirection"] input').click();
  await page.locator('ng-dropdown-panel').getByText('Udgående data').click();
  const create = page.waitForRequest('**/system-relations');
  await dialog.getByText('Tilføj').click();
  const expected = { toSystemUsageUuid: target.uuid, systemRelationDirection: 'OutgoingData' };
  expect((await create).postDataJSON()).toMatchObject([expected]);
  await page.locator('tr').filter({ hasText: 'System 1' }).locator('app-pencil-icon svg').click();
  await dialog.locator('textarea').fill('Revised description');
  const update = page.waitForRequest('**/system-relations/' + relationId);
  await dialog.getByText('Gem').click();
  expect((await update).postDataJSON()).toMatchObject({ ...expected, description: 'Revised description' });
});

test('send an immediate notification and find it in the usage history', async ({ page, open }) => {
  const sent = fixture('it-system-usage/notifications/it-system-usage-post-notification');
  const history = fixture('it-system-usage/notifications/it-system-usage-notifications');
  sent.uuid = '7232c452-c7d2-48aa-bf77-e5549c90a017';
  await open(overview, {
    ...usageRoutes,
    'GET /api/v2/internal/notifications/*': { json: history },
    'GET /api/v2/it-system-usage-role-types': 'it-system-usage/notifications/it-system-usage-role-types',
    'POST /api/v2/internal/notifications/ItSystemUsage/*/immediate': () => {
      history.unshift(sent);
      return { json: sent };
    },
  });
  await openTab(page, 'Advis');
  await page.getByTestId('add-notification-button').click();
  const recipient = page.getByTestId('recipient-dropdown').locator('input');
  await recipient.fill('test@test.dk');
  await recipient.press('Enter');
  await page.getByTestId('notification-type-dropdown').locator('input').click();
  await page.locator('ng-dropdown-panel').getByText('Straks').click();
  await page.getByTestId('subject-textbox').locator('input').fill('testSubject');
  await page.getByTestId('notifications-dialog').frameLocator('iframe').locator('body').fill('testBody');
  const submit = page.waitForRequest('**/immediate');
  await page.getByTestId('confirm-button').click();
  expect((await submit).postDataJSON().baseProperties).toMatchObject({
    subject: 'testSubject', body: expect.stringContaining('testBody'), receivers: { emailRecipients: [{ email: 'test@test.dk' }] },
  });
  await expect(page.locator('tr').filter({ hasText: 'testSubject' })).toBeVisible();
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
