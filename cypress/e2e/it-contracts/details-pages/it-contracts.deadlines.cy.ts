/// <reference types="cypress" />

describe('it-contracts.deadlines', () => {
  beforeEach(() => {
    cy.requireIntercept();
    cy.setupContractIntercepts();
    cy.setup(true, 'it-contracts');
  });

  it('Duration is reset and disabled when IsContinous is true', () => {
    goToDeadlines();

    cy.inputByCy('deadlines-duration-years').should('have.value', '12');
    cy.inputByCy('deadlines-duration-months').should('have.value', '5');

    cy.intercept('PATCH', '/api/v2/it-contracts/*', {
      fixture: './it-contracts/deadlines/it-contract-with-continous-true.json',
    });
    cy.getByDataCy('deadlines-is-continous').find('input').check();

    cy.getByDataCy('deadlines-duration-years').find('mat-form-field').should('have.class', 'mat-form-field-disabled');
    cy.getByDataCy('deadlines-duration-months').find('mat-form-field').should('have.class', 'mat-form-field-disabled');
  });

  it('hides individual fields and resets duration even when years is hidden', () => {
    cy.intercept('GET', 'api/v2/internal/organizations/*/ui-customization/ItContracts', {
      body: {
        module: 'ItContracts',
        nodes: [
          { key: 'ItContracts.deadlines.durationYears', enabled: false },
          { key: 'ItContracts.deadlines.noticeByEndOf', enabled: false },
        ],
      },
    });
    cy.reload();
    goToDeadlines();

    cy.getByDataCy('deadlines-duration-years').should('not.exist');
    cy.inputByCy('deadlines-duration-months').should('have.value', '5');
    cy.getByDataCy('termination-notice-end-of').should('not.exist');
    cy.getByDataCy('termination-notice-period').should('be.visible');

    cy.fixture('./it-contracts/deadlines/it-contract-with-continous-true.json').then((contract) => {
      cy.intercept('PATCH', '/api/v2/it-contracts/*', {
        body: {
          ...contract,
          agreementPeriod: { ...contract.agreementPeriod, durationYears: null, durationMonths: null },
        },
      }).as('setContinuous');
    });
    cy.getByDataCy('deadlines-is-continous').find('input').check();

    cy.wait('@setContinuous').its('request.body.agreementPeriod').should('deep.equal', {
      isContinuous: true,
      durationYears: '',
      durationMonths: '',
    });
    cy.getByDataCy('deadlines-duration-months').find('mat-form-field').should('have.class', 'mat-form-field-disabled');
    cy.inputByCy('deadlines-duration-months').should('have.value', '');
  });
});

function goToDeadlines() {
  cy.contains('Contract 1').click();
  cy.navigateToDetailsSubPage('Aftalefrister');
}
