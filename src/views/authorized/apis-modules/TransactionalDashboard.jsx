import { useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Row, Col } from "@/components/ui/grid";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/feedback";
import {
  ArrowLeftRight as FaExchangeAlt,
  ArrowUp,
  Bolt as FaBolt,
  CircleCheck as FaCheckCircle,
  TriangleAlert as FaExclamationTriangle,
  Clock as FaClock,
  Server as FaServer,
  ShieldCheck as FaShieldAlt
} from "lucide-react";

const TransactionalDashboard = () => {
  return (
    <div className="telecom-module-wrapper">
      {/* ── HEADER ── */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! tw:mb-6!">
        <CardHeader
          className="border-0 tw:py-3.5! tw:px-6! text-white tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!"
        >
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20"
              style={{ width: "44px", height: "44px" }}
            >
              <FaExchangeAlt size={20} className="text-white" />
            </div>
            <div>
              <h5 className="tw:font-bold! tw:mb-0! text-white">Transactional API Console</h5>
              <small className="text-white-50" style={{ fontSize: "12px" }}>
                Real-time REST API latency, message throughput, status distribution, and edge gateway health
              </small>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <span className="badge bg-success bg-opacity-20 text-success border border-success border-opacity-40 tw:px-4! tw:py-1.5! tw:rounded-full! tw:font-semibold! tw:inline-flex! tw:items-center! tw:gap-1.5!">
              <span className="tw:rounded-full! bg-success" style={{ width: 6, height: 6 }} aria-hidden="true" />
              All Edge Gateways Operational
            </span>
          </div>
        </CardHeader>

        <CardBody className="tw:p-6! bg-light">
          {/* 4 PRIMARY METRIC CARDS */}
          <Row className="grid-space-4 tw:mb-6!">
            <Col xs={12} sm={6} lg={3}>
              <div className="tw:p-3.5! bg-white tw:rounded-lg! tw:shadow-xs! border tw:h-full!">
                <div className="tw:flex! tw:justify-between! tw:items-start! tw:mb-2!">
                  <span className="small text-muted tw:font-bold! tw:uppercase!">Throughput</span>
                  <div className="tw:rounded-md! tw:p-1.5! bg-primary bg-opacity-10 text-primary">
                    <FaBolt size={14} />
                  </div>
                </div>
                <h3 className="tw:font-bold! text-dark tw:mb-0!">1,480 <span className="small fs-6 tw:font-normal! text-muted">req/sec</span></h3>
                <small className="text-success tw:font-semibold! tw:inline-flex! tw:items-center! tw:gap-1!"><ArrowUp size={12} aria-hidden="true" /> 12% vs last hour</small>
              </div>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <div className="tw:p-3.5! bg-white tw:rounded-lg! tw:shadow-xs! border tw:h-full!">
                <div className="tw:flex! tw:justify-between! tw:items-start! tw:mb-2!">
                  <span className="small text-muted tw:font-bold! tw:uppercase!">Delivery Success</span>
                  <div className="tw:rounded-md! tw:p-1.5! bg-success bg-opacity-10 text-success">
                    <FaCheckCircle size={14} />
                  </div>
                </div>
                <h3 className="tw:font-bold! text-dark tw:mb-0!">99.94%</h3>
                <small className="text-muted">Target SLA: 99.9%</small>
              </div>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <div className="tw:p-3.5! bg-white tw:rounded-lg! tw:shadow-xs! border tw:h-full!">
                <div className="tw:flex! tw:justify-between! tw:items-start! tw:mb-2!">
                  <span className="small text-muted tw:font-bold! tw:uppercase!">Median Latency</span>
                  <div className="tw:rounded-md! tw:p-1.5! bg-info bg-opacity-10 text-info">
                    <FaClock size={14} />
                  </div>
                </div>
                <h3 className="tw:font-bold! text-dark tw:mb-0!">48 <span className="small fs-6 tw:font-normal! text-muted">ms</span></h3>
                <small className="text-success tw:font-semibold!">Super-fast Edge Delivery</small>
              </div>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <div className="tw:p-3.5! bg-white tw:rounded-lg! tw:shadow-xs! border tw:h-full!">
                <div className="tw:flex! tw:justify-between! tw:items-start! tw:mb-2!">
                  <span className="small text-muted tw:font-bold! tw:uppercase!">API Errors (24h)</span>
                  <div className="tw:rounded-md! tw:p-1.5! bg-danger bg-opacity-10 text-danger">
                    <FaExclamationTriangle size={14} />
                  </div>
                </div>
                <h3 className="tw:font-bold! text-dark tw:mb-0!">0.06%</h3>
                <small className="text-muted">429 Rate Limits / 400 Bad Req</small>
              </div>
            </Col>
          </Row>

          {/* CHANNEL VOLUME BREAKDOWN & HTTP STATUS CODES */}
          <Row className="grid-space-4">
            <Col xs={12} lg={7}>
              <div className="tw:p-6! bg-white tw:rounded-lg! tw:shadow-xs! border tw:h-full!">
                <h6 className="tw:font-bold! text-dark tw:mb-4!">Live Channel Volume (24 Hours)</h6>
                <div className="tw:flex! tw:flex-col! tw:gap-4!">
                  <div>
                    <div className="tw:flex! tw:justify-between! small tw:font-bold! tw:mb-1!">
                      <span>WhatsApp Business Cloud API</span>
                      <span>482,000 msgs (48%)</span>
                    </div>
                    <Progress value={48} color="success" style={{ height: "8px" }} />
                  </div>
                  <div>
                    <div className="tw:flex! tw:justify-between! small tw:font-bold! tw:mb-1!">
                      <span>SMS DLT Enterprise Gateways</span>
                      <span>320,000 msgs (32%)</span>
                    </div>
                    <Progress value={32} color="primary" style={{ height: "8px" }} />
                  </div>
                  <div>
                    <div className="tw:flex! tw:justify-between! small tw:font-bold! tw:mb-1!">
                      <span>High-Volume Transactional Email</span>
                      <span>150,000 msgs (15%)</span>
                    </div>
                    <Progress value={15} color="info" style={{ height: "8px" }} />
                  </div>
                  <div>
                    <div className="tw:flex! tw:justify-between! small tw:font-bold! tw:mb-1!">
                      <span>RCS & Voice Broadcast (OBD)</span>
                      <span>50,000 msgs (5%)</span>
                    </div>
                    <Progress value={5} color="warning" style={{ height: "8px" }} />
                  </div>
                </div>
              </div>
            </Col>

            <Col xs={12} lg={5}>
              <div className="tw:p-6! bg-white tw:rounded-lg! tw:shadow-xs! border tw:h-full!">
                <h6 className="tw:font-bold! text-dark tw:mb-4!">HTTP Response Codes Distribution</h6>
                <div className="tw:flex! tw:flex-col! tw:gap-2.5!">
                  <div className="tw:p-2.5! tw:rounded-md! bg-light tw:flex! tw:justify-between! tw:items-center!">
                    <span className="badge bg-success tw:font-mono!">200 OK / 202 ACCEPTED</span>
                    <span className="tw:font-bold! text-dark">99.85%</span>
                  </div>
                  <div className="tw:p-2.5! tw:rounded-md! bg-light tw:flex! tw:justify-between! tw:items-center!">
                    <span className="badge bg-warning tw:font-mono! text-dark">400 BAD REQUEST</span>
                    <span className="tw:font-bold! text-dark">0.08%</span>
                  </div>
                  <div className="tw:p-2.5! tw:rounded-md! bg-light tw:flex! tw:justify-between! tw:items-center!">
                    <span className="badge bg-secondary tw:font-mono!">429 RATE LIMITED</span>
                    <span className="tw:font-bold! text-dark">0.05%</span>
                  </div>
                  <div className="tw:p-2.5! tw:rounded-md! bg-light tw:flex! tw:justify-between! tw:items-center!">
                    <span className="badge bg-danger tw:font-mono!">500 UPSTREAM ERROR</span>
                    <span className="tw:font-bold! text-dark">0.02%</span>
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </CardBody>
      </Card>
    </div>
  );
};

export default TransactionalDashboard;
