# features/stats

The season stats engine. The year recap is built on it, and the analytics dashboard can be too.

## Pieces

| File | What it does |
| --- | --- |
| `seasonRepository.js` | `fetchSeasonRaw(year, client?)` reads the tournaments, teams, matches, scores and players for one calendar year from Supabase. It pages past the 1000-row limit. |
| `computeSeason.js` | `computeSeason(raw)` is pure: it has no I/O and no React. It turns the raw rows into `{ totals, tournaments, players, playersById, ... }`. |
| `versus.js` | `headToHead(season, a, b)` (matches on opposite sides), `partnership(season, a, b)` (same side, plus win rate apart, as "chemistry"), `frequentOpponents`, `recentForm`. |
| `titles.js` | `computeTitles(season)` returns the ten live belts, each with holders and the next challenger. |
| `beltMeta.js` | Icon and number format for each belt (UI only). |
| `useSeason.js` | `getSeason(year)` is a cached promise for each year. `useSeason(year)` is a React hook that returns `{ status, season, error, reload }`. |

## Rules (keep these consistent across every screen)

- `season.matches` is every decided match in play order. Play order is the tournament date first, then the match entry time, because some match rows were entered or backfilled later.
- Win streaks and form follow that play order.
- Belt ties: a dated feat (a streak or a margin) stays with whoever reached it first. Undated ties share the belt. Rate belts need 20+ matches, Ice in the Veins needs 8+ close games, and Dynamic Duo needs 8+ matches together.
- Archived tournaments are ignored.
- A **close game** (nail-biter) is a match whose total points differ by 3 or fewer (`CLOSE_GAME_MARGIN`).
- A **title** is a won playoff final (`round_size = 2`). A **runner-up** is a lost one.
- **Score rate** is `pointsFor / (pointsFor + pointsAgainst)`.
- **Nemesis**: an opponent who beat the player at least twice and more often than the player beat them.
- **Victim**: the reverse.
- **Best duo**: the partner with the highest win rate, counting only partners with at least 5 matches together.

## Using it in the analytics dashboard

```js
import { useSeason } from '../features/stats';
const { status, season } = useSeason(2026);
```

Add new fields in `computeSeason.js` so they stay testable and shared, rather than querying again in a page.

Each player has a stable colour, `playerColor(id)` from `src/lib/playerColor.js`. It returns `var(--p1)` to `var(--p8)`; reuse it for chart series.

To register a nav entry, add `/stats` to `NAV_ITEMS` in `src/lib/navigation.js` and add a route in `src/router/index.jsx`; both files have a comment marking the slot.
