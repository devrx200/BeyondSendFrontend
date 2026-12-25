import { normalizeReport } from "./reportData";
import { createElement, useEffect, useState } from "react";
import { BarChart3, Check, Eye, Mail, MessageSquare, Phone, RefreshCw, Send, Smartphone, X } from "lucide-react";
import { CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { WhatsappMark } from "@/components/common/BrandMarks";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import apiClient, { getApiResponseData } from "@apiService";
import { CHANNELS_LIST, CHANNEL_CATEGORIES_BY_CHANNEL, getWalletCredit } from "./account-configs/creditConstants";

const definitions = {
  EMAIL: ["Email", "#db4087", Mail], SMS: ["SMS", "#3979ce", Smartphone],
  WHATSAPP: ["WhatsApp", "#119966", WhatsappMark], RCS: ["RCS", "#7950b9", MessageSquare],
  VOICE: ["Voice / OBD", "#c97312", Phone], TELEGRAM: ["Telegram", "#0787aa", Send],
};
const presets = [["today","Today"],["yesterday","Yesterday"],["week","This week"],["month","This month"],["7d","Last 7 days"],["30d","Last 30 days"],["quarter","Last 90 days"]];
const number = value => value == null ? "—" : Number(value).toLocaleString("en-IN");
const rate = (n, total) => total ? (n * 100 / total).toFixed(1) + "%" : "—";
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const tip = { backgroundColor: "var(--bs-surface, #fff)", color: "var(--desk-ink)", border: "1px solid var(--desk-line)", borderRadius: 10 };
const panelTitle = "tw:mb-3! tw:text-sm! tw:font-semibold!";

function Outcomes({ stats }) {
  return <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-xs tw:tabular-nums">
    {[[Check,"Delivered",stats.delivered,"text-success"],[X,"Failed",stats.failed,"text-danger"],[Eye,"Read",stats.read,"text-info"]].map(([Glyph,label,value,tone]) =>
      <span key={label} title={label} className={"tw:inline-flex tw:items-center tw:gap-1 " + tone}>
        {createElement(Glyph, { size: 13, "aria-hidden": true })}<span className="tw:sr-only">{label} </span>{number(value)}
      </span>)}
  </div>;
}

function ChannelCard({ id, stats, directOnly }) {
  const [label, color, Icon] = definitions[id];
  return <Card className="tw:h-full"><CardBody className="tw:p-4!">
    <div className="tw:flex tw:items-center tw:justify-between">
      <h3 className="tw:text-sm! tw:font-semibold! tw:m-0!">{label}</h3>
      <span className="tw:grid tw:size-9 tw:place-items-center tw:rounded-xl" style={{ color, backgroundColor: color + "19" }}><Icon size={19} /></span>
    </div>
    <div className="tw:text-2xl tw:font-bold tw:tabular-nums">{number(stats.total)}</div>
    <div className="tw:my-2.5 tw:flex tw:h-1.5 tw:overflow-hidden tw:rounded-full tw:bg-slate-100 tw:dark:bg-slate-700">
      {[[stats.delivered,"#10b981"],[stats.sent-stats.delivered,"#e5ac41"],[stats.failed,"#e45c59"]].map(([v,c]) =>
        <span key={c} style={{ width: stats.total ? (v*100/stats.total)+"%" : 0, backgroundColor: c }} />)}
    </div>
    <Outcomes stats={stats} />
    <div className="tw:mt-2 tw:flex tw:justify-between tw:text-xs text-muted">
      <span>{rate(stats.delivered,stats.total)} delivered</span><span>{number(stats.queued)} queued</span>
    </div>
    {!directOnly && stats.bulk && stats.direct && [["Bulk",stats.bulk],["API / direct",stats.direct]].map(([name,row]) =>
      <div key={name} className="tw:mt-3 tw:border-x-0 tw:border-b-0 tw:border-t tw:border-dashed tw:border-[var(--desk-line)] tw:pt-2 tw:text-xs">
        <div className="tw:mb-1 tw:flex tw:justify-between tw:font-semibold"><span>{name}</span><span>{number(row.total)}</span></div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-1"><Outcomes stats={row}/><span className="text-muted">{rate(row.delivered,row.total)}</span></div>
      </div>)}
  </CardBody></Card>;
}

function Balances({ reload }) {
  const [balances, setBalances] = useState();
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const response = getApiResponseData(await apiClient.get("/credits/summary"));
        if (alive) setBalances(response?.myWallet ?? response?.balances ?? null);
      } catch { if (alive) setBalances(null); }
    };
    load();
    window.addEventListener("wallet-updated", load);
    return () => { alive = false; window.removeEventListener("wallet-updated", load); };
  }, [reload]);
  return <Card><CardBody>
    <h2 className={panelTitle}>My credit balances</h2>
    {!balances ? <p role="status">{balances === null ? "Balances unavailable" : "Loading balances…"}</p> :
      <div className="tw:grid tw:grid-cols-2 tw:gap-2">
        {CHANNELS_LIST.filter(c => c.id !== "ALL").map(c => {
          const keys = (CHANNEL_CATEGORIES_BY_CHANNEL[c.id] || []).map(k => typeof k === "string" ? k : k.creditKey || k.key);
          const total = keys.reduce((sum,key) => sum + getWalletCredit(balances,key),0);
          return <div key={c.id} className="tw:rounded-lg tw:bg-[var(--desk-nav)] tw:p-2.5 tw:text-center">
            <strong className="tw:block tw:text-lg tw:tabular-nums">{number(total)}</strong>
            <span className="tw:inline-flex tw:items-center tw:gap-1 tw:text-xs">{c.icon}{c.name}</span>
          </div>;
        })}
      </div>}
  </CardBody></Card>;
}

