import {
  ShieldCheck as FaShieldAlt
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

const PORTAL_VERSION = import.meta.env.VITE_PORTAL_VERSION;

const AdminFooter = () => {
  const { isHindi } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer className="adm-footer" role="contentinfo">
      <span className="adm-footer-left">
        © {year} BeyondSend. {isHindi ? "सर्वाधिकार सुरक्षित।" : "All Rights Reserved."}
      </span>
      <span className="adm-footer-tag">
        <FaShieldAlt className="adm-footer-tag-icon" />
        <span>BeyondSend Platform</span>
        <span className="adm-footer-ver-badge">v{PORTAL_VERSION || "1.0"}</span>
      </span>
    </footer>
  );
};

export default AdminFooter;
