import { useEffect, useRef, useState } from "react";
import { Alert, Spinner } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import {
  Camera as FaCamera,
  RefreshCw as FaSyncAlt
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import apiClient from "@apiService";

const errorMessage = err => err?.response?.data?.message || err?.message || "Request failed. Please try again.";
const defaults = { date_interval:"L7D", targeting_spec:'{"geo_locations":{"countries":["IN"]}}', limit:25 };
const labels = { msisdn:"Recipient (with + country code)", components:"Template components (JSON)", targeting_spec:"Audience (JSON)", file_url:"File URL", extra:"Reference" };
const fieldName = key => labels[key] || key.replaceAll("_"," ").replace(/\bid\b/g,"ID").replace(/^./, c => c.toUpperCase());

function PhotoEditor({file,canvasRef,onReady}) {
  const [image,setImage] = useState(null);
  const [failed,setFailed] = useState(false);
  const [zoom,setZoom] = useState(1);
  const [rotation,setRotation] = useState(0);
  const [offset,setOffset] = useState({x:0,y:0});
  const drag = useRef(null);
  const size = 640;
  useEffect(() => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    onReady(false);
    image.onload = () => {
      if (image.naturalWidth * image.naturalHeight > 40000000) { setFailed(true); return; }
      setImage(image);
    };
    image.onerror = () => setFailed(true);
    image.src = url;
    return () => { image.onload = image.onerror = null; URL.revokeObjectURL(url); };
  },[file,onReady]);

  const width = image?.naturalWidth || 1;
  const height = image?.naturalHeight || 1;
  const scale = size * zoom / Math.min(width,height);
  const maxX = ((rotation % 180 ? height : width) * scale - size) / 2;
  const maxY = ((rotation % 180 ? width : height) * scale - size) / 2;
  const clamp = (value,bound) => Math.max(-bound,Math.min(bound,value));
  const x = clamp(offset.x,maxX);
  const y = clamp(offset.y,maxY);
  useEffect(() => {
    if (!image || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,0,size,size);
    ctx.save();
    ctx.translate(size/2 + x,size/2 + y);
    ctx.rotate(rotation * Math.PI / 180);
    ctx.scale(scale,scale);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image,-width/2,-height/2);
    ctx.restore();
    onReady(true);
  },[canvasRef,image,rotation,scale,x,y,width,height,onReady]);

  function move(dx,dy) {
    setOffset({x:clamp(x+dx,maxX),y:clamp(y+dy,maxY)});
  }
  const center = () => setOffset({x:0,y:0});
  if (failed) return <p className="text-danger small tw:mb-0!">Choose a readable JPEG or PNG under 40 megapixels.</p>;
  return <div className="wa-image-editor">
    <canvas ref={canvasRef} width={size} height={size} tabIndex={0} role="img" aria-label="Selected photo preview"
      onPointerDown={e=>{ e.currentTarget.setPointerCapture(e.pointerId); drag.current={x:e.clientX,y:e.clientY}; }}
      onPointerMove={e=>{
        if (!drag.current) return;
        const ratio = size / e.currentTarget.getBoundingClientRect().width;
        move((e.clientX-drag.current.x)*ratio,(e.clientY-drag.current.y)*ratio);
        drag.current={x:e.clientX,y:e.clientY};
      }}
      onLostPointerCapture={()=>{drag.current=null;}}
      onKeyDown={e=>{
        const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
        if (delta) {e.preventDefault();move(...delta);}
      }}/>
    <div className="wa-crop-controls">
      <label>Zoom <span>{Math.round(zoom*100)}%</span>
        <input type="range" min="1" max="4" step="0.05" value={zoom}
          onChange={e=>setZoom(Number(e.target.value))}/>
      </label>
      <div className="wa-account-actions">
        <Button type="button" color="light" className="border" onClick={()=>{center();setRotation((rotation+90)%360);}}>Rotate 90°</Button>
        <Button type="button" color="light" onClick={()=>{center();setZoom(1);setRotation(0);}}>Reset</Button>
      </div>
      <small>Drag the photo or use arrow keys to position it.</small>
    </div>
  </div>;
}

