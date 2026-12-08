import { jwtDecode } from "jwt-decode";

/**
 * Resolves the current logged-in user's role from storage or JWT token.
 */
export const getCurrentUserRole = () => {
  try {
    const storedRole =
      sessionStorage.getItem("userRole") || localStorage.getItem("userRole");
    if (storedRole) return String(storedRole).toUpperCase();

    const rawUser =
      sessionStorage.getItem("userData") ||
      localStorage.getItem("userData") ||
      sessionStorage.getItem("user") ||
      localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.role) return String(parsed.role).toUpperCase();
    }

    const token =
      sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
    if (token) {
      const decoded = jwtDecode(token);
      if (decoded?.role) return String(decoded.role).toUpperCase();
    }
  } catch {
    // Fallback below
  }
  return "";
};

export const isAdminOrDevOps = () =>
  ["DEVOPS", "ADMIN"].includes(getCurrentUserRole());
