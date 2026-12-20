# M3 Phase 0 cleanup report

Review of the Milestone 2 code before finishing the Milestone 3 work. No behavior
changes were made by this cleanup. M2 saves still load and migrate.

## Removed dead code

- `src/game/staff.ts`: removed unused helper functions `candidateTraitLabels`
  (a no-op filter), `canHire`, `hasPoachableStaff`, `getOpenSourceVeteranCount`,
  and the unused `EPSILON` import.
- `src/game/rivals.ts`: removed unused `getNewsParams`, `getStaffRoleName`, and
  the `getStaffRole` import.
- `src/game/regions.ts`: removed unused `isRegionRedFromMetrics` and
  `getRedRegionStatuses`.
- `src/game/trust.ts`: removed unused `isForcedIncidentPenaltyActive` and
  `getSafetyChanceFactor`.
- `src/game/capability.ts`: removed unused `getModelGap`.
- `src/game/infrastructure.ts`: removed unused `getDataCenterDailyCost`.
- `src/data/staff.ts`: removed unused `STAFF_TRAIT_IDS`.

## Removed unused i18n keys (28)

- M2 leftovers: `funding.close`, `training.minutes`, `training.setup.title`,
  `training.active.chartLoss`, `training.active.chartProgress`,
  `training.announce.days`, `models.mini.badge`.
- Replaced by the M3 retire dialog: `models.deprecate.button`,
  `models.deprecate.aria`, `models.deprecate.warn`.
- Replaced by the shared pre-release panel: `reveal.redteam.title`,
  `reveal.redteam.desc`, `reveal.redteam.cost`, `reveal.redteam.button`,
  `reveal.redteam.done`, `reveal.benchmark`, `reveal.trueCapability`,
  `reveal.gap`, `reveal.safety.title`, `reveal.safety.capability`,
  `reveal.safety.balanced`, `reveal.safety.safety`, `reveal.safety.note`.
- Unused region copy: `region.home`, `region.local`, `region.remote`,
  `region.rival`, `region.latency`.

## Simplified / shared code

- `PreReleasePanel` is one shared component for the reveal dialog and the
  Models panel. It owns safety split, projected benchmark, red team cost, and
  the revealed true capability instead of duplicating that UI.
- `BlockingDialogContent` now owns the viewport max-height and vertical scroll,
  so every blocking dialog (decision, incident, poach, rival, reveal, funding,
  goal, game over) fits a 375px screen without per-dialog layout code.
- `TutorialOverlay` selects the first visible matching target. Desktop and
  mobile nav share the same `data-tutorial` names, so the overlay no longer
  depends on one hidden duplicate target.
- `NewsFeed` owns both the desktop left-rail list and the mobile one-line
  ticker; rival copy parameters come from `data/m3.ts` instead of repeated
  numbers in the component.
- `RegionPanel` is a single panel for home, owned, rival, and buy states.

## UI copy check

- All user-facing copy in the M3 components and dialogs comes from
  `src/i18n/en.ts` through `t()`. Balance numbers are read from `src/data/`.
- The only literal separators left in components are punctuation such as `·`,
  `/`, and `%`.
