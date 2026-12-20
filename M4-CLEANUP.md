# M4 Phase 0 cleanup report

Review of the Milestone 3 game code before starting Milestone 4. This cleanup
has no behavior changes. M3 saves still load and migrate.

## Removed dead code

- No dead exports were found. A scan of every export in the M3 engine files
  found no helper that is unused by both the app and the tests.
- `getInfraCount`, `getBaseSalary`, `getRegionMarket`, the gap-debt helpers,
  and `getResearcherScoreMultiplier` look unused in the app, but the M3 tests
  call them directly, so they stay.

## Checked and kept

- Every key in `src/i18n/en.ts` is used. The keys that look unused
  (`shape.*`, `color.*`, `logo.icon.*`, `data.name.*`, `nav.*`, `tutorial.*`,
  `incident.title.*`) are built at runtime from template strings such as
  `` `tutorial.${step.id}` `` and `` `incident.title.${type}` ``.
- All M3 components, dialogs, and panels get their copy through `t()`. The
  only literals left are punctuation (`·`, `/`, `%`, `×`) and the `$` prefix on
  number fields.
- `PreReleasePanel` and `BlockingDialogContent` already share the M3 dialog
  logic, so no duplication was collapsed in this pass.
- `M3-CLEANUP.md` exists and the M3 test suite (17 files, 185 tests) covers
  staff, trust, capability, rivals, cloud, regions, migration, tutorial, and
  pacing.

## Notes for Milestone 4

- `PanelId` and `BlockingModal` are closed unions. M4 adds the Funding panel
  and five blocking modals (enterprise prospect, world event, board coup,
  acquisition offer, ending). Each new modal must be added to
  `getBlockingModal`, `GameLoop` (it reads the blocking modal), and
  `GameModals`.
- Funding in M3 is a list of flat offers (`FundingOffer` with `tierId` seed,
  growth, scale). M4 replaces the tiers with funding rounds. M3 offers are
  dropped during migration; cash already raised stays with the player.
- GPU tiers are data-driven (`src/data/gpus.ts`) and the HQ shop maps over
  `GPU_TIERS`, so T3–T5 can be added without layout changes.
