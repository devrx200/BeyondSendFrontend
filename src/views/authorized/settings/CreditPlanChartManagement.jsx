import { Mail as MailGlyph, MessageCircle as MessageCircleGlyph, MessageSquareText as MessageSquareTextGlyph, Phone as PhoneGlyph, RadioTower as RadioTowerGlyph } from "lucide-react";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button, ButtonGroup } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Spinner, Alert } from "@/components/ui/feedback";
import {
  Coins as FaCoins,
  Plus as FaPlus,
  Search as FaSearch,
  RefreshCw as FaSyncAlt,
  SquarePen as FaEdit,
  Trash as FaTrash,
  Check as FaCheck,
  X as FaTimes,
  ToggleRight as FaToggleOn,
  ToggleLeft as FaToggleOff,
  Layers as FaLayerGroup,
  ShieldCheck as FaShieldAlt,
  Info as FaInfoCircle,
  UserCheck as FaUserCheck,
  ArrowUp as FaArrowUp,
  Tag as FaTag
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "@/utilities/WPToast";
import { PageLoader } from "@/components";

export const CHANNELS = [
  { id: "ALL", label: "All Channels" },
  { id: "SMS", label: "SMS", color: "#0ca678", icon: <MessageSquareTextGlyph size="1em" /> },
  { id: "WHATSAPP", label: "WhatsApp", color: "#25D366", icon: <MessageCircleGlyph size="1em" /> },
  { id: "RCS", label: "RCS", color: "#7950f2", icon: <RadioTowerGlyph size="1em" /> },
  { id: "VOICE", label: "Voice / OBD", color: "#fd7e14", icon: <PhoneGlyph size="1em" /> },
  { id: "EMAIL", label: "Email", color: "#228be6", icon: <MailGlyph size="1em" /> },
];

const unwrapData = (res) => {
  if (!res) return null;
  if (typeof res === "object") {
    if (res.data !== undefined && res.data !== null) {
      if (typeof res.data === "object" && res.data.data !== undefined) {
        return res.data.data;
      }
      return res.data;
    }
  }
  return res;
};

const CreditPlanChartManagement = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState([]);
  const [masterCategories, setMasterCategories] = useState([]);
  const [selectedChannel, setSelectedChannel] = useState("ALL");
  const [search, setSearch] = useState("");

  // Role check: Only ADMIN and DEVOPS
  const currentUser = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("userData") || localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  }, []);

  const isAdminOrDevops = ["ADMIN", "DEVOPS"].includes((currentUser?.role || "").toUpperCase());

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Form state
  const [form, setForm] = useState({
    planName: "",
    description: "",
    isDefault: false,
    rates: {},
  });

  // Assign user modal state
  const [assignModal, setAssignModal] = useState(false);
  const [assignUser, setAssignUser] = useState(null);
  const [targetUsers, setTargetUsers] = useState([]);
  const [assignForm, setAssignForm] = useState({
    userId: "",
    creditPlanId: "",
    isActive: true,
    isShow: true,
    isUse: true,
  });

  // Map of master base rates: { [creditKey]: number }
  const masterBaseRates = useMemo(() => {
    const map = {};
    masterCategories.forEach((m) => {
      map[m.creditKey] = Number(m.costPerUnit) || 1;
    });
    return map;
  }, [masterCategories]);

  // Load master categories
  const loadMasterCategories = useCallback(async () => {
    try {
      const res = await apiClient.get("/channel-categories");
      const list = unwrapData(res) || [];
      setMasterCategories(Array.isArray(list) ? list : []);
    } catch {
      setMasterCategories([]);
    }
  }, []);

  // Load plans
  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedChannel && selectedChannel !== "ALL") params.set("channel", selectedChannel);
      if (search.trim()) params.set("search", search.trim());

      const res = await apiClient.get(`/credit-plans?${params.toString()}`);
      const list = unwrapData(res) || [];
      setPlans(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err?.message || "Failed to load credit pricing plans");
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [selectedChannel, search, toast]);

  // Load manageable users for assignment
  const loadTargetUsers = useCallback(async () => {
    try {
      const res = await apiClient.get("/credits/users");
      const list = unwrapData(res) || [];
      const filtered = Array.isArray(list)
        ? list.filter((u) => u.role === "CLIENT" || u.role === "RESELLER")
        : [];
      setTargetUsers(filtered);
    } catch {
      setTargetUsers([]);
    }
  }, []);

  useEffect(() => {
    loadMasterCategories();
    loadPlans();
    loadTargetUsers();
  }, [loadMasterCategories, loadPlans, loadTargetUsers]);

  // Open Create Modal
  const openCreateModal = () => {
    setEditingPlan(null);
    // Initialize rates with master base rates + 0.10 margin (strictly greater than master)
    const initialRates = {};
    masterCategories.forEach((cat) => {
      const base = Number(cat.costPerUnit) || 1;
      initialRates[cat.creditKey] = Math.round((base + 0.10) * 100) / 100;
    });

    setForm({
      planName: "",
      description: "",
      isDefault: false,
      rates: initialRates,
    });
    setModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (plan) => {
    setEditingPlan(plan);
    const planRates = {};

    // First populate default rates based on master + 0.10
    masterCategories.forEach((cat) => {
      const base = Number(cat.costPerUnit) || 1;
      planRates[cat.creditKey] = Math.round((base + 0.10) * 100) / 100;
    });

    // Then overwrite with plan's existing rates
    if (Array.isArray(plan.rates)) {
      plan.rates.forEach((r) => {
        planRates[r.creditKey] = Number(r.costPerUnit);
      });
    }

    setForm({
      planName: plan.planName || "",
      description: plan.description || "",
      isDefault: plan.isDefault || false,
      rates: planRates,
    });
    setModalOpen(true);
  };

  // Handle Rate Input Change
  const handleRateChange = (creditKey, value) => {
    setForm((prev) => ({
      ...prev,
      rates: {
        ...prev.rates,
        [creditKey]: value,
      },
    }));
  };

  // Form Submit with Validation (> master table costPerUnit)
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.planName.trim()) {
      toast.error("Plan name is required");
      return;
    }

    // Prepare rates array and validate strictly greater than master rate
    const ratesArray = [];
    for (const cat of masterCategories) {
      const userVal = Number(form.rates[cat.creditKey]);
      const baseRate = Number(cat.costPerUnit) || 1;
      const displayBaseRate = baseRate % 1 === 0 ? baseRate.toFixed(2) : Number(baseRate.toFixed(4));
      if (Number.isNaN(userVal) || (userVal - baseRate) <= 0.0000001) {
        toast.error(
          `Validation Error: Rate for "${cat.name}" (₹${userVal}) must be strictly greater than Master Table rate (₹${displayBaseRate}). Plan rates cannot be less than or equal to master rates.`
        );
        return;
      }

      ratesArray.push({
        channel: cat.channel,
        category: cat.category,
        code: cat.code,
        creditKey: cat.creditKey,
        costPerUnit: userVal,
        description: cat.name,
        isActive: true,
      });
    }

    const payload = {
      planName: form.planName.trim(),
      description: form.description.trim(),
      channel: "ALL",
      category: "ALL",
      costPerUnit: ratesArray[0]?.costPerUnit || 1,
      isDefault: Boolean(form.isDefault),
      rates: ratesArray,
    };

    setActionLoading(true);
    try {
      if (editingPlan) {
        const res = await apiClient.put(`/credit-plans/${editingPlan._id}`, payload);
        toast.success(res?.message || res?.data?.message || "Credit pricing plan updated successfully");
      } else {
        const res = await apiClient.post("/credit-plans", payload);
        toast.success(res?.message || res?.data?.message || "Credit pricing plan created successfully");
      }
      setModalOpen(false);
      await loadPlans();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save credit plan");
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle Active/Inactive
  const handleToggle = async (plan) => {
    try {
      await apiClient.patch(`/credit-plans/${plan._id}/toggle`);
      toast.success(`${plan.planName} is now ${plan.isActive ? "Inactive" : "Active"}`);
      loadPlans();
    } catch (err) {
      toast.error(err?.message || "Failed to toggle status");
    }
  };

  // Delete Plan
  const handleDelete = async (plan) => {
    const isConfirmed = await wpSwal.confirm(
      "Remove Pricing Plan?",
      `Are you sure you want to remove plan <strong>"${plan.planName}"</strong>? Any users assigned to this plan will revert to global master pricing.`
    );
    if (!isConfirmed) return;
    try {
      await apiClient.delete(`/credit-plans/${plan._id}`);
      toast.success("Plan removed successfully");
      loadPlans();
    } catch (err) {
      toast.error(err?.message || "Failed to delete plan");
    }
  };

  // Open Assign User Modal
  const openAssignModal = (user = null) => {
    setAssignUser(user);
    const existingPlan = user?.myCreditPlan || {};
    const hasExistingPlan = Boolean(existingPlan.creditPlanId);
    setAssignForm({
      userId: user?._id || "",
      creditPlanId: existingPlan.creditPlanId?._id || existingPlan.creditPlanId || "",
      isActive: hasExistingPlan ? existingPlan.isActive === true : false,
      isShow: hasExistingPlan ? existingPlan.isShow === true : false,
      isUse: hasExistingPlan ? existingPlan.isUse === true : false,
    });
    setAssignModal(true);
  };

  // Submit User Plan Assignment
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignForm.userId) {
      toast.error("Please select a target client/reseller");
      return;
    }

    setActionLoading(true);
    try {
      const res = await apiClient.patch(`/credit-plans/user/${assignForm.userId}/assign`, {
        creditPlanId: assignForm.creditPlanId || null,
        isActive: Boolean(assignForm.creditPlanId && assignForm.isActive),
        isShow: Boolean(assignForm.creditPlanId && assignForm.isShow),
        isUse: Boolean(assignForm.creditPlanId && assignForm.isUse),
      });

      toast.success(res?.message || res?.data?.message || "Pricing plan mapped to user successfully!");
      setAssignModal(false);
      await loadTargetUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to assign pricing plan");
    } finally {
      setActionLoading(false);
    }
  };

  if (!isAdminOrDevops) {
    return (
      <div className="telecom-module-wrapper tw:p-6!">
        <Alert color="danger" className="tw:flex! tw:items-center! tw:gap-2!">
          <FaShieldAlt size={20} />
          <div>
            <strong>Access Denied:</strong> Credit Pricing Plan management is restricted to Administrators and DevOps personnel only.
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="credit-plan-chart-page">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* ── Page Header ── */}
      <Card className="tw:shadow-sm! border-0 tw:mb-4! bg-gradient-primary text-white">
        <CardHeader className="bg-transparent border-0 tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:p-4! tw:gap-2!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20 tw:p-2.5!">
              <FaTag size={22} className="text-white" />
            </div>
            <div>
              <h4 className="tw:mb-0! text-white tw:font-bold!">Credit Pricing Plans &amp; Rate Chart</h4>
              <p className="tw:mb-0! text-white-50 small">
                DevOps &amp; Admin custom client rates. Enforced constraint: Plan rate &gt; Master Table base rate (+ margin).
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:max-w-full! tw:flex-wrap! tw:items-center! tw:justify-end! tw:gap-2! tw:ms-auto!">
            <Button
              color="light"
              size="sm"
              className="tw:font-semibold! bg-white bg-opacity-10 text-white border-0"
              onClick={() => openAssignModal()}
              title="Assign a plan to a specific client/reseller"
            >
              <FaUserCheck className="tw:me-1!" size={12} /> Assign User Plan
            </Button>
            <Button
              color="light"
              size="sm"
              className="tw:font-semibold! bg-white bg-opacity-10 text-white border-0"
              onClick={() => { loadPlans(); loadMasterCategories(); }}
              disabled={loading}
            >
              <FaSyncAlt size={11} className={loading ? "tw:motion-safe:animate-spin tw:me-1!" : "tw:me-1!"} /> Refresh
            </Button>
            <Button
              color="success"
              size="sm"
              className="tw:font-bold! tw:shadow-sm! tw:px-4!"
              onClick={openCreateModal}
            >
              <FaPlus size={11} className="tw:me-1!" /> Create Credit Plan
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* ── Filter Bar ── */}
      <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2! tw:mb-4!">
        <ButtonGroup size="sm" className="tw:shadow-sm!">
          {CHANNELS.map((c) => (
            <Button
              key={c.id}
              color={selectedChannel === c.id ? "primary" : "white"}
              className={`tw:font-semibold! tw:px-4! ${selectedChannel === c.id ? "text-white" : "text-dark border"}`}
              onClick={() => setSelectedChannel(c.id)}
            >
              {c.icon && <span className="tw:me-1.5!">{c.icon}</span>}
              {c.label}
            </Button>
          ))}
        </ButtonGroup>

        <div className="tw:flex! tw:items-center! tw:gap-2!">
          <InputGroup size="sm" style={{ width: 240 }}>
            <Input
              placeholder="Search plan name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button color="light" className="border">
              <FaSearch size={12} />
            </Button>
          </InputGroup>
        </div>
      </div>

      {/* ── Plan Cards List ── */}
      {loading ? (
        <PageLoader />
      ) : plans.length === 0 ? (
        <Card className="border-0 tw:shadow-sm! tw:text-center! tw:py-12!">
          <CardBody>
            <FaCoins size={40} className="text-muted tw:mb-4! tw:opacity-50!" />
            <h5 className="tw:font-bold! text-dark">No Credit Pricing Plans Created Yet</h5>
            <p className="text-muted small tw:mx-auto!" style={{ maxWidth: 460 }}>
              Create custom plans to set specific per-channel pricing for clients. If no custom plan is mapped, accounts default to Master Table rates (₹1.00/unit).
            </p>
            <Button color="primary" size="sm" onClick={openCreateModal}>
              <FaPlus className="tw:me-1!" /> Create First Credit Plan
            </Button>
          </CardBody>
        </Card>
      ) : (
        <Row className="grid-space-4">
          {plans.map((plan) => (
            <Col key={plan._id} xs={12} lg={6}>
              <Card className="tw:h-full! tw:shadow-sm! border tw:rounded-lg!">
                <CardHeader className="bg-white tw:py-2.5! tw:px-4! border-bottom tw:flex! tw:items-center! tw:justify-between!">
                  <div>
                    <div className="tw:flex! tw:items-center! tw:gap-2!">
                      <h6 className="tw:mb-0! tw:font-bold! text-dark">{plan.planName}</h6>
                      <Badge color={plan.isActive ? "success" : "secondary"} pill className="small">
                        {plan.isActive ? "Active" : "Inactive"}
                      </Badge>
                      {plan.isDefault && (
                        <Badge color="info" pill className="small">Default</Badge>
                      )}
                    </div>
                    {plan.description && (
                      <small className="text-muted">{plan.description}</small>
                    )}
                  </div>
                  <div className="tw:flex! tw:items-center! tw:gap-1!">
                    <Button
                      color={plan.isActive ? "success" : "light"}
                      size="sm"
                      className="tw:p-1! tw:px-2! border"
                      onClick={() => handleToggle(plan)}
                      title="Toggle Active/Inactive"
                    >
                      {plan.isActive ? <FaToggleOn size={14} /> : <FaToggleOff size={14} />}
                    </Button>
                    <Button
                      color="light"
                      size="sm"
                      className="tw:p-1! tw:px-2! text-primary border"
                      onClick={() => openEditModal(plan)}
                      title="Edit Plan"
                    >
                      <FaEdit size={12} />
                    </Button>
                    <Button
                      color="light"
                      size="sm"
                      className="tw:p-1! tw:px-2! text-danger border"
                      onClick={() => handleDelete(plan)}
                      title="Delete Plan"
                    >
                      <FaTrash size={12} />
                    </Button>
                  </div>
                </CardHeader>
                <CardBody className="tw:p-0!">
                  <div className="table-responsive" style={{ maxHeight: 280 }}>
                    <Table size="sm" hover className="tw:align-middle! tw:mb-0!" style={{ fontSize: "12px" }}>
                      <thead className="table-light sticky-top">
                        <tr>
                          <th>CHANNEL ROUTE</th>
                          <th>MASTER BASE</th>
                          <th>PLAN RATE</th>
                          <th>MARGIN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {masterCategories
                          .filter((c) => selectedChannel === "ALL" || c.channel === selectedChannel)
                          .map((cat) => {
                            const matchedRate = Array.isArray(plan.rates)
                              ? plan.rates.find((r) => r.creditKey === cat.creditKey)
                              : null;
                            const planCost = matchedRate ? Number(matchedRate.costPerUnit) : (Number(cat.costPerUnit) || 1);
                            const masterBase = Number(cat.costPerUnit) || 1;
                            const diff = Math.round((planCost - masterBase) * 100) / 100;

                            return (
                              <tr key={cat.creditKey}>
                                <td>
                                  <div className="tw:font-semibold! text-dark">{cat.name}</div>
                                  <div className="text-muted small" style={{ fontSize: "10px" }}>
                                    {cat.channel} &bull; {cat.category}
                                  </div>
                                </td>
                                <td>
                                  <span className="badge bg-light text-dark border">
                                    ₹{masterBase}
                                  </span>
                                </td>
                                <td>
                                  <span className="tw:font-bold! text-success">
                                    ₹{planCost}
                                  </span>
                                </td>
                                <td>
                                  <span className={`badge ${diff > 0 ? "bg-success bg-opacity-10 text-success border border-success" : "bg-secondary text-white"}`}>
                                    {diff > 0 ? `+₹${diff}` : "₹0"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </Table>
                  </div>
                </CardBody>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* ── CREATE / EDIT PLAN MODAL ── */}
      {/* ── CREATE / EDIT PLAN MODAL ── */}
      <Modal isOpen={modalOpen} toggle={() => setModalOpen(false)} size="lg" backdrop="static">
        <Form onSubmit={handleSubmit} noValidate>
          <ModalHeader toggle={() => setModalOpen(false)} className="bg-light">
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <FaCoins className="text-primary" />
              <span className="tw:font-bold!">
                {editingPlan ? `Edit Pricing Plan: ${editingPlan.planName}` : "Create New Credit Pricing Plan"}
              </span>
            </div>
          </ModalHeader>
          <ModalBody className="tw:p-4!">
            <Alert color="info" className="tw:py-2! tw:px-4! small tw:flex! tw:items-center! tw:gap-2! tw:mb-4!">
              <FaInfoCircle size={16} />
              <div>
                <strong>Rate Enforcement Rule:</strong> Each route's <code>costPerUnit</code> must be strictly greater than (<code>&gt;</code>) the Master Table base rate (+ margin). It cannot be less than or equal to the master rate.
              </div>
            </Alert>

            <Row className="grid-space-2 tw:mb-4!">
              <Col sm={8}>
                <FormGroup className="tw:mb-0!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Plan Name *</Label>
                  <Input
                    size="sm"
                    value={form.planName}
                    onChange={(e) => setForm((p) => ({ ...p, planName: e.target.value }))}
                    placeholder="e.g. Enterprise Tier 1 / Gold VIP Route"
                    required
                  />
                </FormGroup>
              </Col>
              <Col sm={4}>
                <FormGroup className="tw:mb-0!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Set as Default Plan?</Label>
                  <Input
                    type="select"
                    size="sm"
                    value={form.isDefault ? "true" : "false"}
                    onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.value === "true" }))}
                  >
                    <option value="false">No (Custom Assignment)</option>
                    <option value="true">Yes (Default for New Clients)</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col xs={12}>
                <FormGroup className="tw:mb-0! tw:mt-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Description / Notes</Label>
                  <Input
                    size="sm"
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Brief description of this tier and minimum commitment..."
                  />
                </FormGroup>
              </Col>
            </Row>

            <h6 className="tw:font-bold! border-bottom tw:pb-1.5! tw:mb-2! small tw:uppercase! text-secondary">
              Per-Channel Route Rates Matrix (20 Routes)
            </h6>

            <div className="table-responsive" style={{ maxHeight: 340 }}>
              <Table size="sm" bordered hover className="tw:align-middle! tw:mb-0!" style={{ fontSize: "12px" }}>
                <thead className="table-light sticky-top">
                  <tr>
                    <th>CHANNEL &amp; ROUTE</th>
                    <th style={{ width: 120 }}>MASTER BASE</th>
                    <th style={{ width: 180 }}>CUSTOM PLAN RATE (₹) *</th>
                    <th style={{ width: 120 }}>MARGIN STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {masterCategories.map((cat) => {
                    const currentVal = form.rates[cat.creditKey] !== undefined ? form.rates[cat.creditKey] : "";
                    const baseRate = Number(cat.costPerUnit) || 1;
                    const displayBaseRate = baseRate % 1 === 0 ? baseRate.toFixed(2) : Number(baseRate.toFixed(4));
                    const numVal = Number(currentVal);
                    const isValid = !Number.isNaN(numVal) && (numVal - baseRate) > 0.0000001;
                    const margin = Math.round((numVal - baseRate) * 10000) / 10000;

                    return (
                      <tr key={cat.creditKey} className={!isValid && currentVal !== "" ? "table-danger" : ""}>
                        <td>
                          <div className="tw:font-semibold! text-dark">{cat.name}</div>
                          <div className="text-muted small" style={{ fontSize: "10.5px" }}>
                            <code>{cat.creditKey}</code> &bull; {cat.channel}
                          </div>
                        </td>
                        <td>
                          <span className="badge bg-secondary bg-opacity-25 text-dark tw:font-bold!">
                            ₹{displayBaseRate}
                          </span>
                        </td>
                        <td>
                          <InputGroup size="sm">
                            <span className="inputGroup-text tw:py-0! tw:px-2! bg-light">₹</span>
                            <Input
                              type="number"
                              step="any"
                              min="0"
                              value={currentVal}
                              onChange={(e) => handleRateChange(cat.creditKey, e.target.value)}
                              required
                              className={`tw:font-bold! tw:text-end! ${!isValid ? "is-invalid" : "is-valid"}`}
                            />
                          </InputGroup>
                          {!isValid && currentVal !== "" && (
                            <small className="text-danger tw:block! tw:mt-0.5!" style={{ fontSize: "10px" }}>
                              Must be &gt; ₹{displayBaseRate}
                            </small>
                          )}
                        </td>
                        <td>
                          {isValid ? (
                            <span className="badge bg-success text-white small">
                              <FaArrowUp className="tw:me-0.5!" size={8} /> +₹{margin >= 0.01 ? margin.toFixed(2) : margin}
                            </span>
                          ) : (
                            <span className="badge bg-danger text-white small">
                              Invalid (&le; ₹{displayBaseRate})
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </ModalBody>
          <ModalFooter className="bg-light tw:py-2!">
            <Button color="light" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button color="success" size="sm" type="submit" disabled={actionLoading} className="tw:font-bold! tw:px-4!">
              {actionLoading ? <Spinner size="sm" className="tw:me-1!" /> : <FaCheck className="tw:me-1!" />}
              {editingPlan ? "Update Plan" : "Create Plan"}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>

      {/* ── ASSIGN PLAN TO USER MODAL ── */}
      <Modal isOpen={assignModal} toggle={() => setAssignModal(false)} backdrop="static">
        <Form onSubmit={handleAssignSubmit}>
          <ModalHeader toggle={() => setAssignModal(false)} className="bg-light">
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <FaUserCheck className="text-primary" />
              <span className="tw:font-bold!">Map Credit Pricing Plan to User Account</span>
            </div>
          </ModalHeader>
          <ModalBody className="tw:p-4!">
            <FormGroup className="tw:mb-4!">
              <Label className="small tw:font-semibold! tw:mb-1!">Target Client / Reseller *</Label>
              <Input
                type="select"
                size="sm"
                value={assignForm.userId}
                onChange={(e) => setAssignForm((p) => ({ ...p, userId: e.target.value }))}
                required
              >
                <option value="">-- Select Target Account --</option>
                {targetUsers.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role}) — {u.email}
                  </option>
                ))}
              </Input>
            </FormGroup>

            <FormGroup className="tw:mb-4!">
              <Label className="small tw:font-semibold! tw:mb-1!">Pricing Plan *</Label>
              <Input
                type="select"
                size="sm"
                value={assignForm.creditPlanId}
                onChange={(e) => {
                  const val = e.target.value;
                  setAssignForm((p) => ({
                    ...p,
                    creditPlanId: val,
                    isActive: Boolean(val),
                    isShow: Boolean(val),
                    isUse: Boolean(val),
                  }));
                }}
              >
                <option value="">Default Global Master Pricing (Base Rates)</option>
                {plans.filter((p) => p.isActive).map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.planName} {p.isDefault ? "[Default]" : ""}
                  </option>
                ))}
              </Input>
              <small className="text-muted">
                Select a custom tier for this account, or choose Default Global to use standard rates.
              </small>
            </FormGroup>

            <div className="border tw:rounded-md! tw:p-2.5! bg-light tw:mb-2!">
              <h6 className="tw:font-bold! small tw:mb-2! text-dark">Plan Flags &amp; Behavior:</h6>
              <FormGroup check className="tw:mb-2!">
                <Label check className="small">
                  <Input
                    type="checkbox"
                    checked={assignForm.isActive}
                    onChange={(e) => setAssignForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  <strong>IsActive:</strong> Plan is active for this user account (Default: true)
                </Label>
              </FormGroup>
              <FormGroup check className="tw:mb-2!">
                <Label check className="small">
                  <Input
                    type="checkbox"
                    checked={assignForm.isShow}
                    onChange={(e) => setAssignForm((p) => ({ ...p, isShow: e.target.checked }))}
                  />
                  <strong>IsShow:</strong> Display plan badge &amp; rates on client dashboard (Default: true)
                </Label>
              </FormGroup>
              <FormGroup check className="tw:mb-0!">
                <Label check className="small">
                  <Input
                    type="checkbox"
                    checked={assignForm.isUse}
                    onChange={(e) => setAssignForm((p) => ({ ...p, isUse: e.target.checked }))}
                  />
                  <strong>IsUse:</strong> Automatically use plan rates when calculating credit topup requests (Default: true)
                </Label>
              </FormGroup>
            </div>
          </ModalBody>
          <ModalFooter className="bg-light tw:py-2!">
            <Button color="light" size="sm" onClick={() => setAssignModal(false)}>
              Cancel
            </Button>
            <Button color="primary" size="sm" type="submit" disabled={actionLoading} className="tw:font-bold! tw:px-4!">
              {actionLoading ? <Spinner size="sm" className="tw:me-1!" /> : <FaCheck className="tw:me-1!" />}
              Save Assignment
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </div>
  );
};

export default CreditPlanChartManagement;
