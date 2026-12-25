import React, { useEffect, useState, Fragment } from "react";
import apiClient from "@apiService";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { useNavigate } from 'react-router-dom';
import { useLanguage } from "../../../contexts/LanguageContext";
import Swal from "sweetalert2";
import {
  SquarePen as FaEdit,
  Trash as FaTrash,
  Plus as FaPlus,
  ArrowUp as FaArrowUp,
  ArrowDown as FaArrowDown
} from "lucide-react";



const getAuthHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${sessionStorage.getItem("authToken")}`,
});

const MenuManagement = () => {
  /* ================= STATE ================= */
  const [menuItems, setMenuItems] = useState([]);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null); // { type, menuId, submenuId, childId }
  const { isHindi } = useLanguage();
  const [form, setForm] = useState({
    titleEng: "",
    titleHi: "",
    path: "",
    isExternal: false,
    openInNewTab: false,
    order: 0,
    isActive: true,
    parentMenuId: "",
    parentSubmenuId: "",
    isDynamic: false,
    isImportant: false,
  });

  /* ================= FETCH ================= */
  const loadMenus = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/menu/list-all');
      setMenuItems(res.data.data || []);
    } catch (err) {
      console.error("Menu fetch error", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMenus();
  }, []);

  const saveMenuOrder = async (updatedMenus) => {
    try {
      await apiClient.post('/menu/reorder', { menus: updatedMenus });

      // FIX: replaced alert() with the same SweetAlert2 pattern used
      // everywhere else in this component, so feedback is consistent.
      Swal.fire({
        icon: "success",
        title: isHindi ? "मेनू क्रम सहेजा गया" : "Menu order saved",
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error(
        "Order save failed",
        err?.response?.data || err.message
      );
      Swal.fire({
        icon: "error",
        title: isHindi ? "मेनू क्रम सहेजने में विफल" : "Failed to save menu order",
        text: err?.response?.data?.message || err.message,
      });
      loadMenus(); // re-sync with server since the optimistic reorder may not have saved
    }
  };

  const reorderArray = (arr, fromIndex, toIndex) => {
    const updated = [...arr];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);

    // reassign order
    return updated.map((item, idx) => ({
      ...item,
      order: idx + 1,
    }));
  };

  const moveMainMenu = (index, direction) => {
    const newIndex = direction === "UP" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= menuItems.length) return;
    const updated = reorderArray(menuItems, index, newIndex);
    setMenuItems(updated);
    saveMenuOrder(updated); // SAVE
  };

  const moveSubMenu = (parentId, index, direction) => {
    const updatedMenus = menuItems.map((menu) => {
      if (menu._id !== parentId) return menu;
      const newIndex = direction === "UP" ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= menu.submenu.length) return menu;
      return {
        ...menu,
        submenu: reorderArray(menu.submenu, index, newIndex),
      };
    });
    setMenuItems(updatedMenus);
    saveMenuOrder(updatedMenus); // SAVE
  };

  /* ================= MODAL ================= */
  const toggleModal = () => {
    setModal(!modal);
    if (modal) resetForm();
  };

  const resetForm = () => {
    setEditing(null);
    setForm({
      titleEng: "",
      titleHi: "",
      path: "",
      isExternal: false,
      openInNewTab: false,
      order: 0,
      isActive: true,
      parentMenuId: "",
      parentSubmenuId: "",
      isDynamic: false,
      isImportant: false,
    });
  };

  /* ================= FORM ================= */
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue = type === "checkbox" ? checked : value;

    setForm((prev) => {
      // FIX: switching the parent menu must clear whatever submenu was
      // previously selected. Otherwise you can end up submitting a child
      // under a submenu that actually belongs to a different parent menu
      // than the one currently selected.
      if (name === "parentMenuId") {
        return { ...prev, parentMenuId: nextValue, parentSubmenuId: "" };
      }
      return { ...prev, [name]: nextValue };
    });
  };

  /* ================= CREATE ================= */
  const createMenu = async () => {
    await apiClient.post('/menu/create', form);
  };

  /* ================= UPDATE ================= */
  const updateMenu = async () => {
    // FIX: each level now has its own route prefix on the backend
    // (menu-update / submenu-update / submenuchild-update), instead of
    // one shared "/menu/..." path.
    if (editing.type === "MENU") {
      await apiClient.put(`/menu/update/${editing.menuId}`, form);
    }
    if (editing.type === "SUBMENU") {
      await apiClient.put(`/menu/update-submenu/${editing.menuId}/submenu/${editing.submenuId}`, form);
    }
    if (editing.type === "CHILD") {
      await apiClient.put(`/menu/update-submenuchild/${editing.menuId}/submenu/${editing.submenuId}/child/${editing.childId}`, form);
    }
  };

  /* ================= DELETE ================= */
  const deleteMenu = async ({ type, menuId, submenuId, childId }) => {
    const confirmText = isHindi
      ? "क्या आप वाकई इसे डिलीट करना चाहते हैं?"
      : "Are you sure you want to delete this?";

    const successText = isHindi
      ? "सफलतापूर्वक डिलीट किया गया"
      : "Deleted successfully";

    const cancelText = isHindi
      ? "डिलीट प्रक्रिया रद्द कर दी गई"
      : "Delete cancelled";

    const result = await Swal.fire({
      title: isHindi ? "क्या आप सुनिश्चित हैं?" : "Are you sure?",
      text: confirmText,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6c757d",
      confirmButtonText: isHindi ? "हाँ, डिलीट करें" : "Yes, Delete",
      cancelButtonText: isHindi ? "रद्द करें" : "Cancel",
    });

    if (!result.isConfirmed) {
      Swal.fire({
        icon: "info",
        title: cancelText,
        timer: 1500,
        showConfirmButton: false,
      });
      return;
    }
    try {
      if (type === "MENU") {
        await apiClient.delete(`/menu/delete/${menuId}`);
      }

      if (type === "SUBMENU") {
        // FIX: submenu delete now lives under "/submenu/...", not "/menu/...".
        await apiClient.delete(`/menu/delete-submenu/${menuId}/submenu/${submenuId}`);
      }

      if (type === "CHILD") {
        // FIX: child delete now lives under "/submenuchild/...". (Earlier
        // versions of this URL had a duplicate "/api/" segment and later
        // used the wrong prefix — this now matches the actual route.)
        await apiClient.delete(`/menu/delete-submenuchild/${menuId}/submenu/${submenuId}/child/${childId}`);
      }

      Swal.fire({
        icon: "success",
        title: successText,
        timer: 1500,
        showConfirmButton: false,
      });
      loadMenus();
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: isHindi ? "कुछ गलत हो गया" : "Something went wrong",
        text: error?.response?.data?.message || error.message,
      });
    }
  };

  /* ================= EDIT ================= */
  const handleEdit = ({ type, menuId, submenuId, childId, data }) => {
    setEditing({ type, menuId, submenuId, childId });

    setForm({
      titleEng: data.titleEng,
      titleHi: data.titleHi,
      path: data.path,
      isExternal: !!data.isExternal,
      openInNewTab: !!data.openInNewTab,
      order: data.order ?? 0,
      isActive: data.isActive ?? true,
      parentMenuId: menuId || "",
      parentSubmenuId: submenuId || "",
      isDynamic: data.isDynamic || false,
      isImportant: data.isImportant || false,
    });

    setModal(true);
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e) => {
    e.preventDefault();

    // FIX: guard against double-submit while a save is already in flight
    // (e.g. user double-clicking "Save").
    if (saving) return;

    try {
      setSaving(true);
      if (editing) {
        await updateMenu();
        Swal.fire({
          icon: "success",
          title: isHindi
            ? "मेनू सफलतापूर्वक अपडेट किया गया"
            : "Menu updated successfully",
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        await createMenu();
        Swal.fire({
          icon: "success",
          title: isHindi
            ? "मेनू सफलतापूर्वक जोड़ा गया"
            : "Menu added successfully",
          timer: 1500,
          showConfirmButton: false,
        });
      }

      toggleModal();
      loadMenus();
    } catch (err) {
      console.error("Save error", err);
      Swal.fire({
        icon: "error",
        title: isHindi ? "कुछ गलत हो गया" : "Something went wrong",
        text: err?.response?.data?.message || err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  /* ================= TREE RENDER ================= */
  const renderTree = (menuItems) =>
    menuItems.map((menu, index) => (
      <Fragment key={menu._id || `menu-${index}`}>
        {/* MAIN MENU */}
        <tr>
          <td style={{ color: "#000000ff", backgroundColor: "#b5fde9ff", fontWeight: "600", fontSize: "14px", width: "30px" }}>{index + 1}</td>
          <td style={{ color: "#000000ff", backgroundColor: "#b5fde9ff", fontWeight: "600", fontSize: "14px", width: "200px" }}>{menu.titleEng}</td>
          <td style={{ color: "#000000ff", backgroundColor: "#b5fde9ff", fontWeight: "600", fontSize: "14px", width: "200px" }}>{menu.titleHi}</td>
          <td style={{ color: "#000000ff", backgroundColor: "#b5fde9ff", fontWeight: "600", fontSize: "14px", width: "240px" }}>{menu.path}</td>
          <td style={{ color: "#000000ff", backgroundColor: "#b5fde9ff", fontWeight: "600", fontSize: "14px", width: "140px" }}>
            <Badge color="primary">Menu</Badge>
            {!menu.isActive && (
              <Badge color="secondary" className="tw:ms-1!">
                {isHindi ? "निष्क्रिय" : "Inactive"}
              </Badge>
            )}
          </td>
          <td style={{ color: "#000000ff", backgroundColor: "#b5fde9ff", fontWeight: "600", fontSize: "14px", width: "300px" }}>
            <div className="tw:flex! tw:gap-1.5! tw:flex-wrap! tw:items-center!">
              <Button
                size="sm"
                color="light"
                className="adm-icon-btn is-warning"
                data-tt={isHindi ? "संपादित करें" : "Edit Menu"}
                onClick={() =>
                  handleEdit({
                    type: "MENU",
                    menuId: menu._id,
                    data: menu,
                  })
                }
              >
                <FaEdit />
              </Button>
              <Button
                size="sm"
                color="light"
                className="adm-icon-btn is-danger"
                data-tt={isHindi ? "हटाएं" : "Delete Menu"}
                onClick={() =>
                  deleteMenu({
                    type: "MENU",
                    menuId: menu._id,
                  })
                }
              >
                <FaTrash />
              </Button>
              <Button
                size="sm"
                color="light"
                className="adm-icon-btn"
                data-tt={isHindi ? "ऊपर ले जाएं" : "Move Up"}
                disabled={index === 0}
                onClick={() => moveMainMenu(index, "UP")}
              >
                <FaArrowUp size={11} />
              </Button>
              <Button
                size="sm"
                color="light"
                className="adm-icon-btn"
                data-tt={isHindi ? "नीचे ले जाएं" : "Move Down"}
                disabled={index === menuItems.length - 1}
                onClick={() => moveMainMenu(index, "DOWN")}
              >
                <FaArrowDown size={11} />
              </Button>
            </div>

          </td >

        </tr>

        {/* SUBMENU */}
        {menu.submenu?.map((sub, subIndex) => (
          <Fragment key={sub._id || `sub-${subIndex}`}>
            <tr>
              <td style={{ paddingLeft: "30px", color: "green", fontWeight: "500", fontSize: "14px" }}>{subIndex + 1}</td>
              <td style={{ paddingLeft: "50px", color: "green", fontWeight: "500", fontSize: "14px" }}>{sub.titleEng}</td>
              <td style={{ color: "green", fontWeight: "500", fontSize: "14px" }}>{sub.titleHi}</td>

              <td>{sub.path}</td>
              <td>
                <Badge color="info">Submenu</Badge>
                {!sub.isActive && (
                  <Badge color="secondary" className="tw:ms-1!">
                    {isHindi ? "निष्क्रिय" : "Inactive"}
                  </Badge>
                )}
              </td>
              <td>
                <div className="tw:flex! tw:gap-1.5! tw:flex-wrap! tw:items-center!">
                  <Button
                    size="sm"
                    color="light"
                    className="adm-icon-btn is-warning"
                    data-tt={isHindi ? "संपादित करें" : "Edit Submenu"}
                    onClick={() =>
                      handleEdit({
                        type: "SUBMENU",
                        menuId: menu._id,
                        submenuId: sub._id,
                        data: sub,
                      })
                    }
                  >
                    <FaEdit />
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    className="adm-icon-btn is-danger"
                    data-tt={isHindi ? "हटाएं" : "Delete Submenu"}
                    onClick={() =>
                      deleteMenu({
                        type: "SUBMENU",
                        menuId: menu._id,
                        submenuId: sub._id,
                      })
                    }
                  >
                    <FaTrash />
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    className="adm-icon-btn"
                    data-tt={isHindi ? "ऊपर ले जाएं" : "Move Up"}
                    disabled={subIndex === 0}
                    onClick={() => moveSubMenu(menu._id, subIndex, "UP")}
                  >
                    <FaArrowUp size={11} />
                  </Button>
                  <Button
                    size="sm"
                    color="light"
                    className="adm-icon-btn"
                    data-tt={isHindi ? "नीचे ले जाएं" : "Move Down"}
                    disabled={subIndex === sub.submenu.length - 1}
                    onClick={() => moveSubMenu(menu._id, subIndex, "DOWN")}
                  >
                    <FaArrowDown size={11} />
                  </Button>
                </div>
              </td>
            </tr>

            {/* CHILD */}
            {sub.submenu?.map((child, index2) => (
              <tr key={child._id || `child-${index2}`}>
                <td style={{ paddingLeft: 80, color: "green", fontWeight: "500", fontSize: "14px" }}>{index2 + 1}</td>

                <td style={{ paddingLeft: 80, color: "blue", fontWeight: "500" }}>{child.titleEng}</td>
                <td >{child.titleHi}</td>

                <td>{child.path}</td>
                <td>
                  <Badge color="secondary">Child</Badge>
                  {!child.isActive && (
                    <Badge color="secondary" className="tw:ms-1!">
                      {isHindi ? "निष्क्रिय" : "Inactive"}
                    </Badge>
                  )}
                </td>
                <td>
                  <div className="tw:flex! tw:gap-1.5! tw:items-center!">
                    <Button
                      size="sm"
                      color="light"
                      className="adm-icon-btn is-warning"
                      data-tt={isHindi ? "संपादित करें" : "Edit Menu Item"}
                      onClick={() =>
                        handleEdit({
                          type: "CHILD",
                          menuId: menu._id,
                          submenuId: sub._id,
                          childId: child._id,
                          data: child,
                        })
                      }
                    >
                      <FaEdit />
                    </Button>
                    <Button
                      size="sm"
                      color="light"
                      className="adm-icon-btn is-danger"
                      data-tt={isHindi ? "हटाएं" : "Delete Menu Item"}
                      onClick={() =>
                        deleteMenu({
                          type: "CHILD",
                          menuId: menu._id,
                          submenuId: sub._id,
                          childId: child._id,
                        })
                      }
                    >
                      <FaTrash />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Fragment>
        ))}
      </Fragment>
    ));

  /* ================= UI ================= */
  return (
    <Card className="adm-card tw:mb-6!">
      <CardHeader className="adm-card-header tw:flex! tw:justify-between! tw:items-center! tw:flex-wrap! tw:gap-2!">
        <div>
          <h4 className="adm-page-title tw:mb-1!">Menu Management</h4>
          <p className="adm-page-subtitle tw:mb-0! text-white">Manage website navigation structure and menu items</p>
        </div>
        <Button color="light" className="text-success" onClick={toggleModal}>
          <FaPlus className="tw:me-2!" /> Add Menu
        </Button>
      </CardHeader>
      <CardBody>

        <Table bordered hover responsive>
          <thead>
            <tr>
              <th style={{ width: "30px" }}>#</th>
              <th style={{ width: "200px" }}>Title (Eng)</th>
              <th style={{ width: "200px" }}>Title (Hi)</th>
              <th style={{ width: "240px" }}>Path</th>
              <th style={{ width: "140px" }}>Type</th>
              <th style={{ width: "300px" }}>Actions</th>

            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                {/* FIX: table has 6 columns now, colSpan was still "4" */}
                <td colSpan="6">Loading...</td>
              </tr>
            ) : menuItems.length === 0 ? (
              <tr>
                <td colSpan="6" className="tw:text-center! text-muted">
                  {isHindi ? "कोई मेनू नहीं मिला" : "No menus found"}
                </td>
              </tr>
            ) : (
              renderTree(menuItems)
            )}
          </tbody>
        </Table>

        {/* MODAL */}
        <Modal isOpen={modal} toggle={toggleModal} size="lg"  backdrop="static">
          <ModalHeader toggle={toggleModal}>
            {editing ? "Edit Menu" : "Add Menu"}
          </ModalHeader>

          <Form onSubmit={handleSubmit}>
            <ModalBody>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Title (English)</Label>
                    <Input
                      name="titleEng"
                      value={form.titleEng}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>Title (Hindi)</Label>
                    <Input
                      name="titleHi"
                      value={form.titleHi}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Path</Label>
                    <Input
                      name="path"
                      value={form.path}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label>Order</Label>
                    <Input
                      type="number"
                      name="order"
                      value={form.order}
                      onChange={handleChange}
                      min="0"
                    />
                  </FormGroup>
                </Col>
              </Row>
              <Row>
                <Col md={6}>
                  <FormGroup>
                    <Label>Parent Menu (for Submenu)</Label>
                    <Input
                      type="select"
                      name="parentMenuId"
                      value={form.parentMenuId}
                      onChange={handleChange}
                      disabled={editing?.type === "MENU"}
                    >
                      <option value="">None (Main Menu)</option>
                      {menuItems.map((menu, mIndex) => (
                        <option key={menu._id || `menu-opt-${mIndex}`} value={menu._id}>
                          {menu.titleEng}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                {form.parentMenuId && (
                  <>
                    <Col md={6}>
                      <FormGroup>
                        <Label>Parent Submenu (for Child Menu)</Label>
                        <Input
                          type="select"
                          name="parentSubmenuId"
                          value={form.parentSubmenuId}
                          onChange={handleChange}
                          disabled={editing?.type === "MENU" || editing?.type === "SUBMENU"}
                        >
                          <option value="">None (Submenu)</option>

                          {menuItems
                            .find((m) => m._id === form.parentMenuId)
                            ?.submenu?.map((sub, si) => (
                              <option key={sub._id || `sub-opt-${si}`} value={sub._id}>
                                {sub.titleEng}
                              </option>
                            ))}
                        </Input>
                      </FormGroup>
                    </Col>
                  </>

                )}
              </Row>
              <FormGroup check>
                <Input
                  type="checkbox"
                  name="isExternal"
                  checked={form.isExternal}
                  onChange={handleChange}
                />{" "}
                External Link
              </FormGroup>

              <FormGroup check>
                <Input
                  type="checkbox"
                  name="openInNewTab"
                  checked={form.openInNewTab}
                  onChange={handleChange}
                />{" "}
                Open in New Tab
              </FormGroup>

              <FormGroup check>
                <Input
                  type="checkbox"
                  name="isActive"
                  checked={form.isActive}
                  onChange={handleChange}
                />{" "}
                Active
              </FormGroup>
              <FormGroup check>
                <Input
                  type="checkbox"
                  name="isDynamic"
                  checked={form.isDynamic}
                  onChange={handleChange}
                />{" "}
                Dynamic
              </FormGroup>
              <FormGroup check>
                <Input
                  type="checkbox"
                  name="isImportant"
                  checked={form.isImportant}
                  onChange={handleChange}
                />{" "}
                Important
              </FormGroup>
            </ModalBody>

            <ModalFooter>
              <Button color="primary" type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save"}
              </Button>
              <Button color="secondary" onClick={toggleModal} disabled={saving}>
                Cancel
              </Button>
            </ModalFooter>
          </Form>
        </Modal>
      </CardBody>
    </Card>
  );
};

export default MenuManagement;