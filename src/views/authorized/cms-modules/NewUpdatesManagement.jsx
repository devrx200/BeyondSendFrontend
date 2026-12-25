import { Megaphone as MegaphoneGlyph } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Col, Row } from "@/components/ui/grid";
import { Pagination, PaginationItem, PaginationLink, Nav, NavItem, NavLink, TabContent, TabPane } from "@/components/ui/navigation";
import {
  Plus as FaPlus,
  SquarePen as FaEdit,
  Trash as FaTrash,
  Save as FaSave,
  X as FaTimes,
  Megaphone as FaBullhorn,
  List as FaList,
  CirclePlus as FaPlusCircle,
  ArrowLeft as FaArrowLeft
} from "lucide-react";
import Swal from "sweetalert2";
import apiClient from "@apiService";

const NewUpdates = () => {
  
  const token = sessionStorage.getItem("authToken");
  const [list, setList] = useState([]);
  
  // Use consistent keys for sessionStorage
  const [activeTab, setActiveTab] = useState(() => {
    return sessionStorage.getItem("newUpdateActiveTab") || "1";
  });
  
  const [editingId, setEditingId] = useState(() => {
    const saved = sessionStorage.getItem("newUpdateEditingId");
    return saved ? JSON.parse(saved) : null;
  });
  
  const initialState = {
    titleEng: "",
    titleHin: "",
    link: "",
    isExternal: false,
    openInNewTab: false,
    displayOrder: "",
    isActive: false,
  };
  
  const [formData, setFormData] = useState(() => {
    const saved = sessionStorage.getItem("newUpdateFormData");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed;
      } catch {
        return initialState;
      }
    }
    return initialState;
  });
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;

  const currentData = list.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(list.length / itemsPerPage);

  /* ================= LOAD LIST ================= */
  const loadNotices = async () => {
    try {
      const res = await apiClient.get('/notice-ticker/list-all');
      setList(res.data?.data || res.data || []);
    } catch (err) {
      Swal.fire("Error", err.response?.data?.message || "Failed to load notices", "error");
    }
  };

  useEffect(() => {
    loadNotices();
  }, []);

  // Save active tab to sessionStorage whenever it changes
  useEffect(() => {
    sessionStorage.setItem("newUpdateActiveTab", activeTab);
  }, [activeTab]);

  // Save editing ID to sessionStorage
  useEffect(() => {
    if (editingId) {
      sessionStorage.setItem("newUpdateEditingId", JSON.stringify(editingId));
    } else {
      sessionStorage.removeItem("newUpdateEditingId");
    }
  }, [editingId]);

  // Save form data to sessionStorage whenever it changes
  useEffect(() => {
    const hasData = formData.titleEng || formData.titleHin || formData.link || 
                    formData.displayOrder;
    
    if (hasData || editingId) {
      sessionStorage.setItem("newUpdateFormData", JSON.stringify(formData));
    } else {
      sessionStorage.removeItem("newUpdateFormData");
    }
  }, [formData, editingId]);

  /* ================= RESET FORM ================= */
  const resetForm = () => {
    setEditingId(null);
    setFormData({
      titleEng: "",
      titleHin: "",
      link: "",
      isExternal: false,
      openInNewTab: false,
      displayOrder: "",
      isActive: false,
    });
    sessionStorage.removeItem("newUpdateEditingId");
    sessionStorage.removeItem("newUpdateFormData");
  };

  /* ================= EDIT ================= */
  const handleEdit = (item) => {
    setEditingId(item._id);
    setFormData({
      titleEng: item.titleEng,
      titleHin: item.titleHin || "",
      link: item.link,
      isExternal: item.isExternal,
      openInNewTab: item.openInNewTab,
      displayOrder: item.displayOrder,
      isActive: item.isActive ? true : false
    });
    setActiveTab("2");
  };

  /* ================= DELETE (SOFT) ================= */
  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      title: "Delete Notice?",
      text: "This notice will be hidden from the website",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      confirmButtonText: "Yes, Delete"
    });

    if (!confirm.isConfirmed) return;

    try {
      const res = await apiClient.delete(`/notice-ticker/delete/${id}`);
      Swal.fire("Success", res.data?.message || "Deleted", "success");
      loadNotices();
    } catch (err) {
      Swal.fire("Error", err.response?.data?.message || "Failed", "error");
    }
  };

  const isNoticeNew = (createdAt) => {
    const createdDate = new Date(createdAt);
    const today = new Date();
    const diffDays = Math.floor((today - createdDate) / (1000 * 60 * 60 * 24));
    return diffDays < 7;
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.titleEng || !formData.link) {
      Swal.fire("Required", "Title (English) and Link are required", "warning");
      return;
    }

    try {
      let res;

      if (editingId) {
        res = await apiClient.put(`/notice-ticker/update/${editingId}`, formData);
      } else {
        res = await apiClient.post('/notice-ticker/create', formData);
      }

      Swal.fire({
        icon: "success",
        title: "Success",
        text: res.data.message,
        timer: 2000,
        showConfirmButton: false,
      });

      loadNotices();
      resetForm();
      setActiveTab("1");
    } catch (err) {
      Swal.fire("Error", err.response?.data?.message || "Operation failed", "error");
    }
  };

  /* ================= BACK TO LIST ================= */
  const goBackToList = () => {
    resetForm();
    setActiveTab("1");
  };

  /* ================= ADD NEW NOTICE ================= */
  const handleAddNew = () => {
    resetForm();
    setActiveTab("2");
  };

  /* ================= HANDLE TAB CHANGE ================= */
  const handleTabChange = (tab) => {
    if (tab === "1") {
      resetForm();
    } else if (tab === "2" && !editingId) {
      resetForm();
    }
    setActiveTab(tab);
  };

  /* ================= UI ================= */
  return (
    <Card>
      {/* HEADER */}
      <CardHeader className="bg-adm-dark text-white tw:p-4! tw:min-[768px]:p-6!">
        <div className="tw:flex! tw:justify-between! tw:items-center! tw:flex-wrap! tw:gap-4!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="tw:rounded-lg! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-10 text-white tw:p-2.5! fs-5 tw:shrink-0!">
              <FaBullhorn />
            </div>
            <div>
              <h4 className="tw:mb-0! text-white tw:font-bold! tw:flex! tw:items-center! tw:gap-2!">
                <span>Notice Ticker Management</span>
              </h4>
              <small className="text-white-50">
                New Update Slider & Announcements on Home Page
              </small>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Badge
              pill
              className="bg-white bg-opacity-10 text-white tw:px-4! tw:py-2! tw:font-semibold!"
            >
              Total: {list.length}
            </Badge>
            {activeTab === "1" && (
              <Button
                color="primary"
                onClick={handleAddNew}
                className="tw:flex! tw:items-center! tw:gap-1.5! tw:shadow-sm!"
              >
                <FaPlus size={11} />
                <span>Add Notice</span>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {/* TABS */}
      <Nav tabs className="tw:px-4! tw:pt-4!">
        <NavItem>
          <NavLink
            active={activeTab === "1"}
            onClick={() => handleTabChange("1")}
            style={{ cursor: "pointer" }}
          >
            <FaList className="tw:me-2!" />
            List View
          </NavLink>
        </NavItem>
        <NavItem>
          <NavLink
            active={activeTab === "2"}
            onClick={() => handleTabChange("2")}
            style={{ cursor: "pointer" }}
          >
            <FaPlusCircle className="tw:me-2!" />
            {editingId ? "Edit Notice" : "Add Notice"}
          </NavLink>
        </NavItem>
      </Nav>

      <TabContent activeTab={activeTab}>
        {/* TAB 1 - LIST VIEW */}
        <TabPane tabId="1">
          <CardBody>
            <div className="table-responsive">
              <Table responsive hover className="tw:align-middle! tw:mb-0!">
                <thead className="bg-light border-bottom border-2">
                  <tr>
                    <th className="tw:py-4! tw:px-4! text-secondary-emphasis small tw:font-semibold!">S.No</th>
                    <th className="tw:py-4! text-secondary-emphasis small tw:font-semibold!">Title</th>
                    <th className="tw:py-4! tw:text-center! text-secondary-emphasis small tw:font-semibold!">Order</th>
                    <th className="tw:py-4! tw:text-center! text-secondary-emphasis small tw:font-semibold!">Type</th>
                    <th className="tw:py-4! tw:text-center! text-secondary-emphasis small tw:font-semibold!">Status</th>
                    <th className="tw:py-4! tw:text-center! text-secondary-emphasis small tw:font-semibold!">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {currentData.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="tw:text-center! tw:py-12!">
                        <div className="tw:py-6! text-muted">
                          <span className="display-4 tw:block! tw:mb-4!"><MegaphoneGlyph size="1em" /></span>
                          <p className="tw:mb-0!">No notices found</p>
                          <Button
                            color="primary"
                            className="tw:mt-4!"
                            onClick={handleAddNew}
                          >
                            <FaPlus className="tw:me-2!" />
                            Add Your First Notice
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    currentData.map((n, i) => (
                      <tr key={n._id} className="border-bottom">
                        <td className="tw:py-4! tw:px-4! tw:align-middle!">
                          <strong>{indexOfFirstItem + i + 1}</strong>
                        </td>

                        <td className="tw:py-4! tw:align-middle!">
                          <div className="tw:truncate! tw:font-semibold!" style={{ maxWidth: "400px" }}>
                            {n.titleEng}
                          </div>
                          {n.titleHin && (
                            <div className="tw:truncate! text-muted small tw:mt-1!" style={{ maxWidth: "400px" }}>
                              {n.titleHin}
                            </div>
                          )}
                        </td>

                        <td className="tw:py-4! tw:align-middle! tw:text-center!">
                          <span className="badge bg-warning-subtle text-warning-emphasis tw:rounded-full! tw:px-4! tw:py-2! tw:font-bold! border border-warning">
                            {n.displayOrder || 'N/A'}
                          </span>
                        </td>

                        <td className="tw:py-4! tw:align-middle! tw:text-center!">
                          {isNoticeNew(n.createdAt) ? (
                            <span className="badge bg-primary tw:rounded-full! tw:px-4! tw:py-2! tw:font-bold! tw:shadow-sm!">
                              NEW
                            </span>
                          ) : (
                            <span className="badge bg-secondary tw:rounded-full! tw:px-4! tw:py-2! tw:font-bold!">
                              OLD
                            </span>
                          )}
                        </td>

                        <td className="tw:text-center! tw:align-middle!">
                          <span
                            className={`badge tw:rounded-full! tw:px-4! tw:py-2! tw:font-semibold! small ${n.isActive
                                ? "bg-success-subtle text-success border border-success-subtle"
                                : "bg-secondary-subtle text-secondary border border-secondary-subtle"
                              }`}
                          >
                            {n.isActive ? "ACTIVE" : "INACTIVE"}
                          </span>
                        </td>

                        <td className="tw:py-2.5! tw:align-middle! tw:text-center! tw:whitespace-nowrap!">
                          <div className="tw:inline-flex! tw:gap-1.5! tw:items-center! tw:justify-center!">
                            <Button
                              color="light"
                              size="sm"
                              className="adm-icon-btn is-warning"
                              onClick={() => handleEdit(n)}
                              data-tt="Edit Update"
                            >
                              <FaEdit size={13} />
                            </Button>

                            <Button
                              color="light"
                              size="sm"
                              className="adm-icon-btn is-danger"
                              onClick={() => handleDelete(n._id)}
                              data-tt="Delete Update"
                            >
                              <FaTrash size={12} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </div>

            {list.length > 0 && (
              <div className="tw:flex! tw:justify-between! tw:items-center! tw:mt-4! tw:flex-wrap!">
                <div className="text-muted small">
                  Showing {indexOfFirstItem + 1} -
                  {Math.min(indexOfLastItem, list.length)} of {list.length}
                </div>

                <Pagination>
                  <PaginationItem disabled={currentPage === 1}>
                    <PaginationLink
                      previous
                      onClick={() => setCurrentPage((p) => p - 1)}
                    />
                  </PaginationItem>

                  {[...Array(totalPages)].map((_, index) => (
                    <PaginationItem
                      key={index}
                      active={currentPage === index + 1}
                    >
                      <PaginationLink
                        onClick={() => setCurrentPage(index + 1)}
                      >
                        {index + 1}
                      </PaginationLink>
                    </PaginationItem>
                  ))}

                  <PaginationItem disabled={currentPage === totalPages}>
                    <PaginationLink
                      next
                      onClick={() => setCurrentPage((p) => p + 1)}
                    />
                  </PaginationItem>
                </Pagination>
              </div>
            )}
          </CardBody>
        </TabPane>

        {/* TAB 2 - FORM VIEW */}
        <TabPane tabId="2">
          <CardBody>
            {/* Back to List Button */}
            <div className="tw:mb-6! tw:flex! tw:justify-between! tw:items-center!">
              <Button
                color="link"
                onClick={goBackToList}
                className="tw:no-underline! tw:p-0!"
                style={{ fontWeight: 500 }}
              >
                <FaArrowLeft className="tw:me-2!" />
                Back to List
              </Button>
              {editingId && (
                <Button
                  color="primary"
                  size="sm"
                  onClick={handleAddNew}
                >
                  <FaPlus className="tw:me-1!" />
                  Add New
                </Button>
              )}
            </div>

            <Form onSubmit={handleSubmit}>
              <div className="tw:p-6!">
                <h5 className="tw:mb-6!">
                  {editingId ? "Edit Notice" : "Add New Notice"}
                </h5>

                {/* Title Section */}
                <div className="tw:mb-6!">
                  <Row>
                    <Col md={6}>
                      <FormGroup className="tw:mb-4!">
                        <Label className="tw:font-semibold! tw:mb-2!">
                          Title (English) <span className="text-danger">*</span>
                        </Label>
                        <Input
                          type="text"
                          placeholder="Enter English title"
                          value={formData.titleEng}
                          onChange={e => setFormData({ ...formData, titleEng: e.target.value })}
                          required
                          className="border-2 tw:rounded-lg! tw:py-2!"
                          style={{ borderColor: "#e2e8f0" }}
                        />
                        <small className="text-muted">English title will be displayed on website</small>
                      </FormGroup>
                    </Col>
                    <Col md={6}>
                      <FormGroup className="tw:mb-4!">
                        <Label className="tw:font-semibold! tw:mb-2!">
                          Title (Hindi) <span className="text-muted">(Optional)</span>
                        </Label>
                        <Input
                          type="text"
                          placeholder="हिंदी शीर्षक दर्ज करें"
                          value={formData.titleHin}
                          onChange={e => setFormData({ ...formData, titleHin: e.target.value })}
                          className="border-2 tw:rounded-lg! tw:py-2!"
                          style={{ borderColor: "#e2e8f0" }}
                        />
                        <small className="text-muted">Hindi title for bilingual support</small>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>

                {/* Link Section */}
                <div className="tw:mb-6!">
                  <Row>
                    <Col md={6}>
                      <FormGroup className="tw:mb-4!">
                        <Label className="tw:font-semibold! tw:mb-2!">
                          Link URL <span className="text-danger">*</span>
                        </Label>
                        <Input
                          type="url"
                          placeholder="https://example.com"
                          value={formData.link}
                          onChange={e => setFormData({ ...formData, link: e.target.value })}
                          required
                          className="border-2 tw:rounded-lg! tw:py-2!"
                          style={{ borderColor: "#e2e8f0" }}
                        />
                        <small className="text-muted">Enter full URL including https://</small>
                      </FormGroup>
                    </Col>
                    <Col md={6}>
                      <FormGroup className="tw:mb-4!">
                        <Label className="tw:font-semibold! tw:mb-2!">
                          Display Order
                        </Label>
                        <Input
                          type="number"
                          placeholder="Enter display order"
                          value={formData.displayOrder}
                          onChange={e => setFormData({ ...formData, displayOrder: e.target.value })}
                          className="border-2 tw:rounded-lg! tw:py-2!"
                          style={{ borderColor: "#e2e8f0" }}
                        />
                        <small className="text-muted">Lower numbers appear first</small>
                      </FormGroup>
                    </Col>
                  </Row>
                  <Row>
                    {/* External Link Radio Buttons */}
                    <Col md={6}>
                      <div className="tw:mb-4!">
                        <Label className="tw:font-semibold! tw:mb-2! tw:block!">External Link</Label>
                        <div className="tw:flex! tw:gap-6!">
                          <FormGroup check className="tw:me-6!">
                            <Label check className="tw:flex! tw:items-center! tw:gap-2! tw:cursor-pointer!">
                              <Input
                                type="radio"
                                name="isExternal"
                                checked={formData.isExternal === false}
                                onChange={() =>
                                  setFormData({
                                    ...formData,
                                    isExternal: false,
                                    openInNewTab: false
                                  })
                                }
                                className="form-check-input"
                              />
                              <span className="badge bg-light text-dark tw:px-4! tw:py-2! tw:rounded-full!">
                                No
                              </span>
                            </Label>
                          </FormGroup>
                          <FormGroup check>
                            <Label check className="tw:flex! tw:items-center! tw:gap-2! tw:cursor-pointer!">
                              <Input
                                type="radio"
                                name="isExternal"
                                checked={formData.isExternal === true}
                                onChange={() =>
                                  setFormData({
                                    ...formData,
                                    isExternal: true,
                                  })
                                }
                                className="form-check-input"
                              />
                              <span className="badge bg-primary tw:px-4! tw:py-2! tw:rounded-full!">
                                Yes
                              </span>
                            </Label>
                          </FormGroup>
                        </div>
                      </div>
                    </Col>

                    {/* Open in New Tab - Only shows when External Link is Yes */}
                    {formData.isExternal && (
                      <Col md={6}>
                        <div className="tw:mb-4!">
                          <Label className="tw:font-semibold! tw:mb-2! tw:block!">Open in New Tab</Label>
                          <div className="tw:flex! tw:gap-6!">
                            <FormGroup check className="tw:me-6!">
                              <Label check className="tw:flex! tw:items-center! tw:gap-2! tw:cursor-pointer!">
                                <Input
                                  type="radio"
                                  name="openInNewTab"
                                  checked={formData.openInNewTab === false}
                                  onChange={() =>
                                    setFormData({
                                      ...formData,
                                      openInNewTab: false
                                    })
                                  }
                                  className="form-check-input"
                                />
                                <span className="badge bg-secondary tw:px-4! tw:py-2! tw:rounded-full!">
                                  No
                                </span>
                              </Label>
                            </FormGroup>
                            <FormGroup check>
                              <Label check className="tw:flex! tw:items-center! tw:gap-2! tw:cursor-pointer!">
                                <Input
                                  type="radio"
                                  name="openInNewTab"
                                  checked={formData.openInNewTab === true}
                                  onChange={() =>
                                    setFormData({
                                      ...formData,
                                      openInNewTab: true
                                    })
                                  }
                                  className="form-check-input"
                                />
                                <span className="badge bg-info tw:px-4! tw:py-2! tw:rounded-full! text-white">
                                  Yes
                                </span>
                              </Label>
                            </FormGroup>
                          </div>
                        </div>
                      </Col>
                    )}
                    <Col md={6}>
                      <FormGroup className="tw:mb-4!">
                        <Label className="tw:font-semibold! tw:mb-2! tw:block!">Status</Label>
                        <div className="tw:flex! tw:gap-6!">
                          <FormGroup check className="tw:me-6!">
                            <Label check className="tw:flex! tw:items-center! tw:gap-2! tw:cursor-pointer!">
                              <Input
                                type="radio"
                                name="isActive"
                                checked={formData.isActive === true}
                                onChange={() =>
                                  setFormData({
                                    ...formData,
                                    isActive: true
                                  })
                                }
                                className="form-check-input"
                              />
                              <span className="badge bg-success tw:px-4! tw:py-2! tw:rounded-full!">
                                Active
                              </span>
                            </Label>
                          </FormGroup>
                          <FormGroup check>
                            <Label check className="tw:flex! tw:items-center! tw:gap-2! tw:cursor-pointer!">
                              <Input
                                type="radio"
                                name="isActive"
                                checked={formData.isActive === false}
                                onChange={() =>
                                  setFormData({
                                    ...formData,
                                    isActive: false
                                  })
                                }
                                className="form-check-input"
                              />
                              <span className="badge bg-danger tw:px-4! tw:py-2! tw:rounded-full!">
                                Inactive
                              </span>
                            </Label>
                          </FormGroup>
                        </div>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>

                {/* Form Actions */}
                <div className="tw:flex! tw:justify-end! tw:gap-4! tw:mt-6! tw:pt-4! border-top">
                  <Button color="secondary" onClick={goBackToList}>
                    <FaTimes className="tw:me-2!" />
                    Cancel
                  </Button>
                  <Button color="primary" type="submit">
                    <FaSave className="tw:me-2!" />
                    {editingId ? "Update Notice" : "Save Notice"}
                  </Button>
                </div>
              </div>
            </Form>
          </CardBody>
        </TabPane>
      </TabContent>
    </Card>
  );
};

export default NewUpdates;