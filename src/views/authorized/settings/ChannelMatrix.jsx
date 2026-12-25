import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Spinner, Alert } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import {
  LayoutGrid as FaThLarge,
  RefreshCw as FaSyncAlt,
  Search as FaSearch,
  Check as FaCheck,
  Minus as FaMinus,
  Megaphone as FaBullhorn
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer } from "@/utilities/WPToast";
import { PageLoader } from "@/components";
import { ICON_MAP } from "@/config/menu/authorizedMenu";

/**
 * Read-only view of who has which channel configured.
 *
 * The matrix answers "which of my tenants can send on X" at a glance, which is
 * what the legacy tree view made hard. Secrets are never returned, so this is
 * safe to show to an administrator.
 */
const ChannelMatrix = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [matrix, setMatrix] = useState({ channels: [], providers: [], users: [], rows: [] });
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/user-channels/matrix/all");
      setMatrix(res?.data?.data || { channels: [], providers: [], users: [], rows: [] });
    } catch (err) {
      toast.error(err?.message || "Failed to load channel matrix");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const term = search.trim().toLowerCase();

  const visibleUsers = useMemo(
    () =>
      (matrix.users || []).filter(
        (u) =>
          !term ||
          u.name?.toLowerCase().includes(term) ||
          u.email?.toLowerCase().includes(term)
      ),
    [matrix.users, term]
  );

  /** userId -> { CHANNEL_CODE: { provider, status, enabled } } */
  const lookup = useMemo(() => {
    const map = {};
    (matrix.rows || []).forEach((r) => {
      const key = r.userId || r.user?._id || r.user;
      if (!key) return;
      map[key] = map[key] || {};
      map[key][r.channel] = r;
    });
    return map;
  }, [matrix.rows]);

  if (loading && !matrix.users?.length) return <PageLoader />;

  const channels = matrix.channels || [];

  return (
    <div className="tw:w-full tw:mx-auto tw:px-3 tw:py-4!">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-4!">
        <div>
          <h4 className="tw:mb-1! tw:flex! tw:items-center! tw:gap-2!">
            <FaThLarge className="text-primary" /> Channel Assignment Matrix
          </h4>
          <small className="text-muted">
            Which tenants have which channel configured. Credential values are never displayed.
          </small>
        </div>
        <div className="tw:flex! tw:gap-2! tw:items-center!">
          <div className="tw:relative!">
            <FaSearch className="tw:absolute! text-muted" style={{ top: 10, left: 10 }} />
            <Input
              size="sm" placeholder="Search users…" className="tw:ps-6!"
              style={{ width: 220 }} value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button color="light" size="sm" onClick={load} disabled={loading}>
            {loading ? <Spinner size="sm" /> : <FaSyncAlt />} Refresh
          </Button>
        </div>
      </div>

      {channels.length === 0 ? (
        <Alert color="warning">No channels are registered yet.</Alert>
      ) : (
        <Card className="tw:shadow-sm! border-0">
          <CardBody className="tw:p-0!">
            <div className="table-responsive">
              <Table hover bordered size="sm" className="tw:mb-0! tw:align-middle! tw:text-center!">
                <thead className="table-light">
                  <tr>
                    <th className="tw:text-start!" style={{ minWidth: 220 }}>User</th>
                    {channels.map((c) => {
                      const Icon = ICON_MAP[c.icon] || FaBullhorn;
                      return (
                        <th key={c.code ?? c}>
                          <div className="tw:flex! tw:flex-col! tw:items-center! tw:gap-1!">
                            <Icon className="text-primary" />
                            <span style={{ whiteSpace: "nowrap" }}>{c.name || c}</span>
                            <small className="text-muted tw:font-normal!">{c.code || c}</small>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.length === 0 && (
                    <tr>
                      <td colSpan={channels.length + 1} className="tw:text-center! text-muted tw:py-6!">
                        No users match your search.
                      </td>
                    </tr>
                  )}
                  {visibleUsers.map((u) => {
                    const uid = u._id || u.userId || u.id;
                    const row = lookup[uid] || {};
                    return (
                      <tr key={uid}>
                        <td className="tw:text-start!">
                          <div className="tw:font-semibold!">{u.name}</div>
                          <small className="text-muted">{u.email}</small>
                          {u.role && <Badge color="light" className="text-dark border tw:ms-1!">{u.role}</Badge>}
                        </td>
                        {channels.map((c) => {
                          const code = c.code ?? c;
                          const cell = row[code];
                          if (!cell) {
                            return (
                              <td key={code} className="text-muted">
                                <FaMinus className="tw:opacity-25!" />
                              </td>
                            );
                          }
                          return (
                            <td key={code}>
                              <FaCheck
                                className={cell.enabled === false ? "text-secondary" : "text-success"}
                                title={cell.provider || code}
                              />
                              <div style={{ fontSize: "0.7rem" }} className="text-muted">
                                {cell.provider || ""}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
};

export default ChannelMatrix;
