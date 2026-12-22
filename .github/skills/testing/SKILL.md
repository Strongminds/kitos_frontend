---
name: testing
description: Choose what to cover when adding, reviewing, or consolidating KITOS Playwright tests. Keep the suite focused on critical user journeys and prevent duplicate coverage of shared controls.
---

# Frontend testing

## Decide what earns a test

**Never re-test the same shared component behavior on another page.** Cover each shared behavior once in a representative journey. Other journeys can use that control to accomplish their task. For example, once date entry is covered, skip calendar mechanics elsewhere. A contract test can still verify that changing one invoice date preserves the other billing periods.

1. Identify the user-visible failure this test would catch. Search existing journeys across modules with `yarn playwright test --list` and inspect their assertions before adding coverage.
2. Extend the closest journey when it already exercises the workflow. Add a separate case only for a distinct business outcome or failure risk. If the proposed case differs only by field, page, option, or shared control, skip it.
3. Prioritize completing a main task, destructive actions, permissions, organization boundaries and data integrity. Include meaningful failure paths such as a late autosave overwriting newer edits, a failed save that needs rollback and retry, or a partial bulk operation leaving unresolved work.
4. Use focused manual checks, compilation and lint for routine labels, visual variants and field wiring. Avoid exhaustive combinations and tests for every CRUD operation. A new feature does not automatically require a new spec.

## Organize by business module

Use Playwright for browser journeys. Keep each journey in the spec for the module where the user starts it. For example, creating a contract from a system usage belongs in `e2e/it-system-usage.spec.ts`. Editing the contract's supplier belongs in `e2e/it-contracts.spec.ts`. Keep data processing in `e2e/data-processing.spec.ts`. Avoid catch-all specs and duplicate cross-module journeys.

Keep shared setup in `e2e/support/` and mock data in `e2e/fixtures/`. Keep module-specific setup close to its tests. See the [Playwright skill](../playwright-tests/SKILL.md) for request assertions, execution and diagnostics.

When reviewing coverage, compare actual outcomes and failure paths across specs. A test that requests a reset link does not prove a user can reset their password. When reorganizing specs, compare discovered test titles before and after and run the suite. Preserve existing tests unless cleanup is in scope. Follow explicit user requests for broader coverage.
