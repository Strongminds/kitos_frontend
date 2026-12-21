---
name: playwright-tests
description: Runs the KITOS frontend Playwright browser tests, either as a full suite or for a selected spec. Use when asked to run, execute, or diagnose Playwright tests.
allowed-tools: shell
---

# Playwright Tests Skill

Run the browser tests requested by the developer and report the command, pass/fail status, and relevant failure details. Do not change application or test code unless asked.

## Choose the test run

For end-to-end journeys use Playwright via `yarn e2e:ci` or `yarn e2e e2e/authentication.spec.ts`. Both commands start Angular automatically.

## Diagnose failures

- Report the failing spec, test title, assertion or error, and useful stack/location details.
- Distinguish test failures from startup, browser, or dependency errors.
- Do not rerun a failing test repeatedly or change retry settings to hide a failure. Retry only when there is evidence of a transient environment issue.
- Do not install or restore dependencies unless the command fails because a required package or browser is missing.
