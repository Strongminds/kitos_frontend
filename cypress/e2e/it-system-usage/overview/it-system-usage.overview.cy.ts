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

describe('it-system-usage', () => {
  it('shows all data classifications in one column and searches any classification name', () => {
    const columnTitle = 'Klassifikation af data i systemet';
    const firstClassification = 'Almindelige oplysninger';
    const secondClassification = 'Hemmelige oplysninger';
    const classificationNames = `${firstClassification}, ${secondClassification}`;

    setupTest();
    cy.intercept('GET', '/api/v2/internal/organizations/*/grid/ItSystemUsage/get', {
      visibleColumns: [
        { persistId: 'sysname', index: 0 },
        { persistId: 'itSystemCategoriesUuid', index: 1 },
      ],
    });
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
    cy.contains('td', classificationNames).should('exist');
    cy.contains('th', columnTitle).invoke('index').then((columnIndex) => {
      const filterInput = () => cy.get('.k-filter-row').children().eq(columnIndex).find('app-string-filter input');

      filterInput().type(secondClassification);
      cy.wait('@classificationSearch')
        .its('request.query.$filter')
        .should('equal', `contains(DataClassificationNamesAsCsv,'${secondClassification}')`);
      cy.contains('System 2').should('not.exist');

      filterInput().clear();
      cy.contains('System 2').should('exist');
    });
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
