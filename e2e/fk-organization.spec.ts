import { expect, fixture, test } from './support/fixtures';

const sync = '/api/v2/internal/organizations/*/sts-organization-synchronization';
const users = '/api/v2/internal/organization/*/users';
const connection = {
  'GET /api/v2/internal/organizations/*/permissions': 'organizations/organization-permissions-local-admin',
  ['GET ' + sync + '/connection-status']: 'local-admin/fk-org/existing-connection-status',
  ['GET ' + sync + '/connection/change-log']: 'local-admin/fk-org/changelog',
};

test('connect FK Organisation with a two-level synchronization limit', async ({ page, open }) => {
  const status = { json: fixture('local-admin/fk-org/empty-connection-status') };
  await open('/local-admin/import', {
    ...connection,
    ['GET ' + sync + '/connection-status']: status,
    ['GET ' + sync + '/snapshot']: 'local-admin/fk-org/snapshot',
    ['POST ' + sync + '/connection']: () => {
      status.json = fixture('local-admin/fk-org/existing-connection-status');
      return { status: 204 };
    },
  });
  await page.getByTestId('create-sts-connection').click();
  await expect(page.getByText('Test grandchild')).toBeVisible();
  await page.getByTestId('levels-input').locator('input').fill('2');
  await page.getByTestId('auto-updates-checkbox').getByRole('checkbox').check();
  await expect(page.getByText('Test child 1')).toBeVisible();
  await expect(page.getByText('Test grandchild')).toHaveCount(0);
  const connect = page.waitForRequest('**/sts-organization-synchronization/connection');
  await page.getByTestId('proceed-button').click();
  const settings = (await connect).postDataJSON();
  expect(settings.subscribeToUpdates).toBe(true);
  // The numeric input currently serializes the selected depth as a string.
  expect(Number(settings.synchronizationDepth)).toBe(2);
  await expect(page.getByTestId('edit-sts-connection')).toBeVisible();
});

test('transfer roles before bulk access removal and keep unresolved changes pending', async ({ page, open }) => {
  const changes = ['Test Bruger', 'Eksempel Bruger'].map((userName, i) => ({
    uuid: 'change-' + i, externalUserUuid: 'external-' + i, externalMessageId: 'message-' + i, userName, email: 'user' + i + '@example.com',
    userUuid: 'd8a38b12-e702-48a8-962c-e97890b4be1' + i,
    changeType: 'Deleted', status: 'Pending', occurredAt: '2026-09-28T12:00:00Z', receivedAt: '2026-09-29T12:00:00Z',
  }));
  const role = { uuid: '071119f8-6c30-4aac-9d2b-12f66d8490dc', name: 'Chef' };
  const recipient = { uuid: '7a2b9308-1e8f-4018-9250-760c847c4b53', name: 'Modtager Bruger', email: 'recipient@example.com' };
  const right = { assignmentId: 11, roleId: 1, roleUuid: role.uuid, roleName: role.name, entityUuid: 'unit-1', entityName: 'Enhed 1' };
  let transferred = false;
  let resolved = false;
  await open('/local-admin/import', {
    ...connection,
    ['GET ' + sync + '/users/connection-status']: 'local-admin/fk-org/users-connection-status-connected',
    ['GET ' + users + '/permissions']: 'organizations/users/org-users-permissions',
    'GET /api/v2/organization-unit-role-types': { json: [role] },
    'GET /api/v2/it-system-usage-role-types': { json: [] },
    'GET /api/v2/it-contract-role-types': { json: [] },
    'GET /api/v2/data-processing-registration-role-types': { json: [] },
    'GET /api/v2/organizations/*/users': { json: [recipient] },
    ['GET ' + users + '/external-changes']: () => {
      const items = resolved ? [changes[1]] : changes;
      return { json: { items, total: items.length, pendingCount: items.length } };
    },
    ['POST ' + users + '/deletion-review']: request => {
      const requested = changes.filter(change => request.postDataJSON().userUuids.includes(change.userUuid));
      return { json: {
        missingUserUuids: [],
        users: requested.map(({ userUuid, userName }) => ({
          userUuid, displayName: userName, systemRights: [], contractRights: [], dataProcessingRights: [],
          unitRights: userUuid === changes[0].userUuid && !transferred ? [right] : [],
        })),
      } };
    },
    ['POST ' + users + '/' + changes[0].userUuid + '/transfer-roles/' + recipient.uuid]: () => {
      transferred = true;
      return { json: {} };
    },
    ['POST ' + users + '/external-changes/resolve']: () => {
      resolved = true;
      return { json: {} };
    },
    ['GET ' + users + '/external-changes/change-0']: { json: { ...changes[0], status: 'Applied' } },
    ['GET ' + users + '/external-changes/change-1']: { json: changes[1] },
  });
  await page.getByTestId('import-users-tab').click();
  await page.getByTestId('external-changes-accordion').locator('mat-expansion-panel-header').click();
  const grid = page.getByTestId('external-changes-grid');
  await expect(grid).toContainText('Test Bruger');
  await page.getByTestId('select-all').click();
  await page.getByTestId('bulk-apply').click();
  const finish = page.getByTestId('complete-batch-review').locator('button');
  await expect(finish).toBeDisabled();
  await page.getByTestId('deletion-review-row').filter({ hasText: 'Test Bruger' }).getByTestId('review-user').click();
  await page.getByTestId('select-all-bulk-action-button').click();
  await page.locator('app-user-dropdown ng-select input').click();
  await page.locator('ng-dropdown-panel').getByText('Modtager Bruger').click();
  const transfer = page.waitForRequest('**/transfer-roles/*');
  await page.getByTestId('bulk-action-dialog').locator('.perform-action-button').click();
  expect((await transfer).postDataJSON().unitRights).toMatchObject([{ roleId: 11 }]);
  await finish.click();
  await expect(page.getByTestId('confirm-dialog')).toContainText('Fjern brugernes adgang');
  expect(resolved).toBe(false);
  const apply = page.waitForRequest('**/external-changes/resolve');
  await page.getByTestId('confirm-button').click();
  expect((await apply).postDataJSON()).toEqual({ changeUuids: ['change-0', 'change-1'], apply: true });
  await expect(page.getByText('1 af 2 ændringer blev behandlet.', { exact: false })).toBeVisible();
  await expect(grid).not.toContainText('Test Bruger');
  await expect(grid).toContainText('Eksempel Bruger');
});
