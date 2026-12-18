import { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Alert,
  Spinner,
  Table,
} from "reactstrap";
import {
  FaCheckCircle,
  FaCog,
  FaPlug,
  FaStar,
  FaSyncAlt,
  FaTrashAlt,
  FaUserTag,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import apiClient, { getApiResponseData } from "@apiService";
import { isAdminOrDevOps } from "../../utilities/authRole";

const ChannelAccountsSwitcher = ({
  channel = "",
  userId = "",
  title = "Connected Accounts & Primary Selection",
  onPrimaryChanged,
}) => {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actingId, setActingId] = useState("");
  const [reconnectingId, setReconnectingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const isSuper = isAdminOrDevOps();

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const params = {};
      if (channel) params.channel = channel;
      if (isSuper && userId) params.userId = userId;
      const res = await apiClient.get("/user-config/my-accounts", { params });
      const list = getApiResponseData(res) || res?.data || [];
      setAccounts(Array.isArray(list) ? list : []);
    } catch (err) {
      setAccounts([]);
      setLoadError(err?.response?.data?.message || err?.message || "Failed to load configured accounts.");
    } finally {
      setLoading(false);
    }
  }, [channel, isSuper, userId]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const handleSetPrimary = async (acc) => {
    if (!acc?.configId) return;
    setActingId(acc.configId);
    try {
      await apiClient.post("/user-config/set-primary-account", {
        channel: acc.channel || channel || "whatsapp",
        configId: acc.configId,
        ...(isSuper && userId ? { userId } : {}),
      });
      Swal.fire({
        icon: "success",
        title: "Primary Account Updated",
        text: `${acc.displayName || acc.userId} is now your active Primary account.`,
        timer: 1600,
        showConfirmButton: false,
      });
      await fetchAccounts();
      if (typeof onPrimaryChanged === "function") {
        await onPrimaryChanged();
      }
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
        icon: "success",
        title: "Account Reconnected & Synced",
        text: synced.senderNumber
          ? `Live number verified: +${synced.senderNumber}${synced.verifiedName ? ` (${synced.verifiedName})` : ""}`
          : "Account profile synchronized successfully.",
        timer: 1800,
        showConfirmButton: false,
      });
      await fetchAccounts();
      if (typeof onPrimaryChanged === "function") {
        await onPrimaryChanged();
      }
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
      await fetchAccounts();
      if (typeof onPrimaryChanged === "function") {
        await onPrimaryChanged();
      }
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

  return (
    <Card className="border-0 shadow-sm rounded-3">
      <CardHeader className="bg-white border-0 fw-bold d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
        <div className="d-flex align-items-center gap-2">
          <FaUserTag className="text-success" />
          <span>{title}</span>
          <Badge color="light" className="border text-dark">
            {accounts.length} {accounts.length === 1 ? "Account" : "Accounts"}
          </Badge>
        </div>
        <div className="d-flex align-items-center gap-2">
          {isSuper && (
            <Button
              tag={Link}
              to={userId ? `/authorized/config/communication/${userId}` : "/authorized/config/communication"}
              color="primary"
              outline
              size="sm"
              className="fw-semibold d-flex align-items-center gap-1"
            >
              <FaCog size={12} /> Configure Gateways
            </Button>
          )}
          <Button
            color="light"
            size="sm"
            className="border fw-semibold d-flex align-items-center gap-1"
            onClick={fetchAccounts}
            disabled={loading}
          >
            {loading ? <Spinner size="sm" /> : <FaSyncAlt size={11} />}
            <span>Reload List</span>
          </Button>
        </div>
      </CardHeader>
      <CardBody className="p-0">
        {loadError ? (
          <Alert color="danger" className="m-3 mb-0">{loadError}</Alert>
        ) : loading ? (
          <div className="text-center py-4 text-muted small">
            <Spinner size="sm" className="me-2" /> Loading connected accounts...
          </div>
        ) : accounts.length === 0 ? (
          <div className="text-center py-4 text-muted small">
            No configured accounts found. Contact your administrator to connect an account.
          </div>
        ) : (
          <Table responsive hover className="mb-0 align-middle">
            <thead className="table-light" style={{ fontSize: "12px" }}>
              <tr>
                <th>Account / Business Name</th>
                {!channel && <th>Channel</th>}
                <th>User ID</th>
                <th>Sender / Phone</th>
                <th>Details</th>
                <th>Status</th>
                <th className="text-end">Reconnect / Primary</th>
              </tr>
            </thead>
            <tbody style={{ fontSize: "13px" }}>
              {accounts.map((acc) => {
                const isBusy = actingId === acc.configId;
                const isReconnecting = reconnectingId === acc.configId;
                const isDeleting = deletingId === acc.configId;
                return (
                  <tr
                    key={`${acc.channel}-${acc.configId}`}
                    className={acc.isPrimary ? "table-success bg-opacity-10" : ""}
                  >
                    <td>
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        {acc.displayName && <span className="fw-bold text-dark">{acc.displayName}</span>}
                        {isSuper && acc.providerCode && (
                          <Badge color="info" className="text-uppercase" style={{ fontSize: "10px" }}>
                            {acc.providerCode}
                          </Badge>
                        )}
                      </div>
                    </td>
                    {!channel && (
                      <td>
                        <Badge color="secondary" className="text-uppercase">
                          {acc.channel}
                        </Badge>
                      </td>
                    )}
                    <td>
                      {acc.userId && (
                        <code className="text-dark bg-light px-2 py-0.5 rounded border">
                          {acc.userId}
                        </code>
                      )}
                    </td>
                    <td className="font-monospace fw-semibold text-dark">
                      {acc.senderNumber && `+${acc.senderNumber}`}
                    </td>
                    <td className="small text-muted">
                      {acc.wabaId ? (
                        <div>ID: <span className="font-monospace text-dark">{acc.wabaId}</span></div>
                      ) : null}
                      {acc.phoneNumberId ? (
                        <div>Phone Number ID: <span className="font-monospace text-dark">{acc.phoneNumberId}</span></div>
                      ) : null}
                      {acc.quality && (
                        <div>Quality: <span className="text-uppercase fw-semibold">{acc.quality}</span></div>
                      )}
                    </td>
                    <td>
                      {acc.status && (
                        <Badge
                          color={acc.status === "ACTIVE" ? "success" : "secondary"}
                          pill
                          style={{ fontSize: "10.5px" }}
                        >
                          {acc.status}
                        </Badge>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex align-items-center gap-2">
                        {acc.channel === "whatsapp" && (
                          <Button
                            size="sm"
                            color="light"
                            className="border fw-semibold d-flex align-items-center gap-1"
                            disabled={isReconnecting || isBusy}
                            onClick={() => handleReconnect(acc)}
                            title="Reconnect and refresh live sender number from account profile"
                          >
                            {isReconnecting ? <Spinner size="sm" /> : <FaPlug size={11} className="text-primary" />}
                            <span>Reconnect</span>
                          </Button>
                        )}

                        {acc.isPrimary ? (
                          <Badge
                            color="success"
                            pill
                            className="px-3 py-2 d-inline-flex align-items-center gap-1"
                          >
                            <FaCheckCircle size={11} /> Active Primary
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            color="success"
                            outline
                            className="fw-semibold d-flex align-items-center gap-1"
                            disabled={isBusy || isReconnecting || isDeleting || !acc.isActive || acc.status !== "ACTIVE"}
                            onClick={() => handleSetPrimary(acc)}
                          >
                            {isBusy ? <Spinner size="sm" /> : <FaStar size={11} />}
                            <span>Set as Primary</span>
                          </Button>
                        )}

                        {isSuper && (
                          <Button
                            size="sm"
                            color="danger"
                            outline
                            className="fw-semibold d-flex align-items-center gap-1"
                            disabled={isBusy || isReconnecting || isDeleting}
                            onClick={() => handleDeleteAccount(acc)}
                            title="Delete this configured account (Admin/DevOps only)"
                          >
                            {isDeleting ? <Spinner size="sm" /> : <FaTrashAlt size={11} />}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </CardBody>
    </Card>
  );
};

export default ChannelAccountsSwitcher;
