import { useState, useEffect, useCallback } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Spinner } from "@/components/ui/feedback";
import {
  CalendarCheck as FaCalendarCheck,
  Plus as FaPlus,
  Trash as FaTrash,
  SquarePen as FaEdit,
  RefreshCw as FaSyncAlt
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "@/utilities/WPToast";
import { PageLoader } from "@/components";

const PAID_STATUSES = ["PAID", "PENDING", "PARTIAL", "UNPAID"];

const emptyForm = {
  userId: "",
  fromDate: "",
  toDate: "",
  amount: 0,
  amountPaidStatus: "PENDING",
  comments: "",
  active: true,
};

const SubscriptionsManagement = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [records, setRecords] = useState([]);
  const [users, setUsers] = useState([]);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const canManage = ["DEVOPS", "ADMIN", "RESELLER"].includes(
    sessionStorage.getItem("userRole") || localStorage.getItem("userRole") || ""
  );

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/subscriptions/list");
      const list = res?.data?.data || res?.data || [];
      setRecords(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err?.message || "Failed to load subscriptions");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadUsers = useCallback(async () => {
    if (!canManage) return;
    try {
      const res = await apiClient.get("/credits/users");
      const list = res?.data?.data || res?.data || [];
      setUsers(Array.isArray(list) ? list : []);
    } catch {
      setUsers([]);
    }
  }, [canManage]);

  useEffect(() => {
    loadRecords();
    loadUsers();
  }, [loadRecords, loadUsers]);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModal(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    setForm({
      userId: record.user?._id || "",
      fromDate: record.fromDate ? new Date(record.fromDate).toISOString().slice(0, 10) : "",
      toDate: record.toDate ? new Date(record.toDate).toISOString().slice(0, 10) : "",
      amount: record.amount ?? 0,
      amountPaidStatus: record.amountPaidStatus || "PENDING",
      comments: record.comments || "",
      active: !!record.active,
    });
    setModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.fromDate || !form.toDate) {
      toast.warning("From and To dates are required");
      return;
    }
    try {
      setActionLoading(true);
      const res = editing
        ? await apiClient.put(`/subscriptions/update/${editing._id}`, form)
        : await apiClient.post("/subscriptions/create", form);
      toast.success(res?.data?.message || "Subscription saved");
      setModal(false);
      await loadRecords();
    } catch (err) {
      toast.error(err?.message || "Failed to save subscription");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (record) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete Subscription?",
      "Are you sure you want to permanently delete this subscription record?"
    );
    if (!isConfirmed) return;
    try {
      setActionLoading(true);
      const res = await apiClient.delete(`/subscriptions/delete/${record._id}`);
      toast.success(res?.data?.message || "Subscription deleted");
      await loadRecords();
    } catch (err) {
      toast.error(err?.message || "Failed to delete subscription");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <PageLoader />;

  const today = new Date();

  return (
    <div className="tw:w-full tw:mx-auto tw:px-3 tw:py-4!">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-4!">
        <div>
          <h4 className="tw:mb-1! tw:flex! tw:items-center! tw:gap-2!">
            <FaCalendarCheck className="text-primary" /> Subscriptions
          </h4>
          <small className="text-muted">Client subscription periods and payment status</small>
        </div>
        <div className="tw:flex! tw:gap-2!">
          <Button color="light" size="sm" onClick={loadRecords} disabled={loading}>
            <FaSyncAlt className={loading ? "tw:motion-safe:animate-spin" : ""} /> Refresh
          </Button>
          {canManage && (
            <Button color="primary" size="sm" onClick={openCreate}>
              <FaPlus /> New Subscription
            </Button>
          )}
        </div>
      </div>

      <Card className="tw:shadow-sm! border-0">
        <CardBody>
          <div className="table-responsive">
            <Table hover bordered size="sm" className="tw:align-middle!">
              <thead className="table-light">
                <tr>
                  <th>Account</th>
                  <th>From</th>
                  <th>To</th>
                  <th className="tw:text-end!">Amount</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Comments</th>
                  {canManage && <th className="tw:text-end!">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 8 : 7} className="tw:text-center! text-muted tw:py-6!">
                      No subscriptions found
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => {
                    const expired = rec.toDate && new Date(rec.toDate) < today;
                    return (
                      <tr key={rec._id}>
                        <td>
                          <div className="tw:font-semibold! small">
                            {rec.user?.name || "—"}
                          </div>
                          <div className="small text-muted">{rec.user?.email}</div>
                        </td>
                        <td className="small tw:whitespace-nowrap!">
                          {rec.fromDate ? new Date(rec.fromDate).toLocaleDateString() : "—"}
                        </td>
                        <td className="small tw:whitespace-nowrap!">
                          {rec.toDate ? new Date(rec.toDate).toLocaleDateString() : "—"}
                        </td>
                        <td className="tw:text-end! tw:font-semibold!">₹{rec.amount ?? 0}</td>
                        <td>
                          <Badge
                            color={
                              rec.amountPaidStatus === "PAID"
                                ? "success"
                                : rec.amountPaidStatus === "PENDING"
                                ? "warning"
                                : "danger"
                            }
                          >
                            {rec.amountPaidStatus}
                          </Badge>
                        </td>
                        <td>
                          {!rec.active ? (
                            <Badge color="secondary">Inactive</Badge>
                          ) : expired ? (
                            <Badge color="dark">Expired</Badge>
                          ) : (
                            <Badge color="primary">Active</Badge>
                          )}
                        </td>
                        <td className="small text-muted">{rec.comments || "—"}</td>
                        {canManage && (
                          <td className="tw:text-end! tw:whitespace-nowrap!">
                            <Button color="light" size="sm" onClick={() => openEdit(rec)} disabled={actionLoading}>
                              <FaEdit />
                            </Button>{" "}
                            <Button color="danger" size="sm" outline onClick={() => handleDelete(rec)} disabled={actionLoading}>
                              <FaTrash />
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      <Modal isOpen={modal} toggle={() => setModal(false)} backdrop="static">
        <Form onSubmit={handleSubmit}>
          <ModalHeader toggle={() => setModal(false)}>
            {editing ? "Edit Subscription" : "New Subscription"}
          </ModalHeader>
          <ModalBody>
            {users.length > 0 && (
              <FormGroup className="tw:mb-4!">
                <Label>Account</Label>
                <Input
                  type="select"
                  value={form.userId}
                  onChange={(e) => setField("userId", e.target.value)}
                  disabled={!!editing}
                >
                  <option value="">My Account</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} — {u.email}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            )}

            <Row className="grid-space-2">
              <Col md={6}>
                <FormGroup>
                  <Label>From Date</Label>
                  <Input
                    type="date"
                    value={form.fromDate}
                    onChange={(e) => setField("fromDate", e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>To Date</Label>
                  <Input
                    type="date"
                    value={form.toDate}
                    onChange={(e) => setField("toDate", e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>Amount</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.amount}
                    onChange={(e) => setField("amount", e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>Payment Status</Label>
                  <Input
                    type="select"
                    value={form.amountPaidStatus}
                    onChange={(e) => setField("amountPaidStatus", e.target.value)}
                  >
                    {PAID_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col xs={12}>
                <FormGroup>
                  <Label>Comments</Label>
                  <Input
                    value={form.comments}
                    onChange={(e) => setField("comments", e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
          </ModalBody>
          <ModalFooter>
            <Button color="light" onClick={() => setModal(false)} disabled={actionLoading}>
              Cancel
            </Button>
            <Button color="primary" type="submit" disabled={actionLoading}>
              {actionLoading && <Spinner size="sm" />} Save
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </div>
  );
};

export default SubscriptionsManagement;
