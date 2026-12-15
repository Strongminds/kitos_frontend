const regularOptionTypesSegment = 'Lokal tilpasning af udfaldsrum';
const deletionRestrictionUrl = '/api/v2/internal/organizations/*/system-usage-deletion-restriction';

const deletionRestrictionButton = () => cy.getByDataCy('restrict-system-usage-deletion').find('button');
const deletionRestrictionCheckbox = () => cy.getByDataCy('restrict-system-usage-deletion').find('input[type="checkbox"]');

describe('local-admin it system usage', () => {
  beforeEach(() => {
    cy.requireIntercept();

    cy.intercept('api/v2/internal/it-systems/*/local-option-types/business-types', {
      fixture: './local-admin/it-system/business-types.json',
    });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/archive-types', { body: [] });
    cy.intercept('GET', '/api/v2/internal/it-systems/*/local-option-types/personal-data-deletion-deadline-types', {
      body: [],
    });
    cy.intercept('GET', deletionRestrictionUrl, { body: { restrictSystemUsageDeletion: true } });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/archive-location-types', { body: [] });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/archive-test-location-types', { body: [] });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/data-types', { body: [] });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/frequency-relation-types', { body: [] });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/interface-types', { body: [] });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/sensitive-personal-data-types', { body: [] });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/it-system-categories-types', { body: [] });
    cy.intercept('api/v2/internal/it-systems/*/local-option-types/local-register-types', { body: [] });
    cy.intercept('/api/v2/internal/organizations/*/permissions', {
      fixture: './organizations/organization-permissions-local-admin.json',
    });
    cy.intercept('/api/v2/internal/it-systems/*/local-option-types/system-usage-criticality-level-types*', {});
    cy.intercept('/api/v2/internal/it-systems/*/local-option-types/technical-system-types', { body: [] });
    cy.setup(true, 'local-admin/system');
  });

  it('Can enable and disable the system usage deletion restriction', () => {
    cy.intercept('PATCH', deletionRestrictionUrl, (request) => request.reply({ body: request.body })).as(
      'saveRestriction',
    );
    cy.getByDataCy('toggle-module-button')
      .parent()
      .find('[data-cy="restrict-system-usage-deletion"]')
      .should('contain.text', 'Kun lokale administratorer må slette systemanvendelser');
    deletionRestrictionCheckbox().should('be.checked');

    deletionRestrictionButton().click();
    cy.wait('@saveRestriction').its('request.body').should('deep.equal', { restrictSystemUsageDeletion: false });
    deletionRestrictionCheckbox().should('not.be.checked');
    deletionRestrictionButton().should('be.enabled');

    deletionRestrictionButton().click();
    cy.wait('@saveRestriction').its('request.body').should('deep.equal', { restrictSystemUsageDeletion: true });
    deletionRestrictionCheckbox().should('be.checked');
  });

  it('Can hide it system module', () => {
    cy.getByDataCy('it-system-nav-bar-item').should('exist');
    cy.intercept('PATCH', 'api/v2/internal/organizations/*/ui-root-config', {
      fixture: './local-admin/it-system/ui-root-config-no-system-module.json',
    }).as('patch');

    cy.getByDataCy('toggle-module-button').click();

    cy.wait('@patch').then((interception) => {
      const newValue = interception.request.body.showItSystemModule;
      expect(newValue).to.equal(false);
    });
    cy.getByDataCy('it-system-nav-bar-item').should('not.exist');
  });

  it('Cannot toggle obligatory ui customization field', () => {
    const targetTabCheckboxButtonText = 'Systemforside';
    cy.contains(targetTabCheckboxButtonText)
      .parents('[data-cy="accordion-header"]')
      .first()
      .getByDataCy('button-checkbox')
      .get('mat-checkbox input')
      .first()
      .should('be.checked');
  });

  it('Can toggle non-obligatory ui customization field', () => {
    cy.intercept('api/v2/internal/organizations/*/ui-customization/ItSystemUsages', {
      fixture: './shared/it-system-usage-ui-customization-no-gdpr-and-lifecycle.json',
    });

    cy.intercept('PUT', 'api/v2/internal/organizations/*/ui-customization/ItSystemUsages').as('put');

    const targetFieldCheckboxButtonText = 'Dato for planlagt risikovurdering';
    cy.contains(targetFieldCheckboxButtonText).click();
    cy.wait('@put').then((interception) => {
      const nodes = interception.request.body.nodes;
      const gdprNode = nodes.find(
        (node: { key: string; enabled: boolean }) => node.key === 'ItSystemUsages.gdpr.plannedRiskAssessmentDate',
      );
      expect(gdprNode.enabled).to.equal(false);
    });

    cy.contains(targetFieldCheckboxButtonText).within(() => {
      cy.getByDataCy('button-checkbox').get('mat-checkbox input').first().should('not.be.checked');
    });
  });

  it('Can edit description of it system option type', () => {
    cy.contains(regularOptionTypesSegment).click();

    cy.contains('Forretningstyper').click();
    cy.intercept('PATCH', 'api/v2/internal/it-systems/*/local-option-types/business-types/*', {});

    cy.contains('td', 'Desing, visualisering og grafik')
      .closest('tr')
      .within(() => {
        cy.get('app-icon-button').click();
      });
    cy.replaceTextByDataCy('description-text-area', 'New description');
    cy.contains('button', 'Gem').click();
  });

  it('Can deactivate active status of it system option type if not obligatory', () => {
    cy.contains(regularOptionTypesSegment).click();

    cy.contains('Forretningstyper').click();
    cy.intercept('DELETE', 'api/v2/internal/it-systems/*/local-option-types/business-types/*', {}).as('delete');

    cy.getByDataCy('grid-checkbox').first().find('input').click();

    cy.wait('@delete');

    cy.get('app-popup-message').should('exist');
  });

  it('Can activate active status of it system option type if not obligatory', () => {
    cy.contains('Lokal tilpasning af udfaldsrum').click();

    cy.contains('Forretningstyper').click();
    cy.intercept('POST', 'api/v2/internal/it-systems/*/local-option-types/business-types', {}).as('post');

    cy.getByDataCy('grid-checkbox').eq(1).find('input').click();

    cy.wait('@post');

    cy.get('app-popup-message').should('exist');
  });

  it('Can not edit active status of option type if obligatory', () => {
    cy.contains(regularOptionTypesSegment).click();

    cy.contains('Forretningstyper').click();

    cy.getByDataCy('grid-checkbox').eq(2).find('input').should('be.disabled');
  });
});
