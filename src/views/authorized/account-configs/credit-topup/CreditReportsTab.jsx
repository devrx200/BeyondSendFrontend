import React, { useMemo } from "react";
import { Table, Row, Col, Badge } from "reactstrap";
import {
  CREDIT_KEYS,
  CHANNELS_LIST,
  CHANNEL_META,
  CHANNEL_CATEGORIES_BY_CHANNEL,
  getWalletCredit,
} from "../creditConstants";

const CreditReportsTab = ({ totals, summary }) => {
  const channelList = useMemo(
    () => CHANNELS_LIST.filter((c) => c.id !== "ALL"),
    []
  );

  const grandTotal = useMemo(
    () => CREDIT_KEYS.reduce((sum, key) => sum + getWalletCredit(totals, key), 0),
    [totals]
  );

  return (
    <Row className="g-3">
      <Col xs={12} lg={7}>
        <div className="border rounded-3 overflow-hidden h-100 bg-white shadow-sm">
          <div className="px-3 py-2.5 bg-light border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <div className="fw-bold text-dark" style={{ fontSize: "0.95rem" }}>
                System-Wide Outstanding Credits
              </div>
              <small className="text-muted">
                Grouped across {channelList.length} channels · {CREDIT_KEYS.length} routes
              </small>
            </div>
            <Badge color="dark" pill className="px-3 py-1.5">
              Grand Total: {grandTotal.toLocaleString()} units
            </Badge>
          </div>
          <div className="table-responsive">
            <Table hover size="sm" className="align-middle mb-0">
              <thead className="table-light small">
                <tr>
                  <th>Channel / Route</th>
                  <th>Description</th>
                  <th className="text-end">Outstanding Units</th>
                </tr>
              </thead>
              <tbody>
                {channelList.map((ch) => {
                  const keys = CHANNEL_CATEGORIES_BY_CHANNEL[ch.id] || [];
                  const chTotal = keys.reduce((s, k) => s + getWalletCredit(totals, k), 0);
                  return (
                    <React.Fragment key={ch.id}>
                      <tr style={{ background: `${ch.color}12` }}>
                        <td colSpan={2} className="fw-bold py-1.5">
                          <span style={{ color: ch.color }} className="me-1.5">
                            {ch.icon}
                          </span>
                          <span className="text-dark">{ch.name || ch.label}</span>
                          <Badge color="light" className="border text-secondary ms-2" style={{ fontSize: "10px" }}>
                            {keys.length} {keys.length === 1 ? "route" : "routes"}
                          </Badge>
                        </td>
                        <td className="text-end fw-bold py-1.5" style={{ color: ch.color }}>
                          {chTotal.toLocaleString()}
                        </td>
                      </tr>
                      {keys.map((key) => {
                        const meta = CHANNEL_META[key] || { label: key, desc: "Route", color: ch.color, icon: "•" };
                        const val = getWalletCredit(totals, key);
                        return (
                          <tr key={key}>
                            <td className="ps-4">
                              <span className="me-1.5" style={{ color: meta.color }}>
                                {meta.icon}
                              </span>
                              <span className="fw-semibold text-dark">{meta.label}</span>
                            </td>
                            <td className="small text-muted">{meta.desc || "Route"}</td>
                            <td className={`text-end fw-bold ${val > 0 ? "text-dark" : "text-muted opacity-75"}`}>
                              {val.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="table-light fw-bold">
                  <td colSpan={2} className="text-uppercase small">
                    Grand Total ({CREDIT_KEYS.length} routes)
                  </td>
                  <td className="text-end fs-6 text-dark">
                    {grandTotal.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </Table>
          </div>
        </div>
      </Col>

      <Col xs={12} lg={5}>
        <div className="border rounded-3 p-3 h-100 bg-white shadow-sm d-flex flex-column justify-content-between">
          <div>
            <div className="fw-bold fs-6 mb-3 text-dark">Platform Inflow &amp; Deductions Summary</div>
            <div className="d-flex justify-content-between align-items-center border-bottom py-2.5">
              <span className="text-muted">Total Topup Inflows</span>
              <strong className="text-success">
                {summary?.totals?.topup?.amount ? `₹${summary.totals.topup.amount.toLocaleString()}` : "₹0"}
                <span className="text-muted small ms-1">
                  ({summary?.totals?.topup?.count || 0} times)
                </span>
              </strong>
            </div>
            <div className="d-flex justify-content-between align-items-center border-bottom py-2.5">
              <span className="text-muted">Total Deductions</span>
              <strong className="text-danger">
                {summary?.totals?.deduct?.amount ? `₹${summary.totals.deduct.amount.toLocaleString()}` : "₹0"}
                <span className="text-muted small ms-1">
                  ({summary?.totals?.deduct?.count || 0} times)
                </span>
              </strong>
            </div>
            <div className="d-flex justify-content-between align-items-center border-bottom py-2.5">
              <span className="text-muted">Total Campaign Dispatches Usage</span>
              <strong className="text-warning">
                {summary?.totals?.usage?.amount ? `₹${summary.totals.usage.amount.toLocaleString()}` : "₹0"}
                <span className="text-muted small ms-1">
                  ({summary?.totals?.usage?.count || 0} times)
                </span>
              </strong>
            </div>
          </div>

          <div className="alert alert-info small mt-3 mb-0">
            <strong>Admin Notice:</strong> Credit changes are atomic and fully logged with before/after balances.
          </div>
        </div>
      </Col>
    </Row>
  );
};

export default CreditReportsTab;
