import { useState, useEffect, useCallback } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Spinner, Alert } from "@/components/ui/feedback";
import { UncontrolledDropdown, DropdownToggle, DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import {
  Megaphone as FaBullhorn,
  Plus as FaPlus,
  SquarePen as FaEdit,
  Trash as FaTrash,
  RefreshCw as FaSyncAlt,
  ToggleRight as FaToggleOn,
  ToggleLeft as FaToggleOff,
  EllipsisVertical as FaEllipsisV
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "@/utilities/WPToast";
import { PageLoader } from "@/components";
import { ICON_MAP } from "@/config/menu/authorizedMenu";

const CATEGORIES = ["MESSAGING", "TELEPHONY", "ENGAGEMENT", "CUSTOM"];
const FIELD_TYPES = ["text", "password", "number", "url", "select", "textarea", "boolean"];

const emptyChannel = () => ({
  code: "",
  name: "",
  description: "",
  icon: "FaBullhorn",
  category: "MESSAGING",
  creditKey: "",
  isCreditMetered: true,
  capabilities: "{}",
  configSchema: [],
  isActive: true,
  sortOrder: 100,
});

const FieldEditor = ({ value = [], onChange }) => {
  const update = (idx, patch) => {
    const next = value.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    onChange(next);
  };

  return (
    <div>
      {value.map((field, idx) => (
        <div key={idx} className="border tw:rounded-md! tw:p-2! tw:mb-2!">
          <Row className="grid-space-2 tw:items-end!">
            <Col md={3}>
              <Label className="small tw:mb-1!">Name</Label>
              <Input
                size="sm" value={field.name || ""}
                onChange={(e) => update(idx, { name: e.target.value })}
              />
            </Col>
            <Col md={3}>
              <Label className="small tw:mb-1!">Label</Label>
              <Input
                size="sm" value={field.label || ""}
                onChange={(e) => update(idx, { label: e.target.value })}
              />
            </Col>
            <Col md={2}>
              <Label className="small tw:mb-1!">Type</Label>
              <Input
                size="sm" type="select" value={field.type || "text"}
                onChange={(e) => update(idx, { type: e.target.value })}
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Input>
            </Col>
            <Col md={2}>
              <Label className="small tw:mb-1!">Options (comma)</Label>
              <Input
                size="sm"
                value={(field.options || []).join(",")}
                onChange={(e) =>
                  update(idx, {
                    options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                  })
                }
              />
            </Col>
            <Col md={2} className="tw:flex! tw:gap-4! tw:items-center! tw:pb-1!">
              <FormGroup check className="tw:mb-0!">
                <Input
                  type="checkbox" checked={!!field.required}
                  onChange={(e) => update(idx, { required: e.target.checked })}
                />
                <Label className="small tw:mb-0!" check>Required</Label>
              </FormGroup>
              <FormGroup check className="tw:mb-0!">
                <Input
                  type="checkbox" checked={!!field.secret}
                  onChange={(e) => update(idx, { secret: e.target.checked })}
                />
                <Label className="small tw:mb-0!" check>Secret</Label>
              </FormGroup>
              <Button color="danger" outline size="sm" onClick={() => onChange(value.filter((_, i) => i !== idx))}>
                <FaTrash />
              </Button>
            </Col>
          </Row>
        </div>
      ))}
      <Button
        color="light" size="sm"
        onClick={() => onChange([...value, { name: "", label: "", type: "text", required: false, secret: false, options: [] }])}
      >
        <FaPlus /> Add field
      </Button>
    </div>
  );
};

/** Channel registry administration — channels are data, not code. */
const ChannelRegistry = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [channels, setChannels] = useState([]);
  const [editing, setEditing] = useState(null);
  const [isNew, setIsNew] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/registry/channels/all");
      const list = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res)
        ? res
        : [];
      setChannels(list);
    } catch (err) {
      toast.error(err?.message || "Failed to load channels");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    setIsNew(true);
    setEditing(emptyChannel());
  };

  const openEdit = (channel) => {
    setIsNew(false);
    setEditing({
      ...channel,
      capabilities: JSON.stringify(channel.capabilities || {}, null, 2),
      configSchema: channel.configSchema || [],
    });
  };

  const save = async () => {
    let capabilities = {};
    if (editing.capabilities) {
      try {
        capabilities = JSON.parse(editing.capabilities);
      } catch {
        toast.error("Capabilities must be valid JSON");
        return;
      }
    }

    const payload = {
      name: editing.name,
      description: editing.description,
      icon: editing.icon,
      category: editing.category,
      creditKey: editing.creditKey,
      isCreditMetered: editing.isCreditMetered,
      capabilities,
      configSchema: editing.configSchema,
      isActive: editing.isActive,
      sortOrder: Number(editing.sortOrder) || 0,
    };

    try {
      setSaving(true);
      const res = isNew
        ? await apiClient.post("/registry/channels", { ...payload, code: editing.code })
        : await apiClient.put(`/registry/channels/${editing.code}`, payload);
      toast.success(res?.data?.message || "Channel saved");
      setEditing(null);
      await load();
    } catch (err) {
      const errors = err?.response?.data?.errors;
      toast.error(
        Array.isArray(errors) && errors.length
          ? errors.join("; ")
          : err?.message || "Failed to save channel"
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (channel) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete Channel?",
      `Delete channel <strong>${channel.code}</strong>? Users bound to it will lose the configuration.`
    );
    if (!isConfirmed) return;
    try {
      const res = await apiClient.delete(`/registry/channels/${channel.code}`);
      toast.success(res?.data?.message || "Channel deleted");
      await load();
    } catch (err) {
      toast.error(err?.message || "Failed to delete channel");
    }
  };

  const toggle = async (channel) => {
    try {
      const res = await apiClient.put(`/registry/channels/${channel.code}`, {
        ...channel,
        capabilities: channel.capabilities || {},
        isActive: !channel.isActive,
      });
      toast.success(res?.data?.message || "Channel updated");
      await load();
    } catch (err) {
      toast.error(err?.message || "Failed to update channel");
    }
  };

  const set = (key, value) => setEditing((p) => ({ ...p, [key]: value }));

  if (loading && !channels.length) return <PageLoader />;

  return (
    <div className="tw:w-full tw:mx-auto tw:px-3 tw:py-4!">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-4!">
        <div>
          <h4 className="tw:mb-1! tw:flex! tw:items-center! tw:gap-2!">
            <FaBullhorn className="text-primary" /> Channels
          </h4>
          <small className="text-muted">
            Register or retire a communication channel. {channels.length} registered.
          </small>
        </div>
        <div className="tw:flex! tw:gap-2!">
          <Button color="light" size="sm" onClick={load} disabled={loading}>
            <FaSyncAlt className={loading ? "tw:motion-safe:animate-spin" : ""} /> Refresh
          </Button>
          <Button color="primary" size="sm" onClick={openNew}>
            <FaPlus className="tw:me-1!" /> New channel
          </Button>
        </div>
      </div>

      <Card className="tw:shadow-sm! border-0">
        <CardBody className="tw:p-0!">
          {channels.length === 0 ? (
            <Alert color="info" className="tw:m-4!">No channels registered yet.</Alert>
          ) : (
            <Table responsive hover className="tw:mb-0! tw:align-middle!">
              <thead>
                <tr>
                  <th>Channel</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th className="tw:text-end!">Actions</th>
                </tr>
              </thead>
              <tbody>
                {channels.map((c) => {
                  const Icon = ICON_MAP[c.icon] || FaBullhorn;
                  return (
                    <tr key={c.code}>
                      <td>
                        <div className="tw:flex! tw:items-center! tw:gap-2!">
                          <Icon className="text-primary" />
                          <div>
                            <div className="tw:font-semibold!">{c.name}</div>
                            <small className="text-muted">{c.code}</small>
                          </div>
                        </div>
                      </td>
                      <td><Badge color="light" className="text-dark border">{c.category}</Badge></td>
                      <td>
                        {c.isActive
                          ? <Badge color="success">Active</Badge>
                          : <Badge color="secondary">Inactive</Badge>}
                      </td>
                      <td className="tw:text-end!">
                        <UncontrolledDropdown>
                          <DropdownToggle color="light" size="sm" className="adm-icon-btn" data-tt="Channel Actions">
                            <FaEllipsisV />
                          </DropdownToggle>
                          <DropdownMenu end>
                            <DropdownItem onClick={() => openEdit(c)}><FaEdit className="tw:me-2!" />Edit</DropdownItem>
                            <DropdownItem onClick={() => toggle(c)}>
                              {c.isActive ? <FaToggleOff className="tw:me-2!" /> : <FaToggleOn className="tw:me-2!" />}
                              {c.isActive ? "Deactivate" : "Activate"}
                            </DropdownItem>
                            <DropdownItem divider />
                            <DropdownItem className="text-danger" onClick={() => remove(c)}>
                              <FaTrash className="tw:me-2!" />Delete
                            </DropdownItem>
                          </DropdownMenu>
                        </UncontrolledDropdown>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <Modal isOpen={!!editing} toggle={() => setEditing(null)} size="lg">
        {editing && (
          <Form onSubmit={(e) => { e.preventDefault(); save(); }}>
            <ModalHeader toggle={() => setEditing(null)}>
              {isNew ? "Register channel" : `Edit ${editing.code}`}
            </ModalHeader>
            <ModalBody>
              <Row className="grid-space-4">
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-semibold!">Code <span className="text-danger">*</span></Label>
                    <Input
                      value={editing.code} disabled={!isNew} placeholder="WHATSAPP"
                      onChange={(e) => set("code", e.target.value.toUpperCase())}
                    />
                    {isNew && <small className="text-muted">A-Z, digits and underscores. Immutable once created.</small>}
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-semibold!">Name <span className="text-danger">*</span></Label>
                    <Input value={editing.name} onChange={(e) => set("name", e.target.value)} />
                  </FormGroup>
                </Col>
                <Col xs={12}>
                  <FormGroup>
                    <Label className="small tw:font-semibold!">Description</Label>
                    <Input
                      type="textarea" rows={2} value={editing.description || ""}
                      onChange={(e) => set("description", e.target.value)}
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label className="small tw:font-semibold!">Category</Label>
                    <Input
                      type="select" value={editing.category}
                      onChange={(e) => set("category", e.target.value)}
                    >
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label className="small tw:font-semibold!">Icon key</Label>
                    <Input
                      value={editing.icon || "FaBullhorn"}
                      onChange={(e) => set("icon", e.target.value)}
                    />
                    {ICON_MAP[editing.icon] ? (
                      <small className="text-success">Known icon</small>
                    ) : (
                      <small className="text-muted">Unknown key — FaBullhorn will be used</small>
                    )}
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label className="small tw:font-semibold!">Sort order</Label>
                    <Input
                      type="number" value={editing.sortOrder}
                      onChange={(e) => set("sortOrder", e.target.value)}
                    />
                  </FormGroup>
                </Col>
                <Col xs={12}>
                  <FormGroup check>
                    <Input
                      type="switch" checked={!!editing.isActive}
                      onChange={(e) => set("isActive", e.target.checked)}
                    />
                    <Label className="small tw:mb-0!" check>Active Status</Label>
                  </FormGroup>
                </Col>
              </Row>
            </ModalBody>
            <ModalFooter>
              <Button color="light" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
              <Button color="success" type="submit" disabled={saving}>
                {saving ? <Spinner size="sm" /> : "Save"}
              </Button>
            </ModalFooter>
          </Form>
        )}
      </Modal>
    </div>
  );
};

export default ChannelRegistry;
