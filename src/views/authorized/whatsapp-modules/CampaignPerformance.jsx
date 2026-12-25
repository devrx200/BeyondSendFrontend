import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardBody } from "@/components/ui/card";

const palette = { Read: "#7457c8", Delivered: "#149c79", Sent: "#3283c6", Failed: "#dc535d", Queued: "#dfa332" };
const tooltipStyle = { background: "var(--bs-surface,white)", color: "var(--desk-ink)", border: "1px solid var(--desk-line)", borderRadius: 10 };

export default function CampaignPerformance({ summary }) {
  if (!summary) return null;
  const { sent, delivered, read, failed, queued, totalRecipients, clicked, daily = [] } = summary;
  const groups = [
    ["Read", read], ["Delivered", delivered - read], ["Sent", sent - delivered],
    ["Failed", failed], ["Queued", queued],
  ].filter(([,count])=>count>0).map(([name,value])=>({name,value}));
  const metrics = [["Recipients",totalRecipients],["Sent",sent],["Delivered",delivered],["Read",read],["Failed",failed],["Queued",queued]];
  if (clicked != null) metrics.push(["Link clicks",clicked]);
  return <section className="tw:mb-4 tw:grid tw:grid-cols-1 tw:gap-3" aria-label="Campaign performance">
    <div className="tw:grid tw:grid-cols-1 tw:gap-3 tw:lg:grid-cols-5">
      <Card className="tw:min-w-0 tw:lg:col-span-2"><CardBody>
        <h3 className="tw:text-sm! tw:font-semibold!">Recipient status</h3>
        {groups.length ? <ResponsiveContainer width="100%" height={220}>
          <PieChart><Pie data={groups} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={1} isAnimationActive={false}>
            {groups.map(g=><Cell key={g.name} fill={palette[g.name]}/>)}
          </Pie><Tooltip contentStyle={tooltipStyle}/><Legend iconType="circle" iconSize={8}/></PieChart>
        </ResponsiveContainer> : <p className="tw:py-8 text-muted">No recipient statuses yet.</p>}
        <small className="text-muted">Each recipient log appears once, under its latest status.</small>
      </CardBody></Card>
      <Card className="tw:min-w-0 tw:lg:col-span-3"><CardBody>
        <h3 className="tw:text-sm! tw:font-semibold!">Delivery by dispatch date</h3>
        {daily.length ? <ResponsiveContainer width="100%" height={220}>
          <BarChart data={daily} margin={{left:-20,right:10,top:12}} maxBarSize={38}>
            <CartesianGrid vertical={false} stroke="var(--desk-line)"/><XAxis dataKey="date" tickFormatter={v=>v.slice(5).replace("-","/")} fontSize={11}/><YAxis allowDecimals={false} fontSize={11}/>
            <Tooltip contentStyle={tooltipStyle}/><Legend iconType="circle" iconSize={8}/>
            {["Sent","Delivered","Read","Failed"].map(label=><Bar key={label} name={label} dataKey={label.toLowerCase()} fill={palette[label]} radius={[4,4,0,0]} isAnimationActive={false}/>)}
          </BarChart>
        </ResponsiveContainer> : <p className="tw:py-8 text-muted">No dated recipient logs available.</p>}
        <small className="text-muted">Delivered includes read messages. Dates are in IST.</small>
      </CardBody></Card>
    </div>
    <div className="tw:grid tw:grid-cols-[repeat(auto-fit,minmax(112px,1fr))] tw:gap-2">
      {metrics.map(([label,value])=><Card key={label}><CardBody className="tw:text-center! tw:p-3!">
        <div className="tw:text-xs text-muted">{label}</div>
        <strong className="tw:text-xl tw:tabular-nums" style={{color:palette[label]}}>{Number(value || 0).toLocaleString("en-IN")}</strong>
      </CardBody></Card>)}
    </div>
  </section>;
}
