import apiClient, { getApiResponseData } from "@apiService";
import Swal from "sweetalert2";

export const handleImpersonateLogin = async (targetUser) => {
  const targetName = targetUser.fullName || targetUser.name || targetUser.email;
  const result = await Swal.fire({
    titleText: `Login as "${targetName}"?`,
    text: "Open a new tab to keep your admin console active, or switch accounts in this tab.",
    icon: "question",
    showCancelButton: true,
    showDenyButton: true,
    confirmButtonColor: "#2563eb",
    denyButtonColor: "#475569",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: "🚀 Open in New Tab",
    denyButtonText: "Open in Current Tab",
    cancelButtonText: "Cancel",
  });

  if (!result.isConfirmed && !result.isDenied) return;
  // Open while the confirmation click still has browser user activation.
  const tab = result.isConfirmed ? window.open("about:blank", "_blank") : window;
  if (!tab) {
    return Swal.fire({ icon: "warning", title: "New tab blocked", text: "Allow pop-ups or choose Open in Current Tab." });
  }

  try {
    const res = await apiClient.post(`/users/impersonate/${targetUser._id}`);
    const { token, user } = getApiResponseData(res) || {};
    if (!token || !user?.role || String(user._id || user.id) !== String(targetUser._id)) {
      throw new Error("The server did not return a valid session for this user.");
    }
    if (tab.closed) return;

    // Keep both identities scoped to the destination tab, out of URLs and shared storage.
    const storage = tab.sessionStorage;
    const read = (key) => sessionStorage.getItem(key) || localStorage.getItem(key);
    const adminToken = read("authToken");
    if (!adminToken) throw new Error("Your session expired. Please sign in again.");
    storage.setItem("impersonatorAdminToken", adminToken);
    storage.setItem("impersonatorAdminUser", read("userData") || "{}");
    storage.setItem("impersonatorAdminRole", read("userRole") || "");
    storage.setItem("userData", JSON.stringify(user));
    storage.setItem("userRole", user.role);
    storage.setItem("authToken", token);
    tab.location.replace("/authorized/dashboard");
  } catch (err) {
    if (tab !== window && !tab.closed) tab.close();
    console.error("Impersonate Error:", err);
    Swal.fire({
      icon: "error",
      title: "Login Failed",
      text: err?.response?.data?.message || err.message || "Failed to log in as user",
    });
  }
};
