import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert, Spinner } from "@/components/ui/feedback";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import {
  CircleCheck as FaCheckCircle,
  Cog as FaCog,
  Plug as FaPlug,
  Star as FaStar,
  RefreshCw as FaSyncAlt,
  Trash2 as FaTrashAlt,
  ContactRound as FaAddressCard,
  PowerOff as FaPowerOff
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import apiClient, { getApiResponseData } from "@apiService";
import { isAdminOrDevOps } from "../../utilities/authRole";
import { encryptUserId } from "../../utilities/secureId";
import WhatsappProviderTools, { WhatsappProfileActions } from "./WhatsappProviderTools";

const accountName = a => a.verifiedName || a.displayName || a.accountLabel || a.userId || "WhatsApp account";
const phone = n => n ? "+" + String(n).replace(/^\+/, "") : "";
const date = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString("en-IN", { dateStyle:"medium", timeStyle:"short" }) : "";
const humanize = value => String(value || "").replace(/^TIER_/,"").replaceAll("_"," ").toLowerCase().replace(/^./, c => c.toUpperCase());
// Older API instances omit capability flags. Only an explicit false disables a channel.
const normalizeAccount = a => {
  const enabled = a.channelEnabled !== false;
  const active = enabled && a.isActive === true && a.status === "ACTIVE";
  const supports = a.supportsReconnect ?? (a.channel === "whatsapp" && !!a.configId);
  return {...a,channelEnabled:enabled,supportsReconnect:supports,
    canReconnect:a.canReconnect ?? (supports && active),
    canSetPrimary:a.canSetPrimary ?? (active && !a.blocked)};
};
const statusOf = a => {
  if (a.channelEnabled === false) return ["secondary","Channel off"];
  if (a.pausedByClient) return ["warning","Paused"];
  if (a.blocked) return ["danger",humanize([a.wabaStatus,a.numberStatus].find(v => /BANNED|BLOCKED|SUSPENDED|DISABLED|REJECTED|DISCONNECTED/i.test(v)) || "Restricted")];
  if (!a.isActive || a.status !== "ACTIVE") return ["secondary",humanize(a.status === "ACTIVE" ? "Inactive" : a.status)];
  return ["success","Active"];
};

function accountStatusMessage(account,admin) {
  if (account.canToggleActive && !account.isActive) return "Enable this account to reconnect or select it as primary.";
  if (account.blocked) return "Sending is restricted by the provider. Reconnect to check the current status.";
  if (!account.channelEnabled) return admin ? "Enable WhatsApp in Configuration." : "Ask your administrator to enable WhatsApp.";
  return admin ? "Verify the account in Configuration." : "Ask your administrator to verify this account.";
}

function FieldGroup({title, fields}) {
  const rows = fields.filter(([,value]) => value !== "" && value != null);
  return <section className="wa-field-group">
    <h6>{title}</h6>
    {rows.length ? <dl>{rows.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      : <p className="text-muted tw:mb-0! small">No business profile details supplied by the provider.</p>}
  </section>;
}

function AccountDetails({account:a, isSuper, userId, onRefresh, readOnly, busy, setBusy}) {
  const profile = a.profile || {};
  return <>
    {a.channel === "whatsapp" && <WhatsappProfileActions account={a} userId={isSuper ? userId : ""}
      onRefresh={onRefresh} readOnly={readOnly} busy={busy} setBusy={setBusy}/>}
    {[profile.category,profile.description,profile.email,profile.address,profile.websites?.length,profile.catalogId,profile.hosting].some(Boolean) &&
      <FieldGroup title="Business details" fields={[
        ["Business category",humanize(profile.category || profile.vertical)],["Description",profile.description],["Email",profile.email],
        ["Address",profile.address],["Websites",profile.websites?.join(", ")],
        ["Catalog ID",profile.catalogId],["Hosting",humanize(profile.hosting)],
      ]}/>}
    <FieldGroup title="Account configuration" fields={[
      ["Account",a.accountLabel],["User ID",a.userId],["Default sender",phone(a.senderNumber)],
      ["WhatsApp Business Account ID",a.wabaId],["Phone number ID",a.phoneNumberId],
      ["Account status",humanize(a.wabaStatus)],["Number status",humanize(a.numberStatus)],
      ["Sending",profile.sending],["Gateway health",humanize(profile.health)],
      ["Business quality",humanize(profile.wabaQuality)],["API status",humanize(profile.apiStatus)],
      ["Calling",humanize(profile.callStatus)],["Max. phone numbers",profile.maxPhones],
      ["Restriction",profile.restriction],["Rejection reason",profile.rejectionReason],
      ["Quality",humanize(a.quality)],["Messaging limit",humanize(a.messagingLimit)],
      ["Routing",humanize(a.routingTier || "Not routed")],["Routing mode",/^(primary|primary_only)$/i.test(a.routingMode) ? "Primary only" : humanize(a.routingMode)],
      ["Last verified",date(a.lastVerifiedAt) || "Not verified"],["Last profile sync",date(a.lastSyncedAt)],
      ...(isSuper ? [["Provider",a.providerCode],["Configuration ID",a.configId],["Token expires",date(a.tokenExpiresAt)],
        ["Callback key",a.callbackConfigured ? "Configured" : "Not configured"]] : []),
    ]}/>
    {a.senders?.length > 1 && <FieldGroup title="Sender numbers" fields={a.senders.map(s => [phone(s.number),[s.name,s.status,s.isDefault && "Default"].filter(Boolean).join(" · ")])}/>}
    {isSuper && !readOnly && a.channel === "whatsapp" && a.canReconnect && /^(routemobile|routemobile_wa|wbs)$/i.test(a.providerCode) &&
      <WhatsappProviderTools account={a} userId={userId} busy={busy} setBusy={setBusy}/>}
  </>;
}

const ChannelAccountsSwitcher = ({
  channel = "",
  userId = "",
  title = "WhatsApp accounts",
  readOnly = false,
  revision = 0,
  detailId = "",
  onClose,
  onPrimaryChanged,
}) => {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actingId, setActingId] = useState("");
  const [reconnectingId, setReconnectingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [selectedId, setSelectedId] = useState(detailId);
  const changed = useRef(false);
  const closeDetails = () => { setSelectedId(""); onClose?.(changed.current); };
  const isSuper = isAdminOrDevOps();
  const generation = useRef(0);
  const selected = accounts.find(a => a.configId === selectedId);
  const [profileAction, setProfileAction] = useState("");
  const busy = Boolean(profileAction || actingId || reconnectingId || deletingId || loading);
  const configPath = userId ? "/authorized/config/communication/" + encryptUserId(userId) : "/authorized/config/communication";
  const refreshAll = async () => {
    changed.current = true;
    await fetchAccounts();
    await onPrimaryChanged?.();
  };

  const fetchAccounts = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true);
    setLoadError("");
    try {
      const params = {};
      if (channel) params.channel = channel;
      if (isSuper && userId) params.userId = userId;
      const res = await apiClient.get("/user-config/my-accounts", { params });
      const list = getApiResponseData(res) || res?.data || [];
      if (request === generation.current) setAccounts(Array.isArray(list) ? list.map(normalizeAccount).sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)) : []);
    } catch (err) {
      if (request !== generation.current) return;
      setAccounts([]);
      setLoadError(err?.response?.data?.message || err?.message || "Failed to load configured accounts.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [channel, isSuper, userId]);

  useEffect(() => {
    fetchAccounts();
    return () => { generation.current++; };
  }, [fetchAccounts, revision]);

  const handleSetPrimary = async (acc) => {
    if (!acc?.configId) return;
    setActingId(acc.configId);
    try {
      await apiClient.post("/user-config/set-primary-account", {
        channel: acc.channel || channel || "whatsapp",
        configId: acc.configId,
        ...(isSuper && userId ? { userId } : {}),
      });
      window.dispatchEvent(new Event("bs-primary-changed"));
      try {
        localStorage.setItem("bs-primary-changed", String(Date.now()));
      } catch {
        // The current tab still receives the change when browser storage is disabled.
      }
      Swal.fire({
        icon: "success",
        title: "Primary Account Updated",
        text: `${acc.displayName || acc.userId} is now your active Primary account.`,
        timer: 1600,
        showConfirmButton: false,
      });
      await refreshAll();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Could Not Switch Primary",
        text: err?.response?.data?.message || err?.message || "Failed to update primary account.",
      });
    } finally {
      setActingId("");
    }
  };

  const handleReconnect = async (acc) => {
    const ch = String(acc?.channel || channel || "whatsapp").toLowerCase();
    if (ch !== "whatsapp") {
      await fetchAccounts();
      return;
    }
    setReconnectingId(acc.configId || "active");
    try {
      const res = await apiClient.post("/user-config/reconnect-my-account", {
        configId: acc.configId,
        ...(isSuper && userId ? { userId } : {}),
      });
      const synced = getApiResponseData(res) || {};
      Swal.fire({
        icon: synced.blocked ? "warning" : "success",
        title: synced.blocked ? "Profile refreshed · sending restricted" : "Profile reconnected",
        text: synced.senderNumber
          ? `Live number verified: +${synced.senderNumber}${synced.verifiedName ? ` (${synced.verifiedName})` : ""}`
          : "Account profile synchronized successfully.",
        timer: 1800,
        showConfirmButton: false,
      });
      await refreshAll();
    } catch (err) {
      Swal.fire({
        icon: "warning",
        title: "Reconnect Check",
        text:
          err?.response?.data?.message ||
          err?.message ||
          "Could not reach live account profile right now.",
      });
    } finally {
      setReconnectingId("");
    }
  };

  const handleDeleteAccount = async (acc) => {
    if (!acc?.configId) return;
    const confirmed = await Swal.fire({
      icon: "warning",
      title: "Delete This Account?",
      text: `Remove ${acc.displayName || acc.userId || acc.senderNumber || "this account"} from your configured accounts?`,
      showCancelButton: true,
      confirmButtonColor: "#dc3545",
      confirmButtonText: "Yes, Delete Account",
    });
    if (!confirmed.isConfirmed) return;

    setDeletingId(acc.configId);
    try {
      await apiClient.post("/user-config/delete-my-account", {
        channel: acc.channel || channel || "whatsapp",
        configId: acc.configId,
        ...(isSuper && userId ? { userId } : {}),
      });
      Swal.fire({
        icon: "success",
        title: "Account Deleted",
        text: "Configured account removed successfully.",
        timer: 1500,
        showConfirmButton: false,
      });
      await refreshAll();
      closeDetails();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Delete Failed",
        text: err?.response?.data?.message || err?.message || "Failed to delete account.",
      });
    } finally {
      setDeletingId("");
    }
  };

  const toggleStatus = async a => {
    if (busy) return;
    if (a.isActive && !window.confirm("Pause " + accountName(a) + "? This removes the account from active routing.")) return;
    setActingId(a.configId);
    try {
      await apiClient.patch("/user-config/account/toggle-active",{
        channel:a.channel,configId:a.configId,isActive:!a.isActive,...(isSuper && userId ? {userId} : {}),
      });
      await refreshAll();
    } catch (err) {
      Swal.fire({icon:"error",title:"Status unchanged",text:err.message});
    } finally { setActingId(""); }
  };

  function actions(a, inside = false) {
    const id = a.configId;
    return <div className="wa-account-actions">
      {!inside && <Button type="button" color="light" size="sm" className="border" onClick={() => setSelectedId(id)}>
        <FaAddressCard/> Profile
      </Button>}
      {!readOnly && a.canToggleActive && (!a.isActive || inside) && <Button type="button" color={a.isActive ? "secondary" : "success"}
        outline size="sm" disabled={busy} onClick={() => toggleStatus(a)}>
        <FaPowerOff/> {a.isActive ? "Pause" : "Enable"}
      </Button>}
      {!readOnly && a.supportsReconnect && <Button type="button" color="light" className="border" size="sm"
        disabled={busy || !a.canReconnect} onClick={() => handleReconnect(a)}
        title={a.canReconnect ? "Verify the saved login and refresh this sender" : "Ask your administrator to activate this account"}>
        {reconnectingId === id ? <Spinner size="sm"/> : <FaPlug/>} Reconnect
      </Button>}
      {!readOnly && !a.isPrimary && a.isActive && <Button type="button" color="success" outline size="sm"
        disabled={busy || !a.canSetPrimary} onClick={() => handleSetPrimary(a)}>
        {actingId === id ? <Spinner size="sm"/> : <FaStar/>} Set as Primary
      </Button>}
      {isSuper && !readOnly && inside && <Button type="button" color="danger" outline size="sm" disabled={busy}
        onClick={() => handleDeleteAccount(a)}><FaTrashAlt/> Delete</Button>}
    </div>;
  }

  return <>
    {!detailId && <Card className="wa-accounts border tw:shadow-none! tw:mb-0!">
    <CardHeader className="bg-white tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:py-2! tw:px-4!">
      <div className="tw:flex! tw:items-center! tw:gap-2!">
        <FaWhatsapp size={19} className="text-success"/>
        <strong>{title}</strong>
        <Badge color="light" className="text-dark border" pill>{accounts.length}</Badge>
      </div>
      <div className="wa-account-actions">
        {isSuper && !readOnly && <Button tag={Link} to={configPath} color="primary" outline size="sm"><FaCog/> Configure</Button>}
        <Button type="button" color="light" size="sm" className="border" onClick={refreshAll} disabled={busy}>
          {loading ? <Spinner size="sm"/> : <FaSyncAlt/>} Reload
        </Button>
      </div>
    </CardHeader>
    <CardBody className="tw:p-0!" aria-busy={loading}>
      {loadError ? <Alert fade={false} color="danger" className="tw:m-2!">{loadError}</Alert>
      : accounts.length === 0 ? <div className="tw:p-4! tw:text-center! text-muted small">
        {loading ? "Loading accounts…" : isSuper ? "No accounts configured for this profile." : "Ask your administrator to connect a WhatsApp account."}
      </div>
      : accounts.map(a => {
        const [color,status] = statusOf(a);
        return <article key={a.channel + "-" + a.configId} className={"wa-account-row" + (a.isPrimary ? " wa-current" : "")}>
          <div className="wa-account-identity">
            <span className="wa-avatar" aria-hidden="true">
              {accountName(a).trim().slice(0,1).toUpperCase()}
              {a.profile?.photoUrl && <img src={a.profile.photoUrl} alt="" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;}}/>}
            </span>
            <div><div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
              <strong>{accountName(a)}</strong>
              {a.isPrimary && <span className="wa-primary"><FaCheckCircle/> Primary</span>}
            </div>
            <small>{[a.userId && "ID " + a.userId, isSuper && a.providerCode].filter(Boolean).join(" · ") || "No user ID"}</small></div>
          </div>
          <div className="wa-account-number">
            <strong>{phone(a.senderNumber) || "No sender"}</strong>
            <small>{a.wabaId ? "WABA ID " + a.wabaId : a.phoneNumberId ? "Phone ID " + a.phoneNumberId : "No business ID"}</small>
          </div>
          <div className="wa-account-health">
            <span className={"wa-state text-" + color}><span/>{status}</span>
            <small>{a.numberStatus === "CONNECTED" && a.isActive && a.channelEnabled ? "Connected · " : ""}{a.quality ? "Quality " + humanize(a.quality) : a.lastVerifiedAt ? "Quality unavailable" : "Not verified"}</small>
          </div>
          {actions(a)}
        </article>;
      })}
    </CardBody>
    </Card>}
    {detailId && !selected && <Modal isOpen centered toggle={closeDetails}>
      <ModalHeader toggle={closeDetails}>WhatsApp account</ModalHeader>
      <ModalBody>{loading ? <Spinner size="sm"/> : loadError || "Account no longer available."}</ModalBody>
    </Modal>}
    {selected && <Modal isOpen centered scrollable size="lg" className="wa-account-modal"
      toggle={busy ? undefined : closeDetails} aria-labelledby="wa-account-title">
      <ModalHeader toggle={busy ? undefined : closeDetails}>
        <span id="wa-account-title">{accountName(selected)}</span>
        {selected.isPrimary && <span className="wa-primary tw:ms-2!"><FaCheckCircle/> Primary</span>}
      </ModalHeader>
      <ModalBody>
        {!selected.canSetPrimary && <Alert fade={false} color="warning" className="tw:py-2! small">
          {accountStatusMessage(selected,isSuper)}
        </Alert>}
        <AccountDetails key={selected.configId} busy={profileAction || busy} setBusy={setProfileAction} account={selected} isSuper={isSuper} userId={userId} onRefresh={refreshAll} readOnly={readOnly}/>
      </ModalBody>
      <ModalFooter className="tw:justify-between! tw:gap-2!">
        <Button type="button" color="light" size="sm" disabled={busy} onClick={closeDetails}>Close</Button>
        {actions(selected,true)}
      </ModalFooter>
    </Modal>}
  </>;
};

export default ChannelAccountsSwitcher;
