/**
 * Picks the slides that have something to say for this player, so nobody
 * gets an empty card without a joke attached.
 */

import {
    CoverSlide,
    TournamentsSlide,
    RecordSlide,
    CupsSlide,
    PartnerSlide,
    RivalsSlide,
    CloseSlide,
    BestWinSlide,
    SummarySlide,
} from './slides';

export function buildSlides(player) {
    const slides = [
        { id: 'cover', label: 'Cover', Component: CoverSlide },
        { id: 'tournaments', label: 'Attendance', Component: TournamentsSlide },
        { id: 'record', label: 'Record', Component: RecordSlide },
        { id: 'cups', label: 'Cups', Component: CupsSlide },
    ];
    if (player.favouritePartner) slides.push({ id: 'partner', label: 'Partner', Component: PartnerSlide });
    if (player.nemesis || player.victim) slides.push({ id: 'rivals', label: 'Rivals', Component: RivalsSlide });
    if (player.closeGames >= 3) slides.push({ id: 'close', label: 'Nail-biters', Component: CloseSlide });
    if (player.bestWin) slides.push({ id: 'best', label: 'Biggest win', Component: BestWinSlide });
    slides.push({ id: 'summary', label: 'Summary', Component: SummarySlide, final: true });
    return slides;
}
