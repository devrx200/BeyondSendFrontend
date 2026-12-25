import { createContext } from "react";

// Nested role guards render their own Outlet, so navigation uses a separate context.
export const InboxNavigation = createContext({ inboxViews: null, closeNavigation: () => {} });