export function WhatsappProfileActions({ account, userId, readOnly, onRefresh, busy, setBusy }) {
  const [file,setFile] = useState(null);
  const [ready,setReady] = useState(false);
  const [lastUpload,setLastUpload] = useState("");
  const [notice,setNotice] = useState(null);
  const [failedPhoto,setFailedPhoto] = useState("");
  const picker = useRef();
  const canvasRef = useRef();
  const profile = account.profile || {};
  const photo = lastUpload || profile.photoUrl;
  const name = account.verifiedName || account.accountLabel || account.userId || "WhatsApp Business";
  const canEdit = !readOnly && account.supportsProfilePhoto && account.canReconnect;

  function selectFile(event) {
    const image = event.target.files?.[0];
    event.target.value = "";
    if (!image) return;
    setNotice(null);
    setReady(false);
    if (!["image/jpeg","image/png"].includes(image.type) || !image.size || image.size > 16*1024*1024) {
      setFile(null);
      setNotice(["danger","Choose a JPEG or PNG up to 16 MB."]);
      return;
    }
    setFile(image);
  }

  async function sync(upload) {
    if (busy || (upload && (!file || !ready || !canEdit))) return;
    const configId = account.configId;
    setBusy(upload ? "upload" : "refresh");
    setNotice(null);
    try {
      if (upload) {
        const canvas = canvasRef.current;
        const blob = await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.93));
        if (!blob) throw new Error("Could not prepare the photo. Try another image.");
        const data = new FormData();
        data.append("file",blob,"profile.jpg");
        if (userId) data.append("userId",userId);
        const response = await apiClient.post("/whatsapp/accounts/" + encodeURIComponent(configId) + "/profile-photo",data);
        setNotice([response.data?.syncPending ? "warning" : "success",response.message]);
        setLastUpload(canvas.toDataURL("image/jpeg",0.9));
        setFile(null);
      } else {
        const response = await apiClient.get("/user-config/whatsapp/sync-health",{params:{configId,...(userId ? {userId} : {})}});
        if (response.data?.profile?.photoUrl) setLastUpload("");
        setNotice(["success","Account details refreshed."]);
      }
      setFailedPhoto("");
      await onRefresh();
    } catch (err) {
      setNotice(["danger",errorMessage(err)]);
    } finally { setBusy(""); }
  }

  return <section className="wa-field-group">
    <div className="wa-profile-preview">
      <div className="wa-profile-summary">
        {photo && failedPhoto !== photo ?
          <img className="wa-profile-image" src={photo} alt="WhatsApp business profile" referrerPolicy="no-referrer" onError={()=>setFailedPhoto(photo)}/> :
          <span className="wa-profile-image"><FaWhatsapp size={32}/></span>}
        <div className="tw:min-w-0!">
          <small>{lastUpload ? "Uploaded photo" : "Business profile"}</small>
          <strong>{name}</strong>
          <div>{account.senderNumber && "+" + account.senderNumber}</div>
          {profile.about && <p className="tw:mb-0! tw:mt-1!">{profile.about}</p>}
        </div>
      </div>
      {!readOnly && account.canReconnect && <div className="wa-account-actions">
        {canEdit && <>
          <input hidden ref={picker} type="file" accept="image/png,image/jpeg" onChange={selectFile} aria-label="Choose business profile photo"/>
          <Button size="sm" type="button" color="success" disabled={!!busy} onClick={() => picker.current.click()}>
            <FaCamera/> {file ? "Choose another" : "Edit photo"}
          </Button>
        </>}
        <Button size="sm" type="button" color="light" className="border" disabled={!!busy} onClick={()=>sync(false)}>
          {busy === "refresh" ? <Spinner size="sm"/> : <FaSyncAlt/>} Refresh details
        </Button>
      </div>}
    </div>
    {file && canEdit && <div className="wa-edit-panel">
      <PhotoEditor key={file.name+file.size+file.lastModified} file={file} canvasRef={canvasRef} onReady={setReady}/>
      <p className="tw:my-2! small">This will change the public photo for <strong>{name}</strong> in every workspace using this WhatsApp account.</p>
      <div className="wa-account-actions">
        <Button type="button" color="success" disabled={!!busy || !ready} onClick={()=>sync(true)}>
          {busy === "upload" && <Spinner size="sm"/>} Upload photo
        </Button>
        <Button type="button" color="light" disabled={!!busy} onClick={()=>setFile(null)}>Cancel</Button>
      </div>
    </div>}
    {notice && <Alert fade={false} color={notice[0]} className="tw:mt-2! tw:py-2! small tw:mb-0!">{notice[1]}</Alert>}
  </section>;
}

