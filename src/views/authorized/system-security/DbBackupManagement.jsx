import { useEffect, useState } from "react";
import { Row, Col, Container } from "@/components/ui/grid";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/feedback";
import { Table } from "@/components/ui/table";
import {
  CirclePlay as FaPlayCircle,
  Download as FaDownload,
  ChevronLeft as FaChevronLeft,
  ChevronRight as FaChevronRight,
  FolderOpen as FaFolderOpen,
  Database as FaDatabase,
  HardDrive as FaHdd
} from "lucide-react";
import apiClient from "@apiService";
import Swal from "sweetalert2";
import { PageLoader } from "@/components";
import { useLanguage } from "../../../contexts/LanguageContext";


const ITEMS_PER_PAGE = 6;

const DbBackupManagement = () => {
  const { isHindi } = useLanguage();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const t = (en, hi) => (isHindi ? hi : en);

  const getAuthConfig = () => {
    const token = sessionStorage.getItem("authToken");
    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  const fetchBackups = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/backup/list');
      setData(res?.data?.backups || []);
    } catch (err) {
      console.error("Error fetching backup list:", err);
      Swal.fire({
        icon: "error",
        title: t("Oops...", "त्रुटि..."),
        text: t("Failed to load backups.", "बैकअप सूची लोड करने में विफल।"),
        confirmButtonColor: "#3085d6"
      });
    } finally {
      setLoading(false);
    }
  };

  const runLiveBackup = async () => {
    const confirmResult = await Swal.fire({
      title: t("Run Live Backup?", "लाइव बैकअप चलाएं?"),
      text: t("This action will generate a new snapshot of the database.", "यह क्रिया डेटाबेस का एक नया स्नैपशॉट तैयार करेगी।"),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#28a745",
      cancelButtonColor: "#dc3545",
      confirmButtonText: t("Yes, start backup", "हां, बैकअप शुरू करें"),
      cancelButtonText: t("Cancel", "रद्द करें"),
      background: "#fff"
    });

    if (!confirmResult.isConfirmed) return;

    try {
      setActionLoading(true);

      // 1. Loading layout
      Swal.fire({
        title: t("Executing Live Backup...", "लाइव बैकअप निष्पादित किया जा रहा है..."),
        html: `
          <div class="tw:flex! tw:items-center! tw:justify-center! tw:my-6! tw:gap-4!">
            <div class="tw:p-4! bg-light tw:rounded-lg! border">
              <span class="fs-4 text-primary tw:font-bold!">SRV</span>
            </div>
            
            <div class="tw:flex! tw:items-center! tw:gap-1! tw:mx-2!">
              <div class="spinner-grow spinner-grow-sm text-success" style="animation-delay: 0s" role="status"></div>
              <div class="spinner-grow spinner-grow-sm text-success" style="animation-delay: 0.2s" role="status"></div>
              <div class="spinner-grow spinner-grow-sm text-success" style="animation-delay: 0.4s" role="status"></div>
            </div>
            
            <div class="tw:p-4! bg-success bg-opacity-10 tw:rounded-lg! border border-success">
              <span class="fs-4 text-success tw:font-bold!">DB</span>
            </div>
          </div>
          <p class="text-muted small tw:mb-0!">
            ${t("Connecting to cloud server and capturing active data snapshots.", "क्लाउड सर्वर से कनेक्ट किया जा रहा है और सक्रिय डेटा स्नैपशॉट लिया जा रहा है।")}
          </p>
        `,
        allowOutsideClick: false,
        showConfirmButton: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      // 2. Parallel API processing combined with a deliberate 1500ms transition 
      const [res] = await Promise.all([
        apiClient.post('/backup/run', {}),
        new Promise((resolve) => setTimeout(resolve, 1500))
      ]);

      if (res.data?.success) {
        Swal.fire({
          icon: "success",
          title: t("Success!", "सफलता!"),
          text: t("Database backup completed successfully!", "डेटाबेस बैकअप सफलतापूर्वक पूरा हुआ!"),
          confirmButtonColor: "#28a745"
        });
        await fetchBackups();
      }
    } catch (err) {
      console.error("Error executing live backup:", err);
      Swal.fire({
        icon: "error",
        title: t("Backup Failed", "बैकअप विफल रहा"),
        text: t("The database backup process encountered an error.", "डेटाबेस बैकअप प्रक्रिया में एक त्रुटि हुई।"),
        confirmButtonColor: "#3085d6"
      });
    } finally {
      setActionLoading(false);
    }
  };

  const downloadBackupFile = async (folderName) => {
    const confirmResult = await Swal.fire({
      title: t("Download Archive?", "पुरालेख डाउनलोड करें?"),
      text: t(`Are you sure you want to download backup: ${folderName}?`, `क्या आप सुनिश्चित हैं कि आप बैकअप डाउनलोड करना चाहते हैं: ${folderName}?`),
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#0d6efd",
      cancelButtonColor: "#6c757d",
      confirmButtonText: t("Download ZIP", "जिप डाउनलोड करें"),
      cancelButtonText: t("Cancel", "रद्द करें")
    });

    if (!confirmResult.isConfirmed) return;

    try {
      Swal.fire({
        title: t("Preparing Download...", "डाउनलोड की तैयारी..."),
        text: t("Please wait while the files are being compressed.", "कृपया प्रतीक्षा करें जब तक फ़ाइलें संपीड़ित की जा रही हैं।"),
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      const [response] = await Promise.all([
        apiClient.get(`/backup/download/${folderName}`, { responseType: 'blob' }),
        new Promise((resolve) => setTimeout(resolve, 1000))
      ]);

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `BeyondSend-DbBackup-${folderName}.zip`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      Swal.close();

    } catch (err) {
      console.error("Error downloading file:", err);

      let backendMessage = t("Could not retrieve the backup archive.", "बैकअप पुरालेख प्राप्त नहीं किया जा सका।");

      if (err.response?.data instanceof Blob) {
        try {
          const errorJson = JSON.parse(await err.response.data.text());
          if (errorJson?.message) backendMessage = errorJson.message;
        } catch (e) { }
      } else if (err.response?.data?.message) {
        backendMessage = err.response.data.message;
      } else if (err.message) {
        backendMessage = err.message;
      }

      Swal.fire({
        icon: "error",
        title: t("Download Failed", "डाउनलोड विफल रहा"),
        text: backendMessage,
        confirmButtonColor: "#3085d6"
      });
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    try {
      return new Date(dateString).toLocaleString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
    } catch { return "—"; }
  };

  const paginate = (arr, page) => arr.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const totalPages = (arr) => Math.max(1, Math.ceil(arr.length / ITEMS_PER_PAGE));

  const Pagination = ({ page, setPage, arr }) => {
    const pages = totalPages(arr);
    if (pages <= 1) return null;
    return (
      <div className="tw:flex! tw:justify-center! tw:items-center! tw:gap-2! tw:mt-4!">
        <Button size="sm" color="light" className="border tw:rounded-lg! tw:px-2!"
          disabled={page === 1} onClick={() => setPage(p => p - 1)}>
          <FaChevronLeft size={10} />
        </Button>
        {Array.from({ length: pages }, (_, i) => (
          <Button key={i} size="sm"
            color={page === i + 1 ? "primary" : "light"}
            className="tw:rounded-lg! border tw:font-semibold!"
            style={{ minWidth: 32 }}
            onClick={() => setPage(i + 1)}>
            {i + 1}
          </Button>
        ))}
        <Button size="sm" color="light" className="border tw:rounded-lg! tw:px-2!"
          disabled={page === pages} onClick={() => setPage(p => p + 1)}>
          <FaChevronRight size={10} />
        </Button>
      </div>
    );
  };

  const paginatedBackups = paginate(data, currentPage);

  return (
    <Container fluid className="tw:py-6! bg-light tw:min-h-screen!">
      <div className="tw:px-4! tw:min-[768px]:px-6!">

        {/* Top Header Panel */}
        <div className="bg-white tw:rounded-2xl! tw:shadow-sm! tw:p-4! tw:mb-6! tw:flex! tw:flex-col! tw:min-[576px]:flex-row! tw:min-[576px]:items-center! tw:gap-4!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="bg-primary bg-opacity-10 tw:rounded-lg! tw:flex! tw:items-center! tw:justify-center! tw:shrink-0!"
              style={{ width: 46, height: 46 }}>
              <FaDatabase className="text-primary" size={22} />
            </div>
            <div>
              <h5 className="tw:font-bold! tw:mb-0!">
                {t("Database Backup Panel", "डेटाबेस बैकअप पैनल")}
              </h5>
              <small className="text-muted">
                {t("Manage system preservation dumps and data restorations", "सिस्टम डेटा डंप और डेटा पुनर्स्थापना प्रबंधित करें")}
              </small>
            </div>
          </div>
          <div className="tw:min-[576px]:ms-auto! tw:flex! tw:items-center! tw:gap-2!">
            <Badge color="secondary" pill className="tw:px-4! tw:py-2! tw:flex! tw:items-center! tw:gap-1!">
              <FaHdd size={11} /> {data.length} {t("Total Dumps", "कुल बैकअप")}
            </Badge>
            <Button
              color="success"
              className="tw:rounded-lg! tw:px-4! tw:flex! tw:items-center! tw:gap-2! tw:font-semibold! tw:shadow-sm!"
              disabled={actionLoading}
              onClick={runLiveBackup}
            >
              {actionLoading ? (
                <Spinner size="sm" style={{ width: '14px', height: '14px' }} />
              ) : (
                <FaPlayCircle size={14} />
              )}
              {t("Run Live Backup", "लाइव बैकअप चलाएं")}
            </Button>
          </div>
        </div>

        {/* Main Content Card Container */}
        <Row>
          <Col xs={12}>
            <Card className="border-0 tw:shadow! tw:rounded-2xl! tw:relative!">
              <CardHeader className="bg-white border-0 rounded-top-4 tw:pb-0! tw:pt-4! tw:px-4!">
                <div className="tw:flex! tw:items-center! tw:gap-2! border-bottom tw:pb-2! border-primary">
                  <span className="tw:font-bold! text-dark">
                    {t("Available Archives", "उपलब्ध पुरालेख फ़ाइलें")}
                  </span>
                </div>
              </CardHeader>
              <CardBody className="tw:p-4!" style={{ minHeight: "200px" }}>

                {loading ? (
                  <PageLoader inline={true} />
                ) : paginatedBackups.length === 0 ? (
                  <div className="tw:text-center! text-muted tw:py-12!">
                    <FaFolderOpen size={42} className="tw:mb-2! text-secondary tw:opacity-50!" />
                    <div className="small tw:font-semibold!">
                      {t("No snapshot records found", "कोई बैकअप रिकॉर्ड नहीं मिला")}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="table-responsive">
                      <Table hover className="tw:align-middle! border-0 tw:mb-0!">
                        <thead className="table-light text-secondary small">
                          <tr>
                            <th className="border-0">{t("Backup Target Folder", "बैकअप लक्ष्य फ़ोल्डर")}</th>
                            <th className="border-0">{t("Creation Timestamp", "निर्माण समय")}</th>
                            <th className="border-0 tw:text-end!">{t("Actions", "कार्रवाई")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedBackups.map((item, index) => (
                            <tr key={index} className="border-bottom">
                              <td className="tw:font-semibold! text-dark tw:font-mono!" style={{ fontSize: "0.85rem" }}>
                                {item.folderName}
                              </td>
                              <td className="text-muted small">
                                {formatDate(item.createdAt)}
                              </td>
                              <td className="tw:text-end!">
                                <Button
                                  size="sm"
                                  color="primary"
                                  className="tw:rounded-lg! tw:px-4! tw:inline-flex! tw:items-center! tw:gap-1!"
                                  data-tt={t("Download ZIP", "जिप डाउनलोड करें")}
                                  onClick={() => downloadBackupFile(item.folderName)}
                                >
                                  <FaDownload size={11} />
                                  <span className="tw:hidden! tw:min-[768px]:inline! small tw:ms-1!">{t("Download", "डाउनलोड")}</span>
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                    <Pagination page={currentPage} setPage={setCurrentPage} arr={data} />
                  </>
                )}
              </CardBody>
            </Card>
          </Col>
        </Row>

      </div>
    </Container>
  );
};

export default DbBackupManagement;