import { useState, useEffect, useCallback } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Spinner, Alert } from "@/components/ui/feedback";
import {
  Network as FaSitemap,
  UserPlus as FaUserPlus,
  RefreshCw as FaSyncAlt,
  ChevronDown as FaChevronDown,
  ChevronRight as FaChevronRight,
  Users as FaUsers,
  Coins as FaCoins,
  CircleCheck as FaCheckCircle,
  CircleX as FaTimesCircle,
  Key as FaKey
} from "lucide-react";
import { jwtDecode } from "jwt-decode";
import apiClient from "@apiService";
import { useToast, ToastContainer } from "@/utilities/WPToast";
import { PageLoader } from "@/components";

/** Roles each actor may create, mirroring the backend CREATION_MAP. */
const CREATION_MAP = {
  DEVOPS: ["ADMIN", "RESELLER", "CLIENT", "MANAGER"],
  ADMIN: ["RESELLER", "CLIENT", "MANAGER"],
  RESELLER: ["CLIENT", "MANAGER"],
  CLIENT: ["MANAGER"],
  MANAGER: [],
};

const ROLE_COLOR = {
  DEVOPS: "dark",
  ADMIN: "primary",
  RESELLER: "info",
  CLIENT: "success",
  MANAGER: "secondary",
};

const getRole = () => {
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");
  if (!token) return null;
  try {
    return jwtDecode(token)?.role?.toUpperCase() || null;
  } catch {
    return null;
  }
};

/** Tree node for the role hierarchy (reseller -> client -> manager). */
const TreeNode = ({ node, depth = 0 }) => {
  const [open, setOpen] = useState(depth < 2);
  const hasChildren = node.children?.length > 0;

  return (
    <>
      <tr>
        <td style={{ paddingLeft: 12 + depth * 24 }}>
          {hasChildren ? (
            <Button color="link" size="sm" className="tw:p-0! tw:me-1! tw:no-underline!" onClick={() => setOpen((o) => !o)}>
              {open ? <FaChevronDown /> : <FaChevronRight />}
            </Button>
          ) : (
            <span className="tw:me-1!" style={{ display: "inline-block", width: 16 }} />
          )}
          <span className="tw:font-semibold!">{node.name}</span>
        </td>
        <td><small>{node.email}</small></td>
        <td><Badge color={ROLE_COLOR[node.role] || "light"} className="text-dark">{node.role}</Badge></td>
        <td className="tw:text-end!">
          {node.enabledChannelCount > 0 ? (
            <Badge color="success">{node.enabledChannelCount} channel(s)</Badge>
          ) : (
            <Badge color="secondary">None</Badge>
          )}
        </td>
        <td className="tw:text-end!">
          <small>{node.credits?.total ?? 0}</small>
        </td>
      </tr>
      {open &&
        (node.children || []).map((child) => (
          <TreeNode key={child._id} node={child} depth={depth + 1} />
        ))}
    </>
  );
};

