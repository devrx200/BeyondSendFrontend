import { BrowserRouter as Router } from "react-router-dom";
import { LanguageProvider } from "./contexts/LanguageContext";
import { AccessibilityProvider } from "./contexts/AccessibilityContext";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import LanguageToggleFloating from "./utilities/LanguageToggleFloating";
import FeedbackToggleFloating from "./utilities/FeedbackToggleFloating";
import AppRoutes from "./routes/routes";
import GlobalLinkHandler from "./utilities/GlobalLinkHandler";
import GlobalTooltip from "./utilities/GlobalTooltip";
import { ToastContainer } from "./utilities/WPToast";
import "./assets/css/tailwind.css";
import "./App.scss";
import "./assets/css/BeyondSendTheme.scss";
import "./assets/css/PublicPages.scss";
function App() {
  return (
    <Router basename="/">
      <AuthProvider>
        <ThemeProvider>
          <LanguageProvider>
            <AccessibilityProvider>
              <AppRoutes />
              <GlobalLinkHandler />
              <GlobalTooltip />
              <ToastContainer />
              <LanguageToggleFloating />
              <FeedbackToggleFloating />
            </AccessibilityProvider>
          </LanguageProvider>
        </ThemeProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