function Result({value}) {
  if (value == null) return null;
  const url = value?.report_url || value?.url || value?.data?.report_url;
  function download() {
    const href = URL.createObjectURL(new Blob([value],{type:"text/csv"}));
    const link = document.createElement("a");
    link.href = href;
    link.download = "whatsapp-export.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(href),1000);
  }
  return <div className="tw:mt-2!">
    {typeof url === "string" && /^https:\/\//i.test(url) && <a href={url} target="_blank" rel="noreferrer">Download report</a>}
    {typeof value === "string" && value.includes("\n") && <Button type="button" color="link" size="sm" onClick={download}>Download CSV</Button>}
    <pre className="bg-light tw:rounded-md! tw:p-2! tw:mb-0! small" style={{maxHeight:240,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{typeof value === "string" ? value : JSON.stringify(value,null,2)}</pre>
  </div>;
}

export default function WhatsappProviderTools({account,userId,busy,setBusy}) {
  const [catalog,setCatalog] = useState(null);
  const [operation,setOperation] = useState("");
  const [error,setError] = useState("");
  const [result,setResult] = useState(null);
  const selected = catalog?.tools.find(t => t.operation === operation);
  async function load(event) {
    if (!event.currentTarget.open || catalog) return;
    setError("");
    try { setCatalog((await apiClient.get("/whatsapp/provider-tools")).data); }
    catch (err) { setError(errorMessage(err)); }
  }
  async function run(event) {
    event.preventDefault();
    if (busy || !selected) return;
    if (selected.changes && !window.confirm(selected.name + " for " + (account.verifiedName || account.userId) + "?")) return;
    const input = new FormData(event.currentTarget);
    input.set("configId",account.configId);
    if (userId) input.set("userId",userId);
    setBusy("tool");
    setError("");
    setResult(null);
    try {
      const response = await apiClient.post("/whatsapp/provider-tools/" + operation,input);
      setResult(response.data ?? "Request completed.");
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(""); }
  }
  return <details className="border-top tw:mt-4! tw:pt-4!" onToggle={load}>
    <summary className="tw:font-semibold!">Provider tools</summary>
    {catalog && <select aria-label="Provider operation" className="form-select tw:my-2!" disabled={!!busy} value={operation}
      onChange={e => { setOperation(e.target.value); setError(""); setResult(null); }}>
      <option value="">Select an operation</option>
      {[...new Set(catalog.tools.map(t => t.group))].map(group => <optgroup key={group} label={group}>
        {catalog.tools.filter(t => t.group === group).map(t => <option key={t.operation} value={t.operation}>{t.name}</option>)}
      </optgroup>)}
    </select>}
    {selected && <form key={operation} onSubmit={run}>
      <div className="layout-grid tw:flex tw:flex-wrap grid-space-2">
        {selected.fields.map(field => {
          const key = field.replace(/\?$/,"");
          const props = {name:key,required:key===field,disabled:!!busy,defaultValue:defaults[key],className:"form-control form-control-sm"};
          const json = ["components","targeting_spec"].includes(key);
          return <label key={field} className={json ? "tw:w-12/12! small" : "tw:panel-sm:w-6/12! small"}>
            {fieldName(key)}{props.required ? " *" : ""}
            {key === "optin_channel" ? <select {...props} className="form-select form-select-sm">
              <option value="">Select channel</option>{catalog.channels.map(c => <option key={c}>{c}</option>)}</select>
            : json ? <textarea {...props} rows={3}/>
            : <input {...props} type={key === "file" ? "file" : key.endsWith("_date") ? "date" : key === "file_url" ? "url" : "text"}
              accept={["UPLOAD_FILE","BULK_TEMPLATE_UPLOAD"].includes(operation) ? ".csv" : undefined}/>}
          </label>;
        })}
      </div>
      <Button className="tw:mt-2!" size="sm" color="primary" type="submit" disabled={!!busy}>
        {busy === "tool" && <Spinner size="sm"/>} {selected.name}
      </Button>
    </form>}
    {error && <Alert fade={false} className="tw:my-2! small" color="danger">{error}</Alert>}
    <Result value={result}/>
  </details>;
}
