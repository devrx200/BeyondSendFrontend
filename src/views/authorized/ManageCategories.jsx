import { useEffect, useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Spinner } from "@/components/ui/feedback";
import { Row, Col } from "@/components/ui/grid";
import { Badge } from "@/components/ui/badge";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import apiClient from "@apiService";
import {
  Plus as FaPlus,
  List as FaList,
  SquarePen as FaEdit,
  Trash as FaTrash
} from "lucide-react";
import { useToast, ToastContainer, wpSwal } from "../../utilities/WPToast";
import { PageLoader } from "@/components";

const getToken = () => {
  const raw = sessionStorage.getItem("authToken");
  if (!raw) return "";
  try {
    const p = JSON.parse(raw);
    return p?.token || p?.access || raw;
  } catch {
    return raw;
  }
};

const ManageCategories = () => {
  
  const { toasts, toast } = useToast();

  /* ---------- CREATE ---------- */
  const [categoryNameEn, setCategoryNameEn] = useState("");
  const [categoryNameHi, setCategoryNameHi] = useState("");
  const [btnLoading, setBtnLoading] = useState(false);

  /* ---------- LIST ---------- */
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);

  /* ---------- EDIT ---------- */
  const [editModal, setEditModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editEn, setEditEn] = useState("");
  const [editHi, setEditHi] = useState("");
  const [editStatus, setEditStatus] = useState(true);
  const [updateLoading, setUpdateLoading] = useState(false);

  /* ---------- FETCH ---------- */
  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/category/list');
      setCategories(res.data.data || []);
    } catch {
      toast.error("Failed to fetch categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  /* ---------- CREATE ---------- */
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!categoryNameEn || !categoryNameHi) {
      toast.warning("Both English & Hindi names are required");
      return;
    }

    try {
      setBtnLoading(true);
      const res = await apiClient.post('/category/create', {
        categoryNameEn,
        categoryNameHi,
      });

      toast.success(res.data.message || "Category created successfully");
      setCategoryNameEn("");
      setCategoryNameHi("");
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || "Create failed");
    } finally {
      setBtnLoading(false);
    }
  };

  /* ---------- OPEN EDIT ---------- */
  const openEditModal = (cat) => {
    setEditId(cat._id);
    setEditEn(cat.categoryNameEn);
    setEditHi(cat.categoryNameHi);
    setEditStatus(cat.isActive);
    setEditModal(true);
  };

  /* ---------- UPDATE ---------- */
  const handleUpdate = async () => {
    if (!editEn || !editHi) {
      toast.warning("Both fields are required");
      return;
    }

    try {
      setUpdateLoading(true);
      const res = await apiClient.put(
        `/category/update/${editId}`,
        {
          categoryNameEn: editEn,
          categoryNameHi: editHi,
          isActive: editStatus
        }
      );

      toast.success(res.data.message || "Category updated successfully");
      setEditModal(false);
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setUpdateLoading(false);
    }
  };

  /* ---------- DELETE ---------- */
  const handleDelete = async (id) => {
    const isConfirmed = await wpSwal.confirm("Are you sure?", "This will permanently delete the category.");

    if (!isConfirmed) return;

    try {
      const res = await apiClient.delete(`/category/delete/${id}`);
      toast.success(res.data.message || "Category deleted");
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || "Delete failed");
    }
  };

  /* ---------- UI ---------- */
  return (
    <>
      <ToastContainer toasts={toasts} onRemove={toast.remove} />
      
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:justify-between! tw:items-center! tw:flex-wrap! tw:gap-2!">
          <div>
            <h3 className="adm-page-title tw:mb-1!"><FaList className="tw:me-2!" /> Categories Management</h3>
            <p className="adm-page-subtitle tw:mb-0! text-white">Manage page categories & translations for rich content</p>
          </div>
        </CardHeader>
      </Card>

      <Row>
        {/* ADD CATEGORY */}
        <Col md={4}>
          <Card className="wp-card">
            <CardHeader className="bg-primary text-white font-weight-bold">
              <FaPlus className="tw:me-2!" /> Add Category
            </CardHeader>
            <CardBody className="tw:p-4!">
              <Form onSubmit={handleSubmit}>
                <FormGroup>
                  <Label className="tw:font-semibold!">Category Name (English)</Label>
                  <Input value={categoryNameEn} onChange={e => setCategoryNameEn(e.target.value)} placeholder="e.g. Schemes" />
                </FormGroup>
                <FormGroup>
                  <Label className="tw:font-semibold!">Category Name (Hindi)</Label>
                  <Input value={categoryNameHi} onChange={e => setCategoryNameHi(e.target.value)} placeholder="जैसे: योजनाएं" />
                </FormGroup>
                <Button block color="primary" disabled={btnLoading} className="tw:mt-4!">
                  {btnLoading ? <Spinner size="sm" /> : "Create Category"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>

        {/* CATEGORY LIST */}
        <Col md={8}>
          <Card className="wp-card">
            <CardHeader className="bg-dark text-white font-weight-bold">
              <FaList className="tw:me-2!" /> Category List
            </CardHeader>
            <CardBody className="tw:p-0!">
              {loading ? (
                <PageLoader inline={true} />
              ) : (
                <Table bordered hover responsive className="tw:mb-0! wp-table">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: "50px" }}>#</th>
                      <th>English Name</th>
                      <th>Hindi Name</th>
                      <th style={{ width: "100px" }}>Status</th>
                      <th style={{ width: "120px" }}>Created</th>
                      <th style={{ width: "100px" }} className="tw:text-end!">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.length ? categories.map((cat, i) => (
                      <tr key={cat._id}>
                        <td>{i + 1}</td>
                        <td className="tw:font-medium!">{cat.categoryNameEn}</td>
                        <td>{cat.categoryNameHi}</td>
                        <td>
                          <Badge color={cat.isActive ? "success" : "danger"} className="tw:px-2! tw:py-1!">
                            {cat.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td>{new Date(cat.createdAt).toLocaleDateString()}</td>
                        <td className="tw:text-end!">
                          <Button size="sm" color="warning" className="tw:me-1!" onClick={() => openEditModal(cat)}>
                            <FaEdit />
                          </Button>
                          <Button size="sm" color="danger" onClick={() => handleDelete(cat._id)}>
                            <FaTrash />
                          </Button>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="6" className="tw:text-center! tw:py-6! text-muted">No Categories Found</td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* EDIT MODAL */}
      <Modal isOpen={editModal} toggle={() => setEditModal(false)}>
        <ModalHeader toggle={() => setEditModal(false)}>Edit Category</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label className="tw:font-semibold!">Category Name (English)</Label>
            <Input value={editEn} onChange={e => setEditEn(e.target.value)} />
          </FormGroup>
          <FormGroup>
            <Label className="tw:font-semibold!">Category Name (Hindi)</Label>
            <Input value={editHi} onChange={e => setEditHi(e.target.value)} />
          </FormGroup>
          <FormGroup>
            <Label className="tw:font-semibold!">Status</Label>
            <Input
              type="select"
              value={editStatus}
              onChange={e => setEditStatus(e.target.value === "true")}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Input>
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" onClick={() => setEditModal(false)}>Cancel</Button>
          <Button color="primary" onClick={handleUpdate} disabled={updateLoading}>
            {updateLoading ? <Spinner size="sm" /> : "Update"}
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
};

export default ManageCategories;
