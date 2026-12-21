/**
 * A win–loss record as shown everywhere in the app: "5W – 12L".
 * (Match scores like 15–9 stay as plain numbers; this is only for records.)
 */
export const formatRecord = (wins, losses) => `${wins ?? 0}W – ${losses ?? 0}L`;
