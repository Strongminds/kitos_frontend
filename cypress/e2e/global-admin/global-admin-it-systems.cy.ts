/// <reference types="cypress" />

import { TestRunner } from 'cypress/support/test-runner';

const systemCriticalityTypesPath = '/api/v2/internal/it-systems/global-option-types/system-usage-criticality-level-types';

function setupTest() {
  cy.requireIntercept();

  cy.intercept('GET', systemCriticalityTypesPath, {
    body: [
      { uuid: 'b6f1c131-3cfa-450f-8fd1-08a6caef2bcc', name: 'Lav kritikalitet', priority: 1, isEnabled: true },
      { uuid: 'd40cf87b-a0ea-40ab-8467-6c375776fcc1', name: 'Høj kritikalitet', priority: 2, isEnabled: true },
    ],
  });
  cy.intercept('/api/v2/internal/it-systems/global-option-types/technical-system-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/business-types', {
    fixture: './global-admin/it-system/business-types.json',
  });
  cy.intercept('api/v2/internal/it-systems/global-option-types/archive-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/archive-location-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/archive-test-location-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/data-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/frequency-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/interface-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/sensitive-personal-data-types', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/personal-data-deletion-deadline-types', { fixture: './global-admin/it-system/business-types.json' });
  cy.intercept('api/v2/internal/it-systems/global-option-types/it-system-categories', { body: [] });
  cy.intercept('api/v2/internal/it-systems/global-option-types/register-types', { body: [] });

  cy.setup(true, 'global-admin/it-systems');
}

describe('global-admin-organizations', () => {
  it('shows system criticality priorities and enables reordering', () => {
    setupTest();

    cy.contains('app-global-option-type-view', 'Kritikalitet').within(() => {
      cy.getByDataCy('option-type-accordion').click();
      cy.contains('th', 'Kritikalitetsprioritet').should('be.visible');
      cy.get('tbody tr')
        .first()
        .should('contain.text', 'Høj kritikalitet')
        .find('td')
        .eq(2)
        .contains(/^\s*2\s*$/);
      cy.contains('button', 'Omstrukturer').click();
      cy.get('tbody .k-drag-cell').should('have.length', 2);
      cy.contains('button', 'Færdig').click();
      cy.get('tbody .k-drag-cell').should('not.exist');
    });
  });

  it('Tests', () => {
    const testRunner = new TestRunner(setupTest);

    testRunner.runTestWithSetup('Can create personal data deletion deadline', () => {
      cy.intercept('POST', '/api/v2/internal/it-systems/global-option-types/personal-data-deletion-deadline-types', {}).as('createDeadline');
      cy.contains('app-global-option-type-view', 'Frister for sletning af persondata').within(() => {
        cy.contains('Frister for sletning af persondata').click();
        cy.getByDataCy('create-button').click();
      });
      cy.replaceTextByDataCy('name-textbox', '30 dage');
      cy.getByDataCy('save-button').click();
      cy.wait('@createDeadline').its('request.body.name').should('eq', '30 dage');
    });

    testRunner.runTestWithSetup('Can toggle business type enabled', () => {
      cy.intercept('PATCH', '/api/v2/internal/it-systems/global-option-types/business-types/*', {
        statusCode: 200,
        body: {},
      }).as('patch');

      cy.getByDataCy('option-type-accordion').first().click();
      cy.getByDataCy('disable-button').first().click();

      cy.wait('@patch').then((interception) => {
        expect(interception.request.body.isEnabled).to.equal(false);
      });
    });

    testRunner.runTestWithSetup('Can edit business type in dialog', () => {
      cy.intercept('PATCH', '/api/v2/internal/it-systems/global-option-types/business-types/*', {
        statusCode: 200,
        body: {},
      }).as('patch');
      const newName = 'someName';

      cy.getByDataCy('option-type-accordion').first().click();
      cy.getByDataCy('grid-edit-button').first().click();

      cy.replaceTextByDataCy('name-textbox', newName);
      cy.getByDataCy('save-button').click();

      cy.wait('@patch').then((interception) => {
        expect(interception.request.body.name).to.equal(newName);
      });
    });

    testRunner.runTestWithSetup('Can create business type in dialog', () => {
      cy.intercept('POST', 'api/v2/internal/it-systems/global-option-types/business-types', {
        statusCode: 200,
        body: {},
      }).as('post');
      const newName = 'someName';

      cy.getByDataCy('option-type-accordion').first().click();
      cy.getByDataCy('create-button').first().click();

      cy.replaceTextByDataCy('name-textbox', newName);
      cy.getByDataCy('obligatory-checkbox').click();
      cy.getByDataCy('save-button').click();

      cy.wait('@post').then((interception) => {
        expect(interception.request.body.name).to.equal(newName);
      });
    });
  });
});
