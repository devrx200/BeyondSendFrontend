import { createElement, useCallback, useEffect, useState } from "react";
import { Alert, Spinner } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Col, Row } from "@/components/ui/grid";
import { Table } from "@/components/ui/table";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import {
  Megaphone,
  ChartLine,
  ArrowRight,
  Clock,
  MessagesSquare,
  FileText,
  Inbox,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getCoreRowModel,
  useReactTable,
  flexRender,
} from "@tanstack/react-table";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import apiClient, { BASE_HOST, getApiResponseData } from "@apiService";
import ChannelAccountsSwitcher from "../../../components/common/ChannelAccountsSwitcher";

const numberFormatter = new Intl.NumberFormat("en-IN");

const format = (n) => numberFormatter.format(n || 0);
const emptyCampaigns = [];
const campaignColumns = [
  {
    accessorKey: "name",
    header: "Campaign",
    cell: ({ row }) => (
      <>
        <strong>{row.original.name}</strong>
        <br />
        <small>
          {row.original.createdAt &&
            new Date(row.original.createdAt).toLocaleDateString("en-IN")}
        </small>
      </>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ getValue }) => (
      <Badge
        pill
        color={
          {
            COMPLETED: "success",
            FAILED: "danger",
            PROCESSING: "info",
            QUEUED: "info",
          }[getValue()] || "secondary"
        }
      >
        {getValue()}
      </Badge>
    ),
  },
  ...Object.entries({
    totalSent: "Sent",
    delivered: "Delivered",
    read: "Read",
    failed: "Failed",
  }).map(([accessorKey, header]) => ({
    accessorKey,
    header,
    meta: { align: "tw:text-end! bs-tabular" },
    cell: ({ getValue }) => format(getValue()),
  })),
];
const MetricCard = ({ title, value, detail, icon, color = "primary" }) => (
  <article className="wa-metric">
    <div className="tw:flex! tw:items-center! tw:justify-between! tw:gap-2!">
      <span>{title}</span>
      <span className={"wa-metric-icon text-" + color}>
        {createElement(icon, { size: 15 })}
      </span>
    </div>
    <strong>{format(value)}</strong>
    <small>{detail}</small>
  </article>
);

const WhatsappDashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [profileRevision, setProfileRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const requestDashboard = useCallback(async (syncProfile = false) => {
    const response = await apiClient.get("/whatsapp/analytics/dashboard", {
      params: syncProfile ? { sync: "1" } : undefined,
    });
    return getApiResponseData(response) || null;
  }, []);

  const fetchDashboard = useCallback(
    async (syncProfile = false) => {
      setLoading(true);
      setError("");
      try {
        setDashboard(await requestDashboard(syncProfile));
        if (syncProfile) setProfileRevision((n) => n + 1);
      } catch (requestError) {
        setError(
          requestError?.response?.data?.message ||
            requestError?.message ||
            "Unable to load WhatsApp performance.",
        );
      } finally {
        setLoading(false);
      }
    },
    [requestDashboard],
  );

  useEffect(() => {
    let active = true;
    requestDashboard()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError?.response?.data?.message ||
              requestError?.message ||
              "Unable to load WhatsApp performance.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestDashboard]);

  useEffect(() => {
    const token =
      sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
    if (!token) return undefined;
    const socket = io(BASE_HOST, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    let refreshTimer = null;
    const scheduleRefresh = () => {
      if (refreshTimer) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        requestDashboard(false)
          .then((data) => {
            if (data) setDashboard(data);
          })
          .catch(() => {});
      }, 1500);
    };
    socket.on("whatsapp:campaign", scheduleRefresh);
    socket.on("whatsapp:conversation", scheduleRefresh);
    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      socket.disconnect();
    };
  }, [requestDashboard]);

  const growth = dashboard?.contacts?.growth || [];

  const messages = dashboard?.messages || {};
  const campaigns = dashboard?.campaigns?.recent || emptyCampaigns;
  const campaignTable = useReactTable({
    data: campaigns,
    columns: campaignColumns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row._id,
  });
  const health = dashboard?.channelHealth;

  const total = messages.total ?? messages.sent;
  const delivery = total
    ? Math.min(100, (messages.delivered * 100) / total)
    : null;
  const read = messages.delivered
    ? Math.min(100, (messages.read * 100) / messages.delivered)
    : null;
  return (
    <div className="telecom-module-wrapper wa-dashboard">
      <header className="wa-dash-header">
        <div className="tw:flex! tw:items-center! tw:gap-4! tw:min-w-0!">
          <span className="wa-dash-icon" aria-hidden="true">
            <FaWhatsapp size={20} />
          </span>
          <div className="tw:min-w-0!">
            <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
              <h1>WhatsApp Business</h1>
              {health?.status === "CONNECTED" && (
                <span className="wa-live-pill" aria-label="Account connected">
                  <span aria-hidden="true" /> Live
                </span>
              )}
              {health?.status === "RESTRICTED" && (
                <Badge color="danger" pill>
                  Restricted
                </Badge>
              )}
            </div>
            <p className="wa-dash-subtitle">
              {health?.verifiedName ||
                health?.accountName ||
                "Manage primary account, templates, campaigns, and real-time performance"}
            </p>
          </div>
        </div>
        <div className="wa-shortcuts">
          <Button
            color="light"
            size="sm"
            title="Refresh primary account and performance"
            aria-label="Refresh dashboard"
            onClick={() => fetchDashboard(true)}
            disabled={loading}
          >
            {loading ? <Spinner size="sm" /> : <RefreshCw />} Refresh
          </Button>
          <Button
            tag={Link}
            to="/authorized/whatsapp/templates"
            color="light"
            size="sm"
          >
            <FileText /> Templates
          </Button>
          <Button
            tag={Link}
            to="/authorized/whatsapp/reports"
            color="light"
            size="sm"
          >
            <ChartLine /> Reports
          </Button>
          <Button
            tag={Link}
            to="/authorized/responses/whatsapp"
            color="light"
            size="sm"
          >
            <Inbox /> Inbox
          </Button>
          <Button
            tag={Link}
            to="/authorized/whatsapp/campaigns"
            color="success"
            size="sm"
          >
            <Megaphone /> Campaigns <ArrowRight size={10} />
          </Button>
        </div>
      </header>
      <ChannelAccountsSwitcher
        channel="whatsapp"
        title="Business accounts"
        revision={profileRevision}
        onPrimaryChanged={() => fetchDashboard(false)}
      />
      {error && (
        <Alert fade={false} color="danger">
          {error}
        </Alert>
      )}
      {health?.syncWarning && (
        <Alert fade={false} color="warning">
          {health.syncWarning}
        </Alert>
      )}
      <div className="wa-stats-heading">
        <h2>Performance</h2>
        <span>
          {health?.senderNumber
            ? `+${String(health.senderNumber).replace(/^\+/, "")}`
            : health?.verifiedName || health?.accountName || ""}
        </span>
        <small>Last 30 days</small>
      </div>
      <section
        className="wa-metrics"
        aria-label="Key messaging metrics"
        aria-busy={loading}
      >
        <MetricCard
          title="Messages sent"
          value={messages.sent}
          detail={format(messages.failed) + " failed · " + format(messages.queued) + " queued"}
          icon={Megaphone}
          color="primary"
        />
        <MetricCard
          title="Delivered"
          value={messages.delivered}
          detail={
            delivery == null
              ? "No sends yet"
              : delivery.toFixed(1) + "% of total"
          }
          icon={ChartLine}
          color="success"
        />
        <MetricCard
          title="Read"
          value={messages.read}
          detail={
            read == null
              ? "No deliveries yet"
              : read.toFixed(1) + "% of delivered"
          }
          icon={MessagesSquare}
          color="info"
        />
        <MetricCard
          title="Received"
          value={messages.received}
          detail={format(messages.inboxSent) + " inbox replies · " + format(dashboard?.conversations?.active) + " open chats"}
          icon={Inbox}
          color="primary"
        />
      </section>
      <Row className="grid-space-4">
        <Col lg="7">
          <Card className="tw:h-full!">
            <CardHeader className="tw:flex! tw:items-center! tw:gap-2!">
              <Users className="text-success" aria-hidden="true" />
              <span>Contact growth</span>
              <span className="tw:ms-auto! text-muted small bs-tabular">
                {format(dashboard?.contacts?.total)} total contacts
              </span>
            </CardHeader>
            <CardBody>
              {growth.length ? (
                <div
                  style={{ height: 200 }}
                  aria-label="Daily WhatsApp contact growth over the last 30 days"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={growth}>
                      <XAxis
                        dataKey="_id"
                        tickFormatter={(value) => String(value).slice(5)}
                        fontSize={11}
                        minTickGap={22}
                      />
                      <YAxis allowDecimals={false} width={36} fontSize={11} />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name="New contacts"
                        fill="#0d9488"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="bs-empty-state">
                  No WhatsApp contacts were added in this period.
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg="5">
          <Card className="tw:h-full!">
            <CardHeader className="tw:flex! tw:items-center! tw:gap-2!">
              <Clock className="text-primary" aria-hidden="true" />
              <span>Conversation overview</span>
            </CardHeader>
            <CardBody className="tw:flex! tw:flex-col! tw:gap-2!">
              {[
                [
                  "Open conversations",
                  dashboard?.conversations?.active,
                  "success",
                ],
                ["Pending reply", dashboard?.conversations?.pending, "warning"],
                ["Resolved", dashboard?.conversations?.resolved, "secondary"],
              ].map(([label, count, color]) => (
                <div key={label} className="wa-conv-row">
                  <span>{label}</span>
                  <Badge color={color} pill className="bs-tabular">
                    {numberFormatter.format(count || 0)}
                  </Badge>
                </div>
              ))}
              <div className="tw:mt-auto! tw:pt-2! tw:flex! tw:flex-wrap! tw:gap-2!">
                <Button
                  tag={Link}
                  to="/authorized/responses/whatsapp"
                  color="light"
                  size="sm"
                  className="border"
                >
                  <Inbox className="tw:me-1!" /> Open inbox
                </Button>
                <Button
                  tag={Link}
                  to="/authorized/campaigns/lists"
                  color="light"
                  size="sm"
                  className="border"
                >
                  <Users className="tw:me-1!" /> Contacts &amp; groups
                </Button>
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xs="12">
          <Card>
            <CardHeader className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!">
              <span className="tw:flex! tw:items-center! tw:gap-2!">
                <Megaphone className="text-primary" aria-hidden="true" /> Recent
                campaign performance
              </span>
              <div className="tw:flex! tw:gap-2!">
                <Button
                  tag={Link}
                  to="/authorized/whatsapp/templates"
                  color="light"
                  size="sm"
                  className="border"
                >
                  <FileText className="tw:me-1!" /> Templates
                </Button>
                <Button
                  tag={Link}
                  to="/authorized/whatsapp/campaigns"
                  color="success"
                  size="sm"
                >
                  View all campaigns
                </Button>
              </div>
            </CardHeader>
            <CardBody className="tw:p-0!">
              <Table responsive hover className="tw:mb-0! tw:align-middle!">
                <thead>
                  {campaignTable.getHeaderGroups().map((group) => (
                    <tr key={group.id}>
                      {group.headers.map((header) => (
                        <th
                          className={header.column.columnDef.meta?.align}
                          key={header.id}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {campaigns.length ? (
                    campaignTable.getRowModel().rows.map((row) => (
                      <tr key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <td
                            key={cell.id}
                            className={cell.column.columnDef.meta?.align}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="bs-empty-state">
                        No WhatsApp campaigns in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default WhatsappDashboard;
