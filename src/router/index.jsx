import React from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../lib/AuthContext';
import { UserService } from '../services/UserService';

import LandingPage from '../pages/LandingPage';
import AuthPage from '../pages/Auth';
import Home from '../pages/Home';
import NewTournament from '../pages/NewTournament';
import Tournaments from '../pages/Tournaments';
import TournamentDetail from '../pages/TournamentDetailNew';
import MatchDetail from '../pages/MatchDetail';
import UserMap from '../pages/UserMap';
import RecapGallery from '../pages/RecapGallery';
import RecapStory from '../pages/RecapStory';
import Leaderboard from '../pages/Leaderboard';
import PlayerProfile from '../pages/PlayerProfile';
import Titles from '../pages/Titles';
import Versus from '../pages/Versus';

/** Signed-in only; renders its child routes. */
const RequireAuth = () => {
    const { user } = useAuth();
    if (!user) return <Navigate to="/auth" replace />;
    return <Outlet />;
};

/** Admin only. */
const RequireAdmin = () => {
    const { user } = useAuth();
    if (!UserService.isAdmin(user)) return <Navigate to="/home" replace />;
    return <Outlet />;
};

/** Signed-out only; signed-in visitors go straight to /home. */
const PublicOnly = ({ children }) => {
    const { user } = useAuth();
    if (user) return <Navigate to="/home" replace />;
    return children;
};

function AppRouter() {
    return (
        <Routes>
            <Route path="/" element={<PublicOnly><LandingPage /></PublicOnly>} />
            <Route path="/auth" element={<PublicOnly><AuthPage /></PublicOnly>} />

            <Route element={<RequireAuth />}>
                {/* Full-screen story, no app chrome */}
                <Route path="/recap/:playerId" element={<RecapStory />} />

                {/* Everything else lives inside the shell (header + tabs persist) */}
                <Route element={<Layout />}>
                    <Route path="/home" element={<Home />} />
                    <Route path="/recap" element={<RecapGallery />} />
                    <Route path="/leaderboard" element={<Leaderboard />} />
                    <Route path="/titles" element={<Titles />} />
                    <Route path="/versus" element={<Versus />} />
                    <Route path="/players/:playerId" element={<PlayerProfile />} />
                    <Route path="/profile" element={<PlayerProfile />} />
                    <Route path="/tournaments" element={<Tournaments />} />
                    <Route path="/tournaments/new" element={<NewTournament />} />
                    {/* Old group links land on the tournament list */}
                    <Route path="/groups/*" element={<Navigate to="/tournaments" replace />} />
                    <Route path="/tournaments/:tournamentId" element={<TournamentDetail />} />
                    <Route path="/matches/:matchId" element={<MatchDetail />} />
                    {/* Analytics dashboard goes here, e.g. <Route path="/stats" element={<Stats />} /> */}
                    <Route element={<RequireAdmin />}>
                        <Route path="/user-map" element={<UserMap />} />
                    </Route>
                </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default AppRouter;
