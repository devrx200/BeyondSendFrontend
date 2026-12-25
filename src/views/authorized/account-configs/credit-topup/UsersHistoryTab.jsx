import { X as XGlyph } from "lucide-react";
import React from "react";
import { Table } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Input, InputGroup } from "@/components/ui/input";
import {
  ArrowUp as FaArrowUp,
  ArrowDown as FaArrowDown
} from "lucide-react";
import { CREDIT_KEYS, CHANNEL_META } from "../creditConstants";

const UsersHistoryTab = ({
  history = [],
  historyMeta = { totalRecords: 0, page: 1, limit: 25, totalPages: 1 },
  historySearch = "",
  setHistorySearch,
  creditTypeFilter = "ALL",
  setCreditTypeFilter,
  selectedUserId = "",
  onUserFilterChange,
  users = [],
  onPageChange,
}) => {
  return (
    <>
      <Row className="grid-space-2 tw:mb-4! tw:items-center!">
        <Col xs={12} sm={6} lg={4}>
          <InputGroup size="sm">
            <Input
              placeholder="Search payment reference or remarks…"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
            />
            {historySearch && (
              <Button color="light" className="border" onClick={() => setHistorySearch("")}>
                <XGlyph size="1em" aria-label="Clear" role="img" />
              </Button>
            )}
          </InputGroup>
        </Col>
        <Col xs={12} sm={6} lg={2}>
          <Input
            type="select"
            size="sm"
            value={creditTypeFilter}
            onChange={(e) => setCreditTypeFilter(e.target.value)}
          >
            <option value="ALL">All Types</option>
            <option value="topup">Topups Only</option>
            <option value="deduct">Deductions Only</option>
            <option value="refund">Refunds Only</option>
            <option value="usage">Usages Only</option>
            <option value="adjustment">Adjustments</option>
          </Input>
        </Col>
        <Col xs={12} sm={6} lg={3}>
          <Input
            type="select"
            size="sm"
            value={selectedUserId}
            onChange={(e) => onUserFilterChange(e.target.value)}
          >
            <option value="">All Accounts (Resellers &amp; Clients)</option>
            {users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name || "Unnamed"} — {u.email} ({u.role})
              </option>
            ))}
          </Input>
        </Col>
        <Col xs={12} sm={6} lg={3} className="tw:flex! tw:items-center! tw:min-[576px]:justify-end! tw:gap-2! tw:flex-wrap!">
          <Button
            color="light"
            size="sm"
            className="border"
            onClick={() => onPageChange(historyMeta.page - 1)}
            disabled={historyMeta.page <= 1}
          >
            Prev
          </Button>
          <span className="small text-muted tw:whitespace-nowrap!">
            Page {historyMeta.page} / {historyMeta.totalPages || 1} ({historyMeta.totalRecords})
          </span>
          <Button
            color="light"
            size="sm"
            className="border"
            onClick={() => onPageChange(historyMeta.page + 1)}
            disabled={historyMeta.page >= historyMeta.totalPages}
          >
            Next
          </Button>
        </Col>
      </Row>

      <div className="table-responsive">
        <Table hover bordered size="sm" className="tw:align-middle! small">
          <thead className="table-light tw:whitespace-nowrap!">
            <tr>
              <th>Date &amp; Time</th>
              <th>Account</th>
              <th>Type</th>
              <th>Credits Delta</th>
              <th className="tw:text-end!">Units</th>
              <th className="tw:text-end!">Amount (₹)</th>
              <th>Payment Mode</th>
              <th>Reference / Remarks</th>
              <th>Executed By</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 ? (
              <tr>
                <td colSpan={9} className="tw:text-center! text-muted tw:py-6!">
                  No transactions or deductions found matching this filter.
                </td>
              </tr>
            ) : (
              history.map((row) => {
                const isPlus = ["topup", "refund", "bonus"].includes(row.creditType);
                return (
                  <tr key={row._id}>
                    <td className="tw:whitespace-nowrap!">
                      {row.createdAt ? new Date(row.createdAt).toLocaleString() : "—"}
                    </td>
                    <td>
                      <div className="tw:font-semibold! text-dark">{row.user?.name || "User"}</div>
                      <div className="text-muted small">
                        {row.user?.email} {row.user?.role ? `[${row.user.role}]` : ""}
                      </div>
                    </td>
                    <td>
                      {row.creditType === "topup" && (
                        <Badge color="success" pill>
                          <FaArrowUp className="tw:me-1!" /> Topup
                        </Badge>
                      )}
                      {row.creditType === "deduct" && (
                        <Badge color="danger" pill>
                          <FaArrowDown className="tw:me-1!" /> Deduct
                        </Badge>
                      )}
                      {row.creditType === "refund" && (
                        <Badge color="info" pill>Refund</Badge>
                      )}
                      {row.creditType === "usage" && (
                        <Badge color="warning" className="text-dark" pill>Usage</Badge>
                      )}
                      {!["topup", "deduct", "refund", "usage"].includes(row.creditType) && (
                        <Badge color="secondary" pill>{row.creditType}</Badge>
                      )}
                    </td>
                    <td>
                      <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                        {CREDIT_KEYS.map((k) => {
                          const val = row[k] || row.creditsDelta?.[k];
                          if (!val) return null;
                          return (
                            <Badge
                              key={k}
                              color="light"
                              className="border text-dark"
                              style={{ fontSize: "11px" }}
                            >
                              {CHANNEL_META[k]?.label || k}: {isPlus ? "+" : "-"}{Math.abs(val).toLocaleString()}
                            </Badge>
                          );
                        })}
                      </div>
                    </td>
                    <td className="tw:text-end! tw:font-bold!">
                      <span className={isPlus ? "text-success" : "text-danger"}>
                        {isPlus ? "+" : "-"}{(row.units || 0).toLocaleString()}
                      </span>
                    </td>
                    <td className="tw:text-end! tw:font-semibold!">
                      {row.amount ? `₹${Number(row.amount).toLocaleString()}` : "—"}
                    </td>
                    <td className="tw:uppercase!">{row.paymentMode || "—"}</td>
                    <td>
                      <div
                        className="tw:truncate!"
                        style={{ maxWidth: 220 }}
                        title={row.description || row.remarks || row.paymentReference}
                      >
                        {row.paymentReference && (
                          <span className="tw:font-semibold! tw:me-1!">[{row.paymentReference}]</span>
                        )}
                        {row.remarks || row.description || "—"}
                      </div>
                    </td>
                    <td className="text-muted">
                      {row.actor?.name || row.admin?.name || row.actor?.email || "System"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </Table>
      </div>
    </>
  );
};

export default UsersHistoryTab;
