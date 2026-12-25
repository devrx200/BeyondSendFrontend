import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
const PageLoader = ({ text, subtext, inline = false }) => {
  const { isHindi } = useLanguage ? useLanguage() : { isHindi: true };

  const defaultSubtext = isHindi ? "कृपया प्रतीक्षा करें..." : "Loading, please wait...";

  if (inline) {
    return (
      <div
        className="tw:flex! tw:flex-col! tw:items-center! tw:justify-center! tw:p-4! tw:w-full!"
        style={{ minHeight: "180px" }}
        role="status"
        aria-live="polite"
      >
        <img
          src="/loader.gif"
          alt="Loading..."
          className="site-loader-gif"
          style={{ width: "56px", height: "auto" }}
        />
        {subtext !== false && (
          <small className="text-muted tw:mt-2! tw:font-medium!" style={{ fontSize: "12px" }}>
            {subtext || text || defaultSubtext}
          </small>
        )}
      </div>
    );
  }

  return (
    <div className="site-global-loader-backdrop" role="status" aria-live="polite">
      <img
        src="/loader.gif"
        alt="Loading..."
        className="site-loader-gif"
        style={{ width: "68px", height: "auto" }}
      />
      {subtext !== false && (
        <span
          className="tw:mt-2! text-dark tw:font-semibold!"
          style={{
            fontSize: "12.5px",
            letterSpacing: "0.2px",
            textShadow: "0 1px 4px rgba(255, 255, 255, 0.95)",
          }}
        >
          {subtext || text || defaultSubtext}
        </span>
      )}
    </div>
  );
};

export default PageLoader;