/** Hierarchical user onboarding: DEVOPS -> ADMIN -> RESELLER -> CLIENT -> MANAGER. */
const Onboarding = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tree, setTree] = useState(null);
  const [stats, setStats] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", mobile: "", password: "", role: "CLIENT", userDesignations: "", note: "" });

  const actorRole = getRole();
  const creatable = CREATION_MAP[actorRole] || [];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, sRes] = await Promise.all([
        apiClient.get("/onboarding/tree"),
        apiClient.get("/onboarding/stats"),
      ]);
      setTree(tRes?.data?.data || null);
      setStats(sRes?.data?.data || null);
    } catch (err) {
      toast.error(err?.message || "Failed to load onboarding data");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (showModal && creatable.length && !creatable.includes(form.role)) {
      setForm((f) => ({ ...f, role: creatable[0] }));
    }
  }, [showModal, creatable, form.role]);

  const submit = async () => {
    if (!form.name || !form.email || !form.mobile || !form.password) {
      toast.warning("Name, email, mobile and password are all required");
      return;
    }
    if (form.password.length < 8) {
      toast.warning("Password must be at least 8 characters");
      return;
    }

    try {
      setSaving(true);
      const res = await apiClient.post("/onboarding/create", form);
      toast.success(res?.data?.message || "User onboarded");
      setShowModal(false);
      setForm({ name: "", email: "", mobile: "", password: "", role: creatable[0] || "CLIENT", userDesignations: "", note: "" });
      await load();
    } catch (err) {
      toast.error(err?.message || "Failed to onboard user");
    } finally {
      setSaving(false);
    }
  };

  const set = (key, value) => setForm((p) => ({ ...p, [key]: value }));

  if (loading && !tree) return <PageLoader />;

  return (
    <div className="tw:w-full tw:mx-auto tw:px-3 tw:py-4!">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-4!">
        <div>
          <h4 className="tw:mb-1! tw:flex! tw:items-center! tw:gap-2!">
            <FaSitemap className="text-primary" /> Onboarding
          </h4>
          <small className="text-muted">
            Tenant hierarchy for your scope. A new account is always created beneath you.
          </small>
        </div>
        <div className="tw:flex! tw:gap-2!">
          <Button color="light" size="sm" onClick={load} disabled={loading}>
            <FaSyncAlt className={loading ? "tw:motion-safe:animate-spin" : ""} /> Refresh
          </Button>
          <Button
            color="primary" size="sm"
            disabled={creatable.length === 0}
            onClick={() => setShowModal(true)}
            data-tt={creatable.length === 0 ? "You cannot onboard anyone" : undefined}
          >
            <FaUserPlus className="tw:me-1!" /> Onboard user
          </Button>
        </div>
      </div>

      {stats?.byRole && (
        <Row className="grid-space-4 tw:mb-4!">
          {Object.entries(stats.byRole).map(([role, count]) => (
            <Col xs={6} md={3} lg={2} key={role}>
              <Card className="tw:shadow-sm! border-0 tw:h-full!">
                <CardBody className="tw:py-4!">
                  <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-1!">
                    <FaUsers className="text-muted" />
                    <small className="text-muted">{role}</small>
                  </div>
                  <div className="fs-4 tw:font-bold!">{count}</div>
                </CardBody>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Card className="tw:shadow-sm! border-0">
        <CardHeader className="bg-white">
          <strong>Hierarchy</strong>
        </CardHeader>
        <CardBody className="tw:p-0!">
          {!tree?.root ? (
            <Alert color="info" className="tw:m-4!">No users found in your scope.</Alert>
          ) : (
            <Table responsive hover className="tw:mb-0! tw:align-middle!">
              <thead className="table-light">
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th className="tw:text-end!">Channels</th>
                  <th className="tw:text-end!">Credits</th>
                </tr>
              </thead>
              <tbody>
                <TreeNode node={tree.root} />
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <Modal isOpen={showModal} toggle={() => setShowModal(false)}>
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <ModalHeader toggle={() => setShowModal(false)}>Onboard a new user</ModalHeader>
          <ModalBody>
            <FormGroup>
              <Label className="small tw:font-semibold!">Full name <span className="text-danger">*</span></Label>
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
            </FormGroup>
            <FormGroup>
              <Label className="small tw:font-semibold!">Email <span className="text-danger">*</span></Label>
              <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            </FormGroup>
            <FormGroup>
              <Label className="small tw:font-semibold!">Mobile <span className="text-danger">*</span></Label>
              <Input value={form.mobile} onChange={(e) => set("mobile", e.target.value)} />
            </FormGroup>
            <FormGroup>
              <Label className="small tw:font-semibold!">Password <span className="text-danger">*</span></Label>
              <div className="tw:flex! tw:gap-2!">
                <Input
                  type="password" value={form.password} autoComplete="new-password"
                  onChange={(e) => set("password", e.target.value)}
                />
                <Button color="light" type="button" className="adm-icon-btn" data-tt="Use a strong default" onClick={() => set("password", "Admin@123")}>
                  <FaKey />
                </Button>
              </div>
              <small className="text-muted">At least 8 characters. Share it securely with the new user.</small>
            </FormGroup>
            <FormGroup>
              <Label className="small tw:font-semibold!">Role <span className="text-danger">*</span></Label>
              <Input type="select" value={form.role} onChange={(e) => set("role", e.target.value)}>
                {creatable.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </Input>
              {creatable.length === 0 && (
                <small className="text-danger">Your role cannot create sub-accounts.</small>
              )}
            </FormGroup>
            <FormGroup>
              <Label className="small tw:font-semibold!">Designation</Label>
              <Input
                value={form.userDesignations}
                placeholder="e.g. Support Executive"
                onChange={(e) => set("userDesignations", e.target.value)}
              />
            </FormGroup>
            <FormGroup>
              <Label className="small tw:font-semibold!">Note</Label>
              <Input
                value={form.note}
                placeholder="Internal note (optional)"
                onChange={(e) => set("note", e.target.value)}
              />
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Button color="light" onClick={() => setShowModal(false)} disabled={saving}>Cancel</Button>
            <Button color="success" type="submit" disabled={saving || creatable.length === 0}>
              {saving ? <Spinner size="sm" /> : <FaCheckCircle className="tw:me-1!" />} Create
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </div>
  );
};

export default Onboarding;
