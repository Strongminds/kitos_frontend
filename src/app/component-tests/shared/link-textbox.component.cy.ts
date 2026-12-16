/// <reference types="cypress" />

import { of } from 'rxjs';
import { LinkTextboxComponent } from '../../shared/components/link-textbox/link-textbox.component';

it('Emits open event clicking empty link textbox', () => {
  const onClickSpy = cy.spy().as('onClick');
  cy.mount(LinkTextboxComponent, {
    componentProperties: {
      title: 'Title',
      simpleLink$: of({ url: undefined, name: undefined }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      iconClick: { emit: onClickSpy } as any,
    },
  });

  cy.contains('Title').click();
  cy.get('@onClick').should('have.been.called');
});

it('Opens a read-only link on click and Enter', () => {
  const url = 'https://example.com';
  cy.window().then((window) => {
    cy.stub(window, 'open').as('openLink');
  });
  cy.mount(LinkTextboxComponent, {
    componentProperties: {
      title: 'Title',
      simpleLink$: of({ url, name: 'Documentation' }),
      isDisabled: true,
    },
  });

  cy.getByDataCy('edit-link-button').should('not.exist');
  cy.get('.mat-mdc-text-field-wrapper').should('have.css', 'background-color', 'rgb(246, 247, 249)');
  cy.getByDataCy('link-textbox-input')
    .should('have.value', 'Documentation')
    .and('have.prop', 'readOnly', true)
    .click();
  cy.get('@openLink').should('have.been.calledOnceWithExactly', url, '_blank');

  cy.press(Cypress.Keyboard.Keys.ENTER);
  cy.get('@openLink').should('have.been.calledTwice');
  cy.get('@openLink').its('secondCall.args').should('deep.equal', [url, '_blank']);
});
