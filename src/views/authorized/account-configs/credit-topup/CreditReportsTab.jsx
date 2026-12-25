import React, { useMemo } from "react";
import { Table } from "@/components/ui/table";
import { Row, Col } from "@/components/ui/grid";
import { Badge } from "@/components/ui/badge";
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
    <Row className="grid-space-4">
      <Col xs={12} lg={7}>
        <div className="border tw:rounded-lg! tw:overflow-hidden! tw:h-full! bg-white tw:shadow-sm!">
          <div className="tw:px-4! tw:py-2.5! bg-light border-bottom tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!">
            <div>
              <div className="tw:font-bold! text-dark" style={{ fontSize: "0.95rem" }}>
                System-Wide Outstanding Credits
              </div>
              <small className="text-muted">
                Grouped across {channelList.length} channels · {CREDIT_KEYS.length} routes
              </small>
            </div>
            <Badge color="dark" pill className="tw:px-4! tw:py-1.5!">
              Grand Total: {grandTotal.toLocaleString()} units
            </Badge>
          </div>
          <div className="table-responsive">
            <Table hover size="sm" className="tw:align-middle! tw:mb-0!">
              <thead className="table-light small">
                <tr>
                  <th>Channel / Route</th>
                  <th>Description</th>
                  <th className="tw:text-end!">Outstanding Units</th>
                </tr>
              </thead>
              <tbody>
                {channelList.map((ch) => {
                  const keys = CHANNEL_CATEGORIES_BY_CHANNEL[ch.id] || [];
                  const chTotal = keys.reduce((s, k) => s + getWalletCredit(totals, k), 0);
                  return (
                    <React.Fragment key={ch.id}>
                      <tr style={{ background: `${ch.color}12` }}>
                        <td colSpan={2} className="tw:font-bold! tw:py-1.5!">
                          <span style={{ color: ch.color }} className="tw:me-1.5!">
                            {ch.icon}
                          </span>
                          <span className="text-dark">{ch.name || ch.label}</span>
                          <Badge color="light" className="border text-secondary tw:ms-2!" style={{ fontSize: "10px" }}>
                            {keys.length} {keys.length === 1 ? "route" : "routes"}
                          </Badge>
                        </td>
                        <td className="tw:text-end! tw:font-bold! tw:py-1.5!" style={{ color: ch.color }}>
                          {chTotal.toLocaleString()}
                        </td>
                      </tr>
                      {keys.map((key) => {
                        const meta = CHANNEL_META[key] || { label: key, desc: "Route", color: ch.color, icon: "•" };
                        const val = getWalletCredit(totals, key);
                        return (
                          <tr key={key}>
                            <td className="tw:ps-6!">
                              <span className="tw:me-1.5!" style={{ color: meta.color }}>
                                {meta.icon}
                              </span>
                              <span className="tw:font-semibold! text-dark">{meta.label}</span>
                            </td>
                            <td className="small text-muted">{meta.desc || "Route"}</td>
                            <td className={`tw:text-end! tw:font-bold! ${val > 0 ? "text-dark" : "text-muted tw:opacity-75!"}`}>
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
                <tr className="table-light tw:font-bold!">
                  <td colSpan={2} className="tw:uppercase! small">
                    Grand Total ({CREDIT_KEYS.length} routes)
                  </td>
                  <td className="tw:text-end! fs-6 text-dark">
                    {grandTotal.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </Table>
          </div>
        </div>
      </Col>

      <Col xs={12} lg={5}>
        <div className="border tw:rounded-lg! tw:p-4! tw:h-full! bg-white tw:shadow-sm! tw:flex! tw:flex-col! tw:justify-between!">
          <div>
            <div className="tw:font-bold! fs-6 tw:mb-4! text-dark">Platform Inflow &amp; Deductions Summary</div>
            <div className="tw:flex! tw:justify-between! tw:items-center! border-bottom tw:py-2.5!">
              <span className="text-muted">Total Topup Inflows</span>
              <strong className="text-success">
                {summary?.totals?.topup?.amount ? `₹${summary.totals.topup.amount.toLocaleString()}` : "₹0"}
                <span className="text-muted small tw:ms-1!">
                  ({summary?.totals?.topup?.count || 0} times)
                </span>
              </strong>
            </div>
            <div className="tw:flex! tw:justify-between! tw:items-center! border-bottom tw:py-2.5!">
              <span className="text-muted">Total Deductions</span>
              <strong className="text-danger">
                {summary?.totals?.deduct?.amount ? `₹${summary.totals.deduct.amount.toLocaleString()}` : "₹0"}
                <span className="text-muted small tw:ms-1!">
                  ({summary?.totals?.deduct?.count || 0} times)
                </span>
              </strong>
            </div>
            <div className="tw:flex! tw:justify-between! tw:items-center! border-bottom tw:py-2.5!">
              <span className="text-muted">Total Campaign Dispatches Usage</span>
              <strong className="text-warning">
                {summary?.totals?.usage?.amount ? `₹${summary.totals.usage.amount.toLocaleString()}` : "₹0"}
                <span className="text-muted small tw:ms-1!">
                  ({summary?.totals?.usage?.count || 0} times)
                </span>
              </strong>
            </div>
          </div>

          <div className="alert alert-info small tw:mt-4! tw:mb-0!">
            <strong>Admin Notice:</strong> Credit changes are atomic and fully logged with before/after balances.
          </div>
        </div>
      </Col>
    </Row>
  );
};

export default CreditReportsTab;
