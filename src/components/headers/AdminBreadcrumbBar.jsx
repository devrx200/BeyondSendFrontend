import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  House as FaHome,
  ChevronRight,
  Sun as FaSun,
  Cloud as FaCloud
} from "lucide-react";

import { useLanguage } from "@/contexts/LanguageContext";

const HINDI_SEGMENTS = {
  dashboard: "डैशबोर्ड",
  tutorials: "ट्यूटोरियल",
  "help-guidance": "सहायता और मार्गदर्शन",
  "feedback-list": "उपयोगकर्ता प्रतिक्रिया",
  "contact-management": "संपर्क प्रबंधन",
  "new-updates-management": "नवीन सूचनाएं",
  "important-page-management": "महत्वपूर्ण पृष्ठ",
  "media-library": "मीडिया लाइब्रेरी",
  "manage-brands": "ब्रांड प्रबंधन",
  "manage-categories": "श्रेणी प्रबंधन",
  "admin-user-management": "व्यवस्थापक प्रबंधन",
  "activity-log-management": "गतिविधि लॉग",
  "db-backup-management": "डेटाबेस बैकअप",
  "session-manager": "सत्र प्रबंधन",
  "footer-section-manager": "पाद अनुभाग",
  "header-management": "शीर्षलेख प्रबंधन",
  account: "खाता",
  "my-wallet": "मेरा वॉलेट",
  "profile-settings": "प्रोफ़ाइल सेटिंग्स"
};

const formatLabel = (segment, isHindi) => {
  if (isHindi && HINDI_SEGMENTS[segment.toLowerCase()]) {
    return HINDI_SEGMENTS[segment.toLowerCase()];
  }
  return segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Compact context strip under the notice ticker.
 * Keeps navigation trail and local weather only — date/time live once in the header.
 */
const BreadcrumbBar = () => {
  const { pathname } = useLocation();
  const { isHindi } = useLanguage();
  const [weather, setWeather] = useState(null);

  const trail = pathname
    .split("/")
    .filter(Boolean)
    .filter((segment) => segment !== "admin" && segment !== "authorized");

  useEffect(() => {
    let isActive = true;

    const fetchWeather = async () => {
      try {
        if (typeof navigator !== "undefined" && !navigator.onLine) return;
        const res = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=21.2514&longitude=81.6296&current=temperature_2m,weather_code&timezone=auto",
          { cache: "no-store" }
        ).catch(() => null);

        if (!res || !res.ok) return;
        const data = await res.json().catch(() => null);

        if (isActive && data?.current) setWeather(data.current);
      } catch {
        // Offline / blocked network — widget simply stays hidden.
      }
    };

    fetchWeather();
    const id = setInterval(fetchWeather, 30 * 60 * 1000);
    return () => {
      isActive = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="adm-breadcrumb-bar">
      <nav aria-label="breadcrumb" className="adm-breadcrumb-nav">
        <ol className="adm-breadcrumb">
          <li className="adm-bc-item">
            <Link
              to="/authorized/dashboard"
              className="adm-bc-home"
              title={isHindi ? "डैशबोर्ड पर जाएं" : "Go to Dashboard"}
              aria-label="Dashboard Home"
            >
              <FaHome size={14} />
              <span>{isHindi ? "डैशबोर्ड" : "Dashboard"}</span>
            </Link>
          </li>
          {trail
            .filter((segment) => segment.toLowerCase() !== "dashboard")
            .map((segment, index, list) => {
              const isLast = index === list.length - 1;
              const routeTo = `/authorized/${list.slice(0, index + 1).join("/")}`;
              const label = formatLabel(segment, isHindi);
              return (
                <li
                  key={routeTo}
                  className={`adm-bc-item ${isLast ? "is-active" : ""}`}
                  aria-current={isLast ? "page" : undefined}
                >
                  <ChevronRight size={13} className="adm-bc-sep" aria-hidden="true" />
                  {isLast ? (
                    <span className="adm-bc-current">{label}</span>
                  ) : (
                    <Link to={routeTo} className="adm-bc-link" title={label}>{label}</Link>
                  )}
                </li>
              );
            })}
        </ol>
      </nav>

      {weather && (
        <div className="adm-breadcrumb-meta">
          <span
            className="adm-weather-widget"
            title={isHindi ? "स्थानीय तापमान" : "Local Temperature"}
          >
            {weather.weather_code <= 1 ? <FaSun size={13} /> : <FaCloud size={13} />}
            <span>{Math.round(weather.temperature_2m)}&deg;C</span>
          </span>
        </div>
      )}
    </div>
  );
};

export default BreadcrumbBar;
