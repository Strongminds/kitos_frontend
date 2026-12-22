import { test as base, expect, type Request } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export { expect };

export function fixture(name: string) {
  return JSON.parse(readFileSync(join(__dirname, '..', 'fixtures', name + '.json'), 'utf8'));
}

type Reply = { status?: number; json?: unknown };
type Routes = Record<string, string | Reply | ((request: Request) => Reply | Promise<Reply>)>;

const defaults: Routes = {
  'GET /api/authorize': 'shared/authorize',
  'GET /api/authorize/antiforgery': 'shared/antiforgery',
  'GET /api/v2/internal/public-messages': 'shared/public-messages',
  'GET /api/v2/organizations': 'organizations/organizations',
  'GET /api/v2/organizations/*/organization-units': 'organizations/organization-units-hierarchy',
  'GET /api/v2/internal/organization/*/users/*/default-unit': { status: 400 },
  'GET /api/v2/internal/alerts/organization/*/user/*/*': { json: [] },
  'GET /api/v2/internal/organizations/*/ui-root-config': 'shared/ui-root-config',
  'GET /api/v2/internal/organizations/*/ui-customization/ItSystemUsages': 'shared/it-system-usage-ui-customization',
  'GET /api/v2/internal/organizations/*/ui-customization/ItContracts': 'shared/it-contracts-ui-customization',
  'GET /api/v2/internal/organizations/*/ui-customization/DataProcessingRegistrations': 'shared/data-processing-ui-customization',
  'GET /api/v2/internal/organizations/*/grid/permissions': { status: 404 },
  'GET /api/v2/internal/organizations/*/grid/*/*': { status: 404 },
};

type Open = (path: string, routes: Routes) => Promise<void>;

export const test = base.extend<{ open: Open }>({
  open: async ({ page }, use) => {
    const unexpected: string[] = [];
    await use(async (path, routes) => {
      // Match method and path only. Each * stands for one path segment.
      const handlers = Object.entries({ ...defaults, ...routes }).map(([pattern, reply]) => ({
        matches: new RegExp('^' + pattern.replaceAll('*', '[^/]+') + '$', 'i'),
        reply,
      }));
      await page.route(/\/(api|odata)\//i, async (route, request) => {
        const key = request.method() + ' ' + new URL(request.url()).pathname;
        const reply = handlers.find(({ matches }) => matches.test(key))?.reply;
        if (!reply) {
          unexpected.push(key);
          return route.abort();
        }
        if (typeof reply === 'function') return route.fulfill(await reply(request));
        await route.fulfill(typeof reply === 'string' ? { json: fixture(reply) } : reply);
      });
      await page.goto(path);
    });
    expect(unexpected, 'Unmocked API calls').toEqual([]);
  },
});
