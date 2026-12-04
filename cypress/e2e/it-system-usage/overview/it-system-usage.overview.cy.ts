/// <reference types="cypress" />

import { TestRunner } from 'cypress/support/test-runner';

function setupTest() {
  cy.requireIntercept();
  cy.intercept('/odata/ItSystemUsageOverviewReadModels*', { fixture: './it-system-usage/it-system-usages.json' });
  cy.intercept('/api/v1/itsystem-usage/options/overview/organizationUuid*', { response: { systemRoles: [] } });
  cy.intercept('/api/v2/organizations/*/organization-units*', {});
  cy.intercept('/api/v2/business-types*', []);
  cy.intercept('/api/v2/internal/organizations/*/grid/permissions', { statusCode: 404, body: {} });
  cy.intercept('/api/v2/internal/organizations/*/grid/*/*', { statusCode: 404, body: {} });
}

function showClassificationColumn() {
  cy.intercept('GET', '/api/v2/internal/organizations/*/grid/ItSystemUsage/get', {
    visibleColumns: [
      { persistId: 'sysname', index: 0 },
      { persistId: 'itSystemCategoriesUuid', index: 1 },
    ],
  });
}

describe('it-system-usage', () => {
  it('shows all data classifications in one column and searches any classification name', () => {
    const columnTitle = 'Klassifikation af data i systemet';
    const firstClassification = 'Almindelige oplysninger';
    const secondClassification = 'Hemmelige oplysninger';
    const classificationNames = `${firstClassification}, ${secondClassification}`;

    setupTest();
    cy.intercept('GET', '/api/v2/it-system-usage-data-classification-types*', {
      fixture: 'it-system-usage/classification-types.json',
    }).as('classificationOptions');
    showClassificationColumn();
    cy.fixture('it-system-usage/it-system-usages.json').then((overview) => {
      overview.value[0].DataClassificationNamesAsCsv = classificationNames;
      overview.value[0].ItSystemCategoriesName = firstClassification;
      cy.intercept('GET', '/odata/ItSystemUsageOverviewReadModels*', (request) => {
        const filter = String(request.query['$filter'] ?? '');
        if (filter.includes('DataClassificationNamesAsCsv')) {
          request.alias = 'classificationSearch';
          request.reply({ body: { ...overview, '@odata.count': 1, value: [overview.value[0]] } });
        } else {
          request.reply({ body: overview });
        }
      });
    });

    cy.setup(true, 'it-systems/it-system-usages');
    cy.wait('@classificationOptions');
    cy.contains('td', classificationNames).should('exist');
    cy.contains('th', columnTitle).invoke('index').then((columnIndex) => {
      const filterDropdown = () =>
        cy.get('.k-filter-row').children().eq(columnIndex).find('app-choice-type-text-filter');

      filterDropdown().find('.ng-select-container').click();
      cy.get('ng-dropdown-panel .ng-option')
        .filter((_, option) => option.textContent?.trim() === secondClassification)
        .should('have.length', 1)
        .click();
      cy.wait('@classificationSearch')
        .its('request.query.$filter')
        .should('equal', `contains(DataClassificationNamesAsCsv,'${secondClassification}')`);
      cy.contains('System 2').should('not.exist');

      filterDropdown().find('.ng-clear-wrapper').click();
      cy.contains('System 2').should('exist');
    });
  });

  it('reloads classification options when the initial request fails', () => {
    setupTest();
    showClassificationColumn();
    const optionsUrl = '/api/v2/it-system-usage-data-classification-types*';
    cy.intercept('GET', optionsUrl, {
      fixture: 'it-system-usage/classification-types.json',
    }).as('classificationOptions');
    cy.intercept({ method: 'GET', url: optionsUrl, times: 1 }, { statusCode: 503 }).as('failedClassificationOptions');

    cy.setup(true, 'it-systems/it-system-usages');
    cy.wait('@failedClassificationOptions');
    cy.get('app-choice-type-text-filter .ng-select-container').click();
    cy.wait('@classificationOptions');
    cy.contains('ng-dropdown-panel .ng-option', 'Almindelige oplysninger').should('be.visible');
  });

  it('Tests', () => {
    const testRunner = new TestRunner(setupTest);
    testRunner.runTestWithSetup('can show IT system usage grid', () => {
      cy.setup(true, 'it-systems/it-system-usages');
      cy.get('h3').should('have.text', 'IT Systemer i Fælles Kommune');

      cy.contains('System 1');
      cy.contains('System 2');
      cy.contains('System 3');
    });

    testRunner.runTestWithSetup('does not show gdpr and lifecycle columns hidden by local ui config', () => {
      cy.setup(
        true,
        'it-systems/it-system-usages',
        './shared/it-system-usage-ui-customization-no-gdpr-and-lifecycle.json',
      );
      cy.get('h3').should('have.text', 'IT Systemer i Fælles Kommune');

      const disabledColumns = [
        'DataType',
        'Risikovurdering',
        'Fortegnelse',
        'Systemets overordnede formål',
        'Dato for seneste risikovurdering',
        'Dato for seneste risikovurdering',
      ];

      //Removed due to flakiness - https://os2web.atlassian.net/browse/KITOSUDV-5831
      //const lifeCycleColumnNames = ['ActiveAccordingToLifeCycle', 'LifeCycleStatus'];

      disabledColumns.forEach((columnName) => {
        cy.contains(columnName).should('not.exist');
      });
    });
  });
});
