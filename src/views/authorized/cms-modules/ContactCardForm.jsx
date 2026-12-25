import { useEffect, useState } from "react";
import { Container, Row, Col } from "@/components/ui/grid";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormGroup, Label } from "@/components/ui/form";
import { Table } from "@/components/ui/table";
import apiClient from "@apiService";
import Swal from "sweetalert2";
import {
  Building as FaBuilding,
  Landmark as FaUniversity
} from "lucide-react";


const token = sessionStorage.getItem("authToken");
const ContactCardCMS = () => {
  const [cards, setCards] = useState([]);
  const [editId, setEditId] = useState(null);

  const [form, setForm] = useState({
    type: "department",
    title: "",
    subtitle: "",
    badge: "",
    address: "",
    phone: "",
    fax: "",
    email: "",
    color: "primary",
    isActive: true,
  });

  // ================= FETCH =================
  const fetchCards = async () => {
    const res = await apiClient.get('/contact-card/list');
    setCards(res.data.data || []);
  };

  useEffect(() => {
    fetchCards();
  }, []);

  // ================= HANDLE =================
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // ================= SAVE =================
  const save = async () => {
    try {
      await apiClient.post('/contact-card/create', form);

      Swal.fire("Success", "Saved successfully", "success");

      setForm({
        type: "department",
        title: "",
        subtitle: "",
        badge: "",
        address: "",
        phone: "",
        fax: "",
        email: "",
        color: "primary",
        isActive: true,
      });

      setEditId(null);
      fetchCards();
    } catch (err) {
      Swal.fire("Error", err?.response?.data?.message || "Error", "error");
    }
  };

  // ================= EDIT =================
  const handleEdit = (item) => {
    setForm(item);
    setEditId(item._id);
  };

  // ================= DELETE =================
  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      title: "Delete?",
      icon: "warning",
      showCancelButton: true
    });

    if (!confirm.isConfirmed) return;

    await apiClient.delete(`/contact-card/delete/${id}`);

    Swal.fire("Deleted", "Removed", "success");
    fetchCards();
  };

  return (
    <>
      {/* PAGE HEADER */}
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:justify-between! tw:items-center! tw:flex-wrap! tw:gap-2!">
          <div>
            <h3 className="adm-page-title tw:mb-1!">
              Contact Card Management
            </h3>
            <p className="adm-page-subtitle tw:mb-0! text-white">
              Manage contact cards for departments and directorates
            </p>
          </div>
          <Button color="primary" onClick={save}>
            <FaBuilding className="tw:me-1!" />
            {editId ? "Update Card" : "Save Card"}
          </Button>
        </CardHeader>
      </Card>

      <Card className="adm-card tw:shadow-sm! border-0 tw:mb-6!">
        <CardBody>

          {/* ================= FORM ================= */}
          <Card className="border tw:rounded-lg! tw:mb-6! tw:shadow-none!">
            <CardBody className="tw:p-4!">
              <h6 className="tw:font-semibold! tw:mb-4! text-primary">Card Information</h6>
              <Row className="grid-space-4">
                <Col md={3}>
                  <Label className="tw:font-semibold!">Type</Label>
                  <Input type="select" name="type" value={form.type} onChange={handleChange}>
                    <option value="department">Department</option>
                    <option value="directorate">Directorate</option>
                  </Input>
                </Col>

                <Col md={3}>
                  <Label className="tw:font-semibold!">Color</Label>
                  <Input type="select" name="color" value={form.color} onChange={handleChange}>
                    <option value="primary">Blue</option>
                    <option value="success">Green</option>
                  </Input>
                </Col>

                <Col md={6}>
                  <Label className="tw:font-semibold!">Badge</Label>
                  <Input name="badge" value={form.badge} onChange={handleChange} placeholder="e.g. Support Team" />
                </Col>

                <Col md={6}>
                  <Label className="tw:font-semibold!">Title</Label>
                  <Input name="title" value={form.title} onChange={handleChange} placeholder="Card Title" />
                </Col>

                <Col md={6}>
                  <Label className="tw:font-semibold!">Subtitle</Label>
                  <Input name="subtitle" value={form.subtitle} onChange={handleChange} placeholder="Card Subtitle" />
                </Col>

                <Col md={12}>
                  <Label className="tw:font-semibold!">Address</Label>
                  <Input name="address" value={form.address} onChange={handleChange} placeholder="Office Address" />
                </Col>

                <Col md={4}>
                  <Label className="tw:font-semibold!">Phone</Label>
                  <Input name="phone" value={form.phone} onChange={handleChange} placeholder="Phone number" />
                </Col>

                <Col md={4}>
                  <Label className="tw:font-semibold!">Fax</Label>
                  <Input name="fax" value={form.fax} onChange={handleChange} placeholder="Fax number" />
                </Col>

                <Col md={4}>
                  <Label className="tw:font-semibold!">Email</Label>
                  <Input name="email" value={form.email} onChange={handleChange} placeholder="Email address" />
                </Col>

                <Col md={4}>
                  <Label className="tw:font-semibold!">Status</Label>
                  <Input
                    type="select"
                    name="isActive"
                    value={form.isActive}
                    onChange={handleChange}
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </Input>
                </Col>
              </Row>

              <div className="tw:text-end! tw:mt-4!">
                <Button color="success" onClick={save}>
                  {editId ? "Update Card" : "Save Card"}
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* ================= LIST ================= */}
          <Card className="border tw:rounded-lg! tw:mb-6! tw:shadow-none!">
            <CardBody className="tw:p-4!">
              <h6 className="tw:font-semibold! tw:mb-4! text-primary">Card List</h6>
              <div className="table-responsive tw:rounded-lg! border">
                <Table hover className="tw:align-middle! tw:mb-0!">
                  <thead className="table-light">
                    <tr>
                      <th>Title</th>
                      <th>Type</th>
                      <th>Phone</th>
                      <th>Status</th>
                      <th className="tw:text-end!">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cards.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="tw:text-center! text-muted tw:py-6!">
                          No contact cards found.
                        </td>
                      </tr>
                    ) : (
                      cards.map((item) => (
                        <tr key={item._id}>
                          <td className="tw:font-semibold!">{item.title}</td>
                          <td><span className="badge bg-secondary">{item.type}</span></td>
                          <td>{item.phone || "—"}</td>
                          <td>
                            <span
                              className={`badge tw:rounded-full! tw:px-4! tw:py-1! ${item.isActive ? "bg-success" : "bg-danger"
                                }`}
                            >
                              {item.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="tw:text-end!">
                            <Button size="sm" color="warning" className="tw:me-2!" onClick={() => handleEdit(item)}>
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              color="danger"
                              onClick={() => handleDelete(item._id)}
                            >
                              Delete
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>
            </CardBody>
          </Card>

          {/* ================= PREVIEW ================= */}
          {cards.length > 0 && (
            <div className="tw:mt-6!">
              <h6 className="tw:font-semibold! tw:mb-4! text-primary">Live Card Previews</h6>
              <Row className="grid-space-4">
                {cards.map((item) => (
                  <Col md={6} key={item._id}>
                    <Card className="border tw:rounded-lg! tw:shadow-sm! tw:h-full!">
                      <div className={`bg-${item.color}`} style={{ height: 4 }} />
                      <CardBody className="tw:p-4!">
                        <div className="tw:flex! tw:gap-4! tw:items-center! tw:mb-4!">
                          <div className={`bg-${item.color} text-white tw:p-4! tw:rounded-lg!`}>
                            {item.type === "department" ? <FaBuilding size={20} /> : <FaUniversity size={20} />}
                          </div>
                          <div>
                            <h6 className="tw:mb-0! tw:font-bold!">{item.title}</h6>
                            <small className="text-muted">{item.subtitle}</small>
                          </div>
                        </div>
                        <p className="tw:mb-1! small"><b>Address:</b> {item.address || "—"}</p>
                        <p className="tw:mb-1! small"><b>Phone:</b> {item.phone || "—"}</p>
                        <p className="tw:mb-0! small"><b>Email:</b> {item.email || "—"}</p>
                      </CardBody>
                    </Card>
                  </Col>
                ))}
              </Row>
            </div>
          )}

        </CardBody>
      </Card>
    </>
  );
};

export default ContactCardCMS;