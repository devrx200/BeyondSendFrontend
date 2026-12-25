import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { ServerProvider } from "./contexts/ServerContext.jsx";
import App from './App.jsx';
import { encodeBase64, decodeBase64 } from "./utilities/rXBase64.js";
import apiClient from "@apiService";

globalThis.encodeBase64 = encodeBase64;
globalThis.decodeBase64 = decodeBase64;
globalThis.apiClient = apiClient;
if (typeof window !== "undefined") {
  window.encodeBase64 = encodeBase64;
  window.decodeBase64 = decodeBase64;
  window.apiClient = apiClient;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <HelmetProvider>
      <ServerProvider>
        <App />
      </ServerProvider>
    </HelmetProvider>
  </StrictMode>
);
