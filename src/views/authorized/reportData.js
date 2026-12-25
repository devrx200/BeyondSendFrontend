// Reports from older servers contain combined chart and campaign counters.
// Preserve missing breakdowns as null rather than converting them to zero.
const nonNegative = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
};

const sum = (items, field) =>
  items.reduce((total, row) => total + nonNegative(row[field]), 0);

function measures(row = {}) {
  const sent = nonNegative(row.sent ?? row.totalSent);
  const failed = nonNegative(row.failed ?? row.totalFailed);
  const queued = nonNegative(row.queued ?? row.totalQueued);
  const read = row.read ?? row.totalRead;

  return {
    ...row,
    sent,
    failed,
    queued,
    total: nonNegative(row.total ?? sent + failed + queued),
    delivered: nonNegative(row.delivered ?? row.totalDelivered),
    read: read == null ? null : nonNegative(read),
  };
}

export function normalizeReport(input) {
  const report = input?.data?.dispatch ? input.data : input;

  if (!report || (!report.dispatch && !report.channels)) {
    throw new Error(
      report?.message || "The report response did not include any metrics.",
    );
  }

  const channels = {};
  for (const [key, value] of Object.entries(report.channels || {})) {
    if (!value) continue;

    const row = measures(value);
    if (value.bulk) row.bulk = measures(value.bulk);
    if (value.direct) row.direct = measures(value.direct);
    channels[key.toUpperCase()] = row;
  }

  const rows = Object.values(channels);
  const dispatch = report.dispatch || {};
  const combined = !Array.isArray(report.trend);
  const trend = combined
    ? Array.isArray(report.chart)
      ? report.chart
      : []
    : report.trend;
  const routes = Array.isArray(report.routes) ? report.routes : [];

  return {
    ...report,
    channels,
    combined,
    trend,
    routes,
    routeCount: report.routeCount ?? routes.length,
    users: report.users || {},
    recentCampaigns: Array.isArray(report.recentCampaigns)
      ? report.recentCampaigns
      : [],
    dispatch: {
      ...dispatch,
      total:
        dispatch.total ??
        (rows.length ? sum(rows, "total") : measures(dispatch).total),
      campaignCount: dispatch.campaignCount ?? sum(rows, "campaigns"),
      totalDelivered: dispatch.totalDelivered ?? sum(rows, "delivered"),
      totalFailed: dispatch.totalFailed ?? sum(rows, "failed"),
    },
  };
}
