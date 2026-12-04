import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import "leaflet/dist/leaflet.css"
import "./index.css"
import App from "./App"
import CommandPage from "./pages/CommandPage"
import ReportPage from "./pages/ReportPage"
import ImportPage from "./pages/ImportPage"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<App />}>
          <Route path="/" element={<Navigate to="/command" replace />} />
          <Route path="/command" element={<CommandPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="*" element={<Navigate to="/command" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
