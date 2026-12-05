import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import "leaflet/dist/leaflet.css"
import "./index.css"
import PublicLayout from "./layouts/PublicLayout"
import ConsoleLayout from "./layouts/ConsoleLayout"
import LandingPage from "./pages/public/LandingPage"
import RequestHelpPage from "./pages/public/RequestHelpPage"
import SentPage from "./pages/public/SentPage"
import TrackPage from "./pages/public/TrackPage"
import RiversPage from "./pages/public/RiversPage"
import ConsoleSignInPage from "./pages/console/ConsoleSignInPage"
import DashboardPage from "./pages/console/DashboardPage"
import StatsPage from "./pages/console/StatsPage"
import ConsoleRiversPage from "./pages/console/ConsoleRiversPage"
import ImportPage from "./pages/console/ImportPage"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Public site: anyone, no sign-in */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/request" element={<RequestHelpPage />} />
          <Route path="/sent/:id" element={<SentPage />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/rivers" element={<RiversPage />} />
        </Route>

        {/* Coordinator console: behind sign-in */}
        <Route path="/console/sign-in" element={<ConsoleSignInPage />} />
        <Route path="/console" element={<ConsoleLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="rivers" element={<ConsoleRiversPage />} />
          <Route path="import" element={<ImportPage />} />
        </Route>

        {/* Old addresses */}
        <Route path="/flood-levels" element={<Navigate to="/rivers" replace />} />
        <Route path="/report" element={<Navigate to="/request" replace />} />
        <Route path="/command" element={<Navigate to="/console" replace />} />
        <Route path="/stats" element={<Navigate to="/console/stats" replace />} />
        <Route path="/import" element={<Navigate to="/console/import" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