function Performance({ data, directOnly, reload, accountScope, onChangeAccountScope }) {
  const [selected, setSelected] = useState("ALL");
  const entries = Object.keys(definitions).filter(id => data.channels[id]);
  const visible = entries.filter(id => data.channels[id].enabled || data.channels[id].total || data.channels[id].campaigns);
  const channels = visible.length ? visible : entries;
  const distribution = channels.filter(id => data.channels[id].total).map(id => ({
    name: definitions[id][0], value: data.channels[id].total, color: definitions[id][1],
  }));
  const trend = data.trend || data.chart;
  const stats = data.dispatch;
  const canFilter = data.canFilterPrimary ?? Boolean(data.activePrimaryAccount?.configured);
  const canViewWallet = data.canViewWallet === true;
  const primaryAccount = data.activePrimaryAccount;
  const accounts = data.users;
  const metrics = directOnly
    ? [["Direct messages",stats.total],["Delivered",stats.totalDelivered],["Failed",stats.totalFailed],["Logged credits",stats.directCredits]]
    : [["Campaigns",stats.campaignCount],["Messages",stats.total],["Delivered",stats.totalDelivered],["Failed",stats.totalFailed]];
  return <>
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:text-xs text-muted">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1">
        {data.accountScope === "primary" && primaryAccount?.configured && (
          <Badge pill color="success" className="tw:px-2!">
            {primaryAccount.label || "WhatsApp Business"}
            {primaryAccount.senderNumber ? " · +" + primaryAccount.senderNumber : ""}
          </Badge>
        )}
        {data.accountScope === "primary" && primaryAccount?.configured === false &&
          <span>No active WhatsApp sender selected.</span>}
        {data.showManagedAccounts && <span>{number(accounts.active)} active of {number(accounts.total)} managed accounts</span>}
        {data.period?.start && data.period?.end && <span>{data.period.start} – {data.period.end} IST</span>}
        {!data.accountScope && <span>Campaign totals · Sender breakdown unavailable</span>}
      </div>
      {canFilter && onChangeAccountScope && (
        <div className="tw:flex tw:items-center tw:gap-1" role="group" aria-label="Account scope">
          <button
            type="button"
            className={"pro-filter-btn " + (accountScope === "primary" ? "active" : "")}
            aria-pressed={accountScope === "primary"}
            onClick={() => onChangeAccountScope("primary")}
          >
            Primary Account
          </button>
          <button
            type="button"
            className={"pro-filter-btn " + (accountScope === "all" ? "active" : "")}
            aria-pressed={accountScope === "all"}
            onClick={() => onChangeAccountScope("all")}
          >
            All Accounts
          </button>
        </div>
      )}
    </div>
    <div className="tw:grid tw:grid-cols-2 tw:gap-3 tw:lg:grid-cols-4">
      {metrics.map(([name,value]) => <Card key={name}><CardBody className="tw:p-3.5!">
        <div className="tw:text-xs text-muted">{name}</div>
        <div className="tw:text-xl tw:font-bold tw:tabular-nums">{number(value)}</div>
      </CardBody></Card>)}
    </div>
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
      <h2 className="tw:m-0! tw:text-base! tw:font-semibold!">Channel breakdown</h2>
      <span className="tw:text-xs text-muted">Delivered includes reads · Rates use all recorded messages</span>
    </div>
    {channels.length ? <div className="tw:grid tw:gap-3 tw:grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))]">
      {channels.map(id => <ChannelCard key={id} id={id} stats={data.channels[id]} directOnly={directOnly} />)}
    </div> : <p role="status">No reporting channels are available for this account.</p>}
    <div className="tw:grid tw:gap-3 tw:lg:grid-cols-3">
      <Card className="tw:min-w-0"><CardBody>
        <h2 className={panelTitle}>Channel distribution</h2>
        {distribution.length ? <ResponsiveContainer width="100%" height={230}>
          <PieChart><Pie data={distribution} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="88%" paddingAngle={1} isAnimationActive={false}>
            {distribution.map(row => <Cell key={row.name} fill={row.color} />)}
          </Pie><Tooltip contentStyle={tip} formatter={value => number(value)} /><Legend iconType="circle" iconSize={8} formatter={(name,item) => name+" "+rate(item.payload.value,stats.total)} /></PieChart>
        </ResponsiveContainer> : <p className="tw:py-12 tw:text-center text-muted">No messages in this period.</p>}
      </CardBody></Card>
      <Card className="tw:min-w-0 tw:lg:col-span-2"><CardBody>
        <div className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
          <h2 className="tw:m-0! tw:text-sm! tw:font-semibold!">{data.combined ? "Campaign trend" : trend.length + "-day message trend"}</h2>
          {!data.combined && <select aria-label="Trend channel" className="form-select tw:w-auto! tw:text-xs!" value={selected} onChange={e=>setSelected(e.target.value)}>
            <option value="ALL">All channels</option>{channels.map(id => <option key={id} value={id}>{definitions[id][0]}</option>)}
          </select>}
        </div>
        <ResponsiveContainer width="100%" height={230}>
          <LineChart data={trend} margin={{left:-14,right:14,top:6}}>
            <CartesianGrid vertical={false} stroke="var(--desk-line)" />
            <XAxis dataKey="time" minTickGap={20} fontSize={11} tickLine={false} /><YAxis allowDecimals={false} fontSize={11} tickLine={false} />
            <Tooltip contentStyle={tip} labelFormatter={(_,rows)=>rows?.[0]?.payload?.date} /><Legend iconType="circle" iconSize={8}/>
            {data.combined ? ["sent","delivered","failed"].map((field,i)=>
              <Line key={field} name={field} dataKey={field} stroke={["#3979ce","#119966","#dc535d"][i]} strokeWidth={2} isAnimationActive={false} />) :
              channels.filter(id=>selected==="ALL" || selected===id).map(id=><Line key={id} dataKey={id} name={definitions[id][0]} stroke={definitions[id][1]} strokeWidth={2} dot={trend.length<32 ? {r:2} : false} isAnimationActive={false}/>)}
          </LineChart>
        </ResponsiveContainer>
      </CardBody></Card>
    </div>
    {!data.combined && <small className="text-muted">Bulk counts use campaign start dates and the latest recipient statuses. API / direct counts include outbound logs without a campaign. The trend shows at least 15 days ending on the selected date.</small>}
    {!directOnly && <div className="tw:grid tw:gap-3 tw:xl:grid-cols-3">
      {canViewWallet && <Balances reload={reload} />}
      <Card className={"tw:min-w-0 " + (!canViewWallet ? "tw:xl:col-span-3" : "tw:xl:col-span-2")}><CardBody>
        <h2 className={panelTitle}>Recent campaigns</h2>
        <Table responsive hover size="sm" className="tw:whitespace-nowrap">
          <thead><tr>{["Campaign","Channel","Status","Recipients","Sent","Delivered","Read","Failed"].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{data.recentCampaigns.map(c=><tr key={c.id}>
            <td><strong>{c.name}</strong><small className="tw:block text-muted">{new Date(c.activityTime).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</small></td>
            <td>{definitions[c.channel]?.[0]}</td><td><Badge color={c.status==="COMPLETED"?"success":c.status==="FAILED"?"danger":"secondary"}>{c.status}</Badge></td>
            {[c.recipients,c.sent,c.delivered,c.read,c.failed].map((v,i)=><td key={i}>{number(v)}</td>)}
          </tr>)}</tbody>
        </Table>
        {!data.recentCampaigns.length && <p className="tw:p-5 tw:text-center text-muted">No campaigns in this period.</p>}
      </CardBody></Card>
    </div>}
    {!directOnly && <details className="tw:text-sm">
      <summary className="tw:cursor-pointer">{number(data.routeCount)} active gateway configurations</summary>
      <ul className="tw:mt-2 tw:grid tw:gap-2 tw:md:grid-cols-2">{data.routes.map(r=><li key={[r.channel,r.provider || "",r.name,r.isPrimary?"1":"0"].join(":")}>{r.channel} · {r.name}{r.isPrimary ? " (Primary)" : ""} · {r.status}</li>)}</ul>
    </details>}
  </>;
}

export default function ReportingOverview({ directOnly = false }) {
  const [params,setParams] = useState({ timeframe:"today" });
  const [accountScope,setAccountScope] = useState("primary");
  const [draft,setDraft] = useState({ start_date:today(), end_date:today() });
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const refresh = () => setReload(n => n + 1);
    const onStorage = event => { if (event.key === "bs-primary-changed") refresh(); };
    window.addEventListener("bs-primary-changed", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("bs-primary-changed", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await apiClient.get("/dashboard/report", { params: { ...params, accountScope, source: directOnly ? "direct" : "all" }, signal:controller.signal });
        const data = normalizeReport(getApiResponseData(response));
        if (controller.signal.aborted) return;
        setResult({ data, params, accountScope, reload });
        if (params.timeframe !== "custom" && data.period?.start && data.period?.end) setDraft({start_date:data.period.start,end_date:data.period.end});
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({
            params,
            accountScope,
            reload,
            error:
              error?.response?.data?.message ||
              error?.message ||
              "Could not load this report. Please retry.",
          });
        }
      }
    };
    load();
    return () => controller.abort();
  }, [params, accountScope, reload, directOnly]);
  const loading = result?.params !== params || result?.accountScope !== accountScope || result?.reload !== reload;
  return <section aria-label="Reporting overview" className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-4">
    <Card><CardBody className="tw:flex! tw:flex-col! tw:gap-3! tw:p-4!">
      <div className="tw:flex! tw:items-center! tw:justify-between! tw:gap-3!">
        <h1 className="tw:m-0! tw:flex tw:items-center tw:gap-2 tw:text-lg! tw:font-bold!"><BarChart3 size={20} className="text-primary" />{directOnly ? "Transactional API" : "Overview"}</h1>
        <Button type="button" color="light" size="sm" aria-label="Refresh report" disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={15}/></Button>
      </div>
      <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2!">
        <div className="tw:flex tw:flex-wrap tw:gap-1" role="group" aria-label="Date presets">
          {presets.map(([id,label]) => <button key={id} type="button" className={"pro-filter-btn " + (params.timeframe === id ? "active":"")} aria-pressed={params.timeframe===id} onClick={()=>setParams({timeframe:id})}>{label}</button>)}
        </div>
        <form className="tw:ms-auto tw:flex tw:max-w-full tw:flex-wrap tw:items-center tw:gap-2" onSubmit={e=>{e.preventDefault();setParams({...draft,timeframe:"custom"});}}>
          {["start_date","end_date"].map((key,i)=><Input key={key} required type="date" className="tw:w-auto! tw:max-w-full tw:text-xs!" aria-label={i?"End date":"Start date"} value={draft[key]} min={i?draft.start_date:undefined} max={i?today():draft.end_date} onChange={e=>setDraft({...draft,[key]:e.target.value})} />)}
          <Button color="primary" size="sm" type="submit">Apply</Button>
        </form>
      </div>
    </CardBody></Card>
    {loading ? <p role="status" className="tw:p-8 tw:text-center">Loading report…</p> : result.error ?
      <div role="alert" className="alert alert-warning">{result.error} <Button size="sm" onClick={()=>setReload(n=>n+1)}>Retry</Button></div> :
      <Performance data={result.data} directOnly={directOnly} reload={reload} accountScope={accountScope} onChangeAccountScope={setAccountScope}/>}
  </section>;
}
