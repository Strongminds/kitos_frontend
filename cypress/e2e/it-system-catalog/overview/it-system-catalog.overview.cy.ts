const organizationUuid = '3dc52c64-3706-40f4-bf58-45035bb376da';

describe('it-system-catalog', () => {
  beforeEach(() => {
    cy.requireIntercept();
    cy.fixture('it-system-catalog/it-systems.json').then((systems) => {
      systems.value[0].Usages[0].Organization.Uuid = organizationUuid;
      cy.intercept({ method: 'GET', pathname: '/odata/ItSystems' }, { body: systems });
    });
    cy.intercept('/api/v2/it-systems/permissions*', { fixture: 'shared/create-permissions.json' });
    cy.intercept('/api/v2/internal/organizations/*/grid/permissions', { statusCode: 404, body: {} });
    cy.intercept('/api/v2/internal/organizations/*/grid/*/*', { statusCode: 404, body: {} });
    cy.intercept('/api/v2/business-types*', []);
    cy.setup(true, 'it-systems/it-system-catalog');
  });

  it('can migrate usage if global admin', () => {
    const connectedDropdown = 'connected-dropdown-selector';
    cy.intercept('/api/v2/internal/it-system-usages/migration/permissions', {
      fixture: './it-system-catalog/migration-permissions.json',
    });
    cy.intercept('api/v2/internal/it-system-usages/migration/unused-it-systems?organizationUuid=**', {
      fixture: './it-system-catalog/it-systems-v2.json',
    });
    cy.intercept('/api/v2/internal/it-system-usages/search*', {
      fixture: './it-system-usage/it-system-usages-v2.json',
    });
    cy.intercept('GET', 'api/v2/internal/it-system-usages/*/migration?*', {
      fixture: './it-system-catalog/migration.json',
    });
    cy.intercept('POST', 'api/v2/internal/it-system-usages/*/migration?*', {
      fixture: '',
    }).as('executeMigration');

    cy.getByDataCy('grid-usages-link').first().click();
    cy.getByDataCy('migrate-button').first().click();
    cy.getByDataCy(connectedDropdown).type('System 2');
    cy.dropdownByCy(connectedDropdown, 'System 2', true);
    cy.getByDataCy('confirm-button').click();
    cy.getByDataCy('execute-migration-button').click();

    const system2Uuid = 'ede11fff-cf8d-4fb4-8b89-d8822cce64b0';
    cy.wait('@executeMigration').then((interception) => {
      expect(interception.request.query['toSystemUuid']).to.equal(system2Uuid);
    });
  });

  it('can show IT system usage grid', () => {
    cy.get('h3').should('have.text', 'IT Systemkatalog');

    cy.contains('System 1');
    cy.contains('System 2');
  });

  it('enables taking a system into or out of use according to its collection permissions', () => {
    const usageUuid = '040c3098-45c7-4e25-9d10-1232918bfaa4';
    const systemUuid = '8d843a6f-2424-43d6-90b8-916a72e615ce';
    const usageSwitch = (systemName: string) => cy.contains('td', systemName).closest('tr').find('[role="switch"]');
    let permissions = { create: true, delete: false };

    cy.intercept('GET', '/api/v2/it-system-usages/permissions?organizationUuid=*', (request) => {
      request.reply({ body: permissions });
    }).as('collectionPermissions');
    cy.intercept(
      { method: 'GET', pathname: '/api/v2/it-system-usages', query: { organizationUuid, systemUuid } },
      { body: [{ uuid: usageUuid }] },
    );
    cy.intercept('DELETE', `/api/v2/internal/it-system-usages/system/${systemUuid}/organization/${organizationUuid}`, {
      statusCode: 204,
    }).as('deleteUsage');

    cy.reload();
    cy.wait('@collectionPermissions');
    usageSwitch('System 1').should('have.attr', 'aria-checked', 'true');
    usageSwitch('System 1').should('have.attr', 'aria-disabled', 'true');
    usageSwitch('System 2').should('not.have.attr', 'aria-disabled');
    usageSwitch('System 1').click({ force: true });
    cy.get('app-icon-confirmation-dialog').should('not.exist');
    cy.get('@deleteUsage.all').should('have.length', 0);

    cy.then(() => {
      permissions = { create: false, delete: true };
    });
    cy.reload();
    cy.wait('@collectionPermissions');
    usageSwitch('System 2').should('have.attr', 'aria-disabled', 'true');
    usageSwitch('System 1').should('not.have.attr', 'aria-disabled');
    usageSwitch('System 1').click();
    cy.get('app-icon-confirmation-dialog').contains('button', 'Bekræft').click();
    cy.wait('@deleteUsage');
  });

  it('cant create if name already exists', () => {
    cy.intercept('/api/v2/internal/it-systems/search*', {
      fixture: './it-system-catalog/it-systems-v2.json',
    }).as('checkNameExists');
    cy.getByDataCy('grid-options-button').click().click();
    cy.getByDataCy('create-button').click();
    cy.inputByCy('create-name').type('System 1');
    // The name field debounces before calling the backend to verify if the name already exists
    cy.wait('@checkNameExists');
    cy.getByDataCy('name-error').should('exist');
  });

  it('Can show DBS fields in grid', () => {
    cy.getByDataCy('column-config-button').click();
    cy.contains('DBS Navn').click();
    cy.contains('DBS Databehandler').click();
    cy.getByDataCy('column-config-dialog-save-button').click();

    cy.contains('DBS navn 123');
    cy.contains('DBS databehandler navn 123');
  });
});
