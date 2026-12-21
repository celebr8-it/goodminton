/** "Final", "Playoffs" or "League" for a match log entry. */
export const stageLabel = (e) => (e.isFinal ? 'Final' : e.stage === 'playoff' ? 'Playoffs' : 'League');
