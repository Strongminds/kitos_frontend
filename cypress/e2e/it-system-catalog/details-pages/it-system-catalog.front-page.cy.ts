/// <reference types="cypress" />

describe('it-system-catalog', () => {
  beforeEach(() => {
    cy.requireIntercept();
    cy.setupItSystemCatalogIntercepts();

    cy.intercept('/api/v2/it-system-usages/*/permissions', { fixture: './shared/permissions.json' });
    cy.setup(true, 'it-systems/it-system-catalog');
  });

  it('fields contain correct data, and can be edited', () => {
    goToDetails();
    cy.intercept('PATCH', '/api/v2/it-systems/*', { fixture: './it-system-catalog/it-system.json' }).as('patch');

    cy.getByDataCy('remove-usage-it-system-button').should('exist');

    const systemNameSelector = 'it-system-name';
    const newName = 'New name';
    cy.inputByCy(systemNameSelector).should('have.value', 'System 1');
    cy.inputByCy(systemNameSelector).clear().type(newName);
    submitInput();
    verifyFrontPagePatchRequest({ name: newName });

    const parentSystemSelector = 'it-system-parent-system';
    cy.dropdownByCy(parentSystemSelector, 'System 2', true);
    verifyFrontPagePatchRequest({ parentUuid: 'ede11fff-cf8d-4fb4-8b89-d8822cce64b0' });

    const formerNameSelector = 'it-system-former-name';
    const newFormerName = 'Former name';
    cy.inputByCy(formerNameSelector).should('have.value', 'Old name');
    cy.inputByCy(formerNameSelector).clear().type(newFormerName);
    submitInput();
    verifyFrontPagePatchRequest({ previousName: newFormerName });

    const rightsHolderSelector = 'it-system-rights-holder';
    cy.dropdownByCy(rightsHolderSelector, 'Fælles Kommune', true);
    verifyFrontPagePatchRequest({ rightsHolderUuid: '3dc52c64-3706-40f4-bf58-45035bb376da' });

    const businessTypeSelector = 'it-system-business-type';
    cy.dropdownByCy(businessTypeSelector, 'GIS (STORM)', true);
    verifyFrontPagePatchRequest({ businessTypeUuid: '8ec94f16-df25-43bb-aff0-825b4aa7d175' });

    const visibilitySelector = 'it-system-visibility';
    cy.dropdownByCy(visibilitySelector, 'Offentlig', true);
    verifyFrontPagePatchRequest({ scope: 'Global' });

    cy.inputByCy('it-system-uuid').should('have.value', '681385c4-4f4f-4de4-bafe-faa245f1b0e1');
    const referencesSelector = 'it-system-references';
    cy.getByDataCy(referencesSelector).contains('Invalid url');
    cy.getByDataCy(referencesSelector).contains('(www.google.com)');
    cy.getByDataCy(referencesSelector).contains('Valid url');
    cy.getByDataCy(referencesSelector).contains('No url Master reference');

    const descriptionSelector = 'it-system-description';
    const newDescription = 'New description';
    cy.textareaByCy(descriptionSelector).should('have.value', 'Old description');
    cy.textareaByCy(descriptionSelector).clear().type(newDescription);
    cy.getByDataCy(formerNameSelector).click();
    verifyFrontPagePatchRequest({ description: newDescription });

    const archivingSelector = 'it-system-recommended-archive-duty';
    const oldComment = 'Old comment';
    const newValue = 'K';
    cy.dropdownByCy(archivingSelector, `(${newValue})`, true);
    verifyFrontPagePatchRequest({ recommendedArchiveDuty: { id: newValue, comment: oldComment } });

    const archivingCommentSelector = 'it-system-recommended-archive-duty-comment';
    const newComment = 'New comment';
    cy.textareaByCy(archivingCommentSelector).should('have.value', 'Old comment').should('not.be.disabled');
    cy.textareaByCy(archivingCommentSelector).clear().type(newComment);
    submitInput();
    verifyFrontPagePatchRequest({ recommendedArchiveDuty: { id: 'B', comment: newComment } });

    const kleSelector = 'it-system-kle';
    cy.getByDataCy(kleSelector).contains('TestKLEKey');
    cy.getByDataCy(kleSelector).contains('Test task ref');
  });

  it('is add usage button and disable button visible', () => {
    cy.intercept('/api/v2/it-systems/*', { fixture: './it-system-catalog/it-system-active-not-in-usage.json' });

    goToDetails();

    cy.getByDataCy('add-usage-it-system-button').should('exist');
    cy.getByDataCy('disable-it-system-button').should('exist');
  });

  it('is enable button and delete button visible', () => {
    cy.intercept('/api/v2/it-systems/*', { fixture: './it-system-catalog/it-system-inactive-not-in-usage.json' });

    goToDetails();

    cy.getByDataCy('delete-it-system-button').should('exist');
    cy.getByDataCy('enable-it-system-button').should('exist');
  });

  it('hides deletion when conflicts exist and only deletion with conflicts is permitted', () => {
    cy.intercept('GET', '/api/v2/it-systems/*/permissions', {
      body: { read: true, delete: false, canDeleteWithConflicts: true, deletionConflicts: ['HasChildSystems'] },
    });
    goToDetails();
    cy.getByDataCy('delete-it-system-button').should('not.exist');
  });

  it('disables deletion with conflicts when only ordinary deletion is permitted', () => {
    cy.intercept('GET', '/api/v2/it-systems/*/permissions', {
      body: { read: true, delete: true, canDeleteWithConflicts: false, deletionConflicts: ['HasChildSystems'] },
    });
    goToDetails();
    cy.getByDataCy('delete-it-system-button').find('button').should('be.disabled');
  });

  it('uses ordinary confirmation when the permissions response omits canDeleteWithConflicts', () => {
    cy.intercept('GET', '/api/v2/it-systems/*/permissions', {
      body: { read: true, delete: true, deletionConflicts: [] },
    });
    openDeleteSystemDialog();
    cy.contains('Er du sikker på, at du vil slette systemet?').should('be.visible');
    cy.get('app-delete-system-dialog').should('not.exist');
  });

  it('lists deletion conflicts, requires acknowledgement and refreshes after moving a usage', () => {
    const organization = { uuid: '3dc52c64-3706-40f4-bf58-45035bb376da', name: 'Using organization' };
    const child = { uuid: 'a89c83f5-85ca-41b1-9c95-d5c83ce640b1', name: 'Child system' };
    const exhibitedInterface = { uuid: '2889e2cd-4a63-4a4b-ba06-4f5c0dee8bf8', name: 'Exhibited interface' };
    const conflicts = {
      usingOrganizations: [organization],
      childSystems: [child],
      exhibitedInterfaces: [exhibitedInterface],
    };
    cy.intercept('GET', '/api/v2/it-systems/*/permissions', {
      body: { read: true, delete: true, canDeleteWithConflicts: true, deletionConflicts: ['HasChildSystems'] },
    });
    let usageMoved = false;
    cy.intercept('GET', '/api/v2/internal/it-systems/*/conflicts', (request) => {
      request.reply({
        ...conflicts,
        usingOrganizations: usageMoved ? [] : conflicts.usingOrganizations,
      });
    }).as('conflicts');
    cy.intercept('/api/v2/internal/it-system-usages/migration/permissions', {
      fixture: 'it-system-catalog/migration-permissions.json',
    });
    cy.intercept('/api/v2/internal/it-system-usages/migration/unused-it-systems?*', {
      fixture: 'it-system-catalog/it-systems-v2.json',
    });
    cy.intercept('/api/v2/internal/it-system-usages/search*', {
      fixture: 'it-system-usage/it-system-usages-v2.json',
    });
    cy.intercept('GET', '/api/v2/internal/it-system-usages/*/migration?*', {
      fixture: 'it-system-catalog/migration.json',
    });
    cy.intercept('POST', '/api/v2/internal/it-system-usages/*/migration?*', (request) => {
      usageMoved = true;
      request.reply({ statusCode: 204 });
    }).as('executeMigration');

    openDeleteSystemDialog();
    cy.wait('@conflicts').its('response.statusCode').should('eq', 200);
    cy.get('app-delete-system-dialog table').should('be.visible');
    const moveUsageButton = `button[aria-label="Flyt anvendelse for ${organization.name}"]`;
    cy.get('app-delete-system-dialog').within(() => {
      cy.get('table').within(() => {
        cy.get('th[scope="rowgroup"]').should('have.length', 3);
        cy.contains('td', organization.name).find(moveUsageButton).find('app-arrow-right-icon svg').should('be.visible');
        cy.contains('td', child.name);
        cy.contains('td', exhibitedInterface.name);
      });
      cy.contains('button', /^Slet$/).should('be.disabled');
      cy.get('input[type="checkbox"]').check();
      cy.contains('button', /^Slet$/).should('be.enabled');
      cy.get(moveUsageButton).click();
    });

    const connectedDropdown = 'connected-dropdown-selector';
    cy.getByDataCy(connectedDropdown).type('System 2');
    cy.dropdownByCy(connectedDropdown, 'System 2', true);
    cy.getByDataCy('confirm-button').click();
    cy.getByDataCy('execute-migration-button').click();
    cy.wait('@executeMigration');
    cy.wait('@conflicts');

    cy.get('app-delete-system-dialog').within(() => {
      cy.contains('td', organization.name).should('not.exist');
      cy.get(moveUsageButton).should('not.exist');
      cy.contains('td', child.name);
      cy.contains('td', exhibitedInterface.name);
      cy.get('input[type="checkbox"]').should('not.be.checked');
      cy.contains('button', /^Slet$/).should('be.disabled');
    });
  });

  it('enables deletion without acknowledgement after a conflict-free response', () => {
    cy.intercept('GET', '/api/v2/internal/it-systems/*/conflicts', {
      body: { usingOrganizations: [], childSystems: [], exhibitedInterfaces: [] },
    }).as('conflicts');
    cy.intercept('DELETE', '/api/v2/internal/it-systems/*?enforceDeletion=false', {
      statusCode: 204,
    }).as('deleteSystem');

    openDeleteSystemDialog();
    cy.wait('@conflicts');
    cy.get('app-delete-system-dialog').within(() => {
      cy.get('input[type="checkbox"]').should('not.exist');
      cy.get('table').should('not.exist');
      cy.contains('button', /^Slet$/).should('be.enabled').click();
    });
    cy.wait('@deleteSystem');
  });

  it('reloads a failed preview on reopen and requires acknowledgement when deletion finds a new dependency', () => {
    const previewUrl = '/api/v2/internal/it-systems/*/conflicts';
    const emptyPreview = { usingOrganizations: [], childSystems: [], exhibitedInterfaces: [] };
    cy.intercept('GET', previewUrl, { body: emptyPreview });
    cy.intercept({ method: 'GET', url: previewUrl, times: 1 }, { statusCode: 503 });
    cy.intercept('DELETE', '/api/v2/internal/it-systems/*?enforceDeletion=false', { statusCode: 409 });
    cy.intercept('DELETE', '/api/v2/internal/it-systems/*?enforceDeletion=true', { statusCode: 204 }).as('deleteSystem');

    openDeleteSystemDialog();
    cy.get('app-delete-system-dialog').within(() => {
      cy.contains('[role="alert"]', 'Kunne ikke hente konsekvenserne ved sletning.');
      cy.contains('button', /^Slet$/).should('be.disabled');
      cy.contains('button', 'Fortryd').click();
    });
    cy.get('app-delete-system-dialog').should('not.exist');
    cy.getByDataCy('delete-it-system-button').find('button').click();
    cy.get('app-delete-system-dialog').within(() => {
      cy.contains('button', /^Slet$/).should('be.enabled');
      cy.intercept('GET', previewUrl, {
        body: { ...emptyPreview, childSystems: [{ uuid: 'a89c83f5-85ca-41b1-9c95-d5c83ce640b1', name: 'New child' }] },
      });
      cy.contains('button', /^Slet$/).click();
      cy.contains('td', 'New child');
      cy.contains('button', /^Slet$/).should('be.disabled');
      cy.get('input[type="checkbox"]').check();
      cy.contains('button', /^Slet$/).click();
    });
    cy.wait('@deleteSystem');
  });

  it('Can see, but not edit, DBS name and DBS data processor name', () => {
    goToDetails();
    cy.getByDataCy('legal-name').find('input').should('be.disabled');
    cy.getByDataCy('legal-data-processor-name').find('input').should('be.disabled');

    cy.getByDataCy('legal-name').find('input').should('have.value', 'Et DBS navn');
    cy.getByDataCy('legal-data-processor-name').find('input').should('have.value', 'Et DBS databehandler navn');
  });
});

function verifyFrontPagePatchRequest(request: object) {
  cy.verifyRequestUsingDeepEq('patch', 'request.body', request);
}

function submitInput() {
  //in order for an input to send a request we need to defocus it
  cy.getByDataCy('it-system-description').click();
}

function goToDetails() {
  cy.contains('System 1').click();
  cy.contains('System 1');
}

function openDeleteSystemDialog() {
  goToDetails();
  cy.getByDataCy('delete-it-system-button').find('button').click();
}
