import { useState } from "react";

export default function ProfileAvatar({ src, name, className }) {
  const [failed, setFailed] = useState(null);
  const initials = (name || "User").trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]).join("").toUpperCase();
  return src && src !== failed
    ? <img className={className} src={src} alt={name} onError={() => setFailed(src)} />
    : <span className={className + " profile-initials"} aria-label={name}>{initials}</span>;
}
