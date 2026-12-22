---
name: playwright-tests
description: Write, run and diagnose KITOS Playwright journeys, fixture-backed API requests and CI checks.
allowed-tools: shell
---

# Playwright Tests Skill

## Write a journey

Follow the [testing skill](../testing/SKILL.md) before adding coverage. Never repeat shared control checks across pages. When asked only to run or diagnose tests, leave application and test code unchanged.

- Import `test`, `expect` and any needed `fixture` helper from `./support/fixtures`. Register method and path handlers with `open` before navigation. Keep unexpected API and OData requests failing. Override only the responses the scenario needs.
- Prefer accessible roles and names. Use `getByTestId` for existing `data-cy` hooks. Scope locators to the relevant dialog, row or table when the same text can appear twice.
- Register request or response waits before triggering an action. Match the method and relevant endpoint. Assert important IDs, query parameters and submitted values directly because the mock router ignores the query string. A canned success response alone cannot establish what the client sent.
- Verify the user-visible result. For persistence, update test-local mock state on save, reload and verify the next read. For denied or cancelled actions, check that no forbidden write occurs. For races, control response order explicitly. Avoid fixed sleeps.
- Report discrepancies between the outgoing payload and the API contract. Keep mocked browser results distinct from live backend verification.

## Choose the test run

Run the affected journey first, for example `yarn e2e e2e/it-contracts.spec.ts`. Run `yarn e2e:ci` for shared setup, cross-module changes or a full verification request. Both commands manage the Angular server automatically. Report the command, results and any checks that could not run.

## Diagnose failures

- Inspect the error context and retained traces under `test-results/` with `yarn playwright show-trace <path-to-trace.zip>`.
- Report the failing spec, test title, assertion or error, and useful stack/location details.
- Distinguish test failures from startup, browser, or dependency errors.
- Do not rerun a failing test repeatedly or change retry settings to hide a failure. Retry only when there is evidence of a transient environment issue.
- Do not install or restore dependencies unless the command fails because a required package or browser is missing.
