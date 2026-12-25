import { useEffect, useState } from "react";
import { Container, Row, Col } from "@/components/ui/grid";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormGroup, Label } from "@/components/ui/form";
import {
  Save as FaSave
} from "lucide-react";
import apiClient, { BASE_HOST } from "@apiService";
import Swal from "sweetalert2";


const HeaderManagement = () => {
  
  const token = sessionStorage.getItem("authToken");
  const [formData, setFormData] = useState({
    phone: "",
    email: "",
    titleEng: "",
    titleHin: "",
    subtitleEng: "",
    subtitleHin: "",
    logo: null,
    emblem: null,
    digitalLogo: null
  });

  const [preview, setPreview] = useState({});

  // ================= LOAD =================
  const fetchData = async () => {
    const res = await apiClient.get('/header/list');
    if (res.data?.data) {
      const data = res.data.data;

      setFormData({
        phone: data.phone || "",
        email: data.email || "",
        titleEng: data.titleEng || "",
        titleHin: data.titleHin || "",
        subtitleEng: data.subtitleEng || "",
        subtitleHin: data.subtitleHin || ""
      });

      setPreview({
        logo: `${BASE_HOST}${data.logo}`,
        emblem: `${BASE_HOST}${data.emblem}`,
        digitalLogo: `${BASE_HOST}${data.digitalLogo}`
      });
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ================= HANDLE =================
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFile = (e, field) => {
    const file = e.target.files[0];

    setFormData({ ...formData, [field]: file });

    setPreview({
      ...preview,
      [field]: URL.createObjectURL(file)
    });
  };

  // ================= SUBMIT =================
  const handleSubmit = async () => {
    const fd = new FormData();

    Object.keys(formData).forEach((key) => {
      if (formData[key]) fd.append(key, formData[key]);
    });

    try {
      await apiClient.post('/header/create', fd, { headers: { 'Content-Type': 'multipart/form-data' } });

      Swal.fire("Success", "Header saved successfully", "success");

      fetchData();
    } catch (err) {
      Swal.fire("Error", err?.response?.data?.msg, "error");
    }
  };

  return (
    <>
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:justify-between! tw:items-center! tw:flex-wrap! tw:gap-2!">
          <div>
            <h4 className="adm-page-title tw:mb-1! tw:font-bold!">
              Header Management
            </h4>
            <p className="adm-page-subtitle tw:mb-0! text-white">
              Manage website header menus and settings
            </p>
          </div>
          <Button color="light" className="text-success" onClick={handleSubmit}>
            <FaSave className="tw:me-2!" />
            Save Header
          </Button>
        </CardHeader>
      </Card>


      {/* CONTACT */}
      <Card className="adm-card tw:shadow-sm! border-0 tw:mb-6!">
        <CardBody>
          <h5 className="text-primary tw:mb-4!">Contact Info</h5>

          <Row>
            <Col md="6">
              <FormGroup>
                <Label>Phone</Label>
                <Input
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </FormGroup>
            </Col>

            <Col md="6">
              <FormGroup>
                <Label>Email</Label>
                <Input
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                />
              </FormGroup>
            </Col>
          </Row>
        </CardBody>
      </Card>

      {/* TITLES */}
      <Card className="adm-card tw:shadow-sm! border-0 tw:mb-6!">
        <CardBody>
          <h5 className="text-primary tw:mb-4!">Titles</h5>

          <Row>
            <Col md="6">
              <Label>Title (English)</Label>
              <Input
                name="titleEng"
                value={formData.titleEng}
                onChange={handleChange}
              />
            </Col>

            <Col md="6">
              <Label>Title (Hindi)</Label>
              <Input
                name="titleHin"
                value={formData.titleHin}
                onChange={handleChange}
              />
            </Col>
          </Row>

          <Row className="tw:mt-4!">
            <Col md="6">
              <Label>Subtitle (English)</Label>
              <Input
                name="subtitleEng"
                value={formData.subtitleEng}
                onChange={handleChange}
              />
            </Col>

            <Col md="6">
              <Label>Subtitle (Hindi)</Label>
              <Input
                name="subtitleHin"
                value={formData.subtitleHin}
                onChange={handleChange}
              />
            </Col>
          </Row>
        </CardBody>
      </Card>

      {/* IMAGES */}
      <Card className="adm-card tw:shadow-sm! border-0 tw:mb-6!">
        <CardBody>
          <h5 className="text-primary tw:mb-4!">Upload Images</h5>

          <Row className="tw:text-center!">
            {["logo", "emblem", "digitalLogo"].map((f, i) => (
              <Col md="4" key={i}>
                <Label className="tw:font-bold!">{f}</Label>

                <Input type="file" onChange={(e) => handleFile(e, f)} />

                {preview[f] && (
                  <div className="tw:mt-2!">
                    <img
                      src={preview[f]}
                      height="80"
                      style={{ borderRadius: "8px" }}
                    />
                  </div>
                )}
              </Col>
            ))}
          </Row>
        </CardBody>
      </Card>


    </>
  );
};

export default HeaderManagement;