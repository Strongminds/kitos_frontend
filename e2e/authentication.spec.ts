import { expect, fixture, test } from './support/fixtures';
import { usageRoutes } from './support/usage-routes';

const anonymous = { status: 401, json: fixture('shared/authorize-401') };

test('sign in, switch organization and sign out', async ({ page, open }) => {
  await open('/', {
    'GET /api/authorize': anonymous,
    ...usageRoutes,
    'POST /api/authorize': 'shared/authorize',
    'GET /api/v2/organizations': 'organizations/organizations-multiple',
    'POST /api/authorize/log-out': 'shared/authorize-401',
  });
  await page.getByTestId('accordion-header').click();
  await page.locator('input[type=email]').fill('test@test.com');
  await page.locator('input[type=password]').fill('123456');
  await page.getByTestId('login-button').click();

  const profile = page.getByTestId('profile-menu');
  async function chooseOrganization(organization: string) {
    await page.locator('app-dialog ng-select input').click();
    await page.locator('ng-dropdown-panel').getByText(organization, { exact: true }).click();
    await expect(page.locator('app-nav-bar')).toContainText(organization);
  }

  await chooseOrganization('Organisation 2');
  await page.getByText('IT Systemer', { exact: true }).click();
  await page.getByText('System 3', { exact: true }).click();
  await expect(page.getByText('Systeminformation', { exact: true })).toBeVisible();
  await profile.hover();
  await page.getByText('Skift organisation').click();
  await chooseOrganization('Organisation 1');
  await expect(page.locator('h3')).toHaveText('IT Systemer i Organisation 1');
  await expect(page.getByText('Systeminformation', { exact: true })).toHaveCount(0);
  await profile.hover();
  await page.getByText('Log ud').click();
  await expect(page.getByTestId('accordion-header')).toBeVisible();
});

test('request and complete a password reset', async ({ page, open }) => {
  await open('/', {
    'GET /api/authorize': anonymous,
    'GET /api/v2/internal/users/password-reset/valid': { json: { email: 'jens@jensen.dk' } },
    'POST /api/v2/internal/users/password-reset/valid': { status: 204 },
    'POST /api/v2/internal/users/password-reset/create': { status: 204 },
  });
  await page.getByTestId('accordion-header').click();
  await page.getByTestId('go-to-reset-password-text').click();
  await page.getByTestId('send-request-email').locator('input').fill('jens@jensen.dk');
  const reset = page.waitForRequest('**/password-reset/create');
  await page.getByTestId('send-request-button').click();
  expect((await reset).postDataJSON()).toEqual({ email: 'jens@jensen.dk' });
  await expect(page.locator('app-popup-message')).toBeVisible();
  await page.goto('/reset-password/valid');
  await expect(page.getByTestId('email').locator('input')).toHaveValue('jens@jensen.dk');
  const password = 'Example-Password-352!';
  for (const id of ['password', 'confirm-password']) {
    await page.getByTestId(id).locator('input').fill(password);
  }
  const submit = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/password-reset/valid'));
  await page.getByTestId('reset-password-button').click();
  expect((await submit).postDataJSON().password).toBe(password);
  await expect(page.locator('app-popup-message')).toBeVisible();
});

test('an expired reset link cannot change a password', async ({ page, open }) => {
  await open('/reset-password/expired', {
    'GET /api/authorize': anonymous,
    'GET /api/v2/internal/users/password-reset/expired': { status: 404, json: {} },
  });
  await expect(page.getByTestId('non-existant-id-text')).toBeVisible();
  await expect(page.getByTestId('reset-password-button')).toHaveCount(0);
});
