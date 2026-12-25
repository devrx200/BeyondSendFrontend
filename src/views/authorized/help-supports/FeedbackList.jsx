import React, { useEffect, useState } from "react";
import { Table } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Modal, ModalHeader, ModalBody } from "@/components/ui/dialog";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import {
  MessagesSquare as FaComments,
  Eye as FaEye,
  Trash as FaTrash,
  Inbox as FaInbox
} from "lucide-react";
import apiClient from "@apiService";
import Swal from "sweetalert2";
import { PageLoader } from "@/components";

const getToken = () => {
  const token = sessionStorage.getItem("authToken");
  if (!token) return "";
  try {
    const parsed = JSON.parse(token);
    return parsed?.token || parsed?.access || token;
  } catch {
    return token;
  }
};

const FeedbackList = () => {
  
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal state
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  /* ------------------ Fetch All Feedbacks ------------------ */
  const fetchFeedbacks = async () => {
    const token = getToken();
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/feedback/list');
      setFeedbacks(res.data?.data || res.data || []);
    } catch (err) {
      console.error("Failed to fetch feedbacks", err);
      setError("Failed to load feedbacks. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedbacks();
  }, []);

  /* ------------------ View Feedback ------------------ */
  const viewFeedback = async (id) => {
    const token = getToken();
    setDetailLoading(true);
    try {
      const res = await apiClient.get(`/feedback/detail/${id}`);
      setSelectedFeedback(res.data?.data || res.data);
      setModalOpen(true);
    } catch (err) {
      console.error("Failed to fetch feedback detail", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to load feedback details.",
      });
    } finally {
      setDetailLoading(false);
    }
  };

  /* ------------------ Delete Feedback ------------------ */
  const deleteFeedback = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "This feedback will be permanently deleted.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6c757d",
      confirmButtonText: "Yes, delete it",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) return;

    const token = getToken();
    try {
      await apiClient.delete(`/feedback/delete/${id}`);

      setFeedbacks((prev) => prev.filter((item) => item._id !== id));

      Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: "Feedback has been deleted successfully.",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error("Delete error", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to delete feedback. Please try again.",
      });
    }
  };

  /* ------------------ Close Modal ------------------ */
  const toggleModal = () => {
    setModalOpen(!modalOpen);
    if (!modalOpen) {
      // Clear selected when closing
      setSelectedFeedback(null);
    }
  };

  if (loading) {
    return <PageLoader inline={true} />;
  }

  if (error) {
    return (
      <Container className="tw:py-6! tw:text-center!">
        <p className="text-danger">{error}</p>
        <Button color="primary" onClick={fetchFeedbacks}>
          Retry
        </Button>
      </Container>
    );
  }
  return (
    <>
      {/* PAGE HEADER */}
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:justify-between! tw:items-center! tw:flex-wrap! tw:gap-2!">
          <div className="tw:flex! tw:items-center! tw:gap-2.5!">
            <span
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20"
              style={{ width: "40px", height: "40px" }}
            >
              <FaComments className="text-white" />
            </span>
            <div>
              <h3 className="adm-page-title tw:mb-0!">
                All Users Feedback List
              </h3>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                View and manage feedback submitted by site visitors
              </p>
            </div>
          </div>
          <span className="badge bg-light text-dark tw:px-4! tw:py-2! tw:font-semibold!">
            {feedbacks.length} Entries
          </span>
        </CardHeader>
      </Card>

      <Card className="adm-card tw:shadow-sm! border-0 tw:mb-6!">
        <CardBody className="tw:p-0!">
          <div className="table-responsive">
            <Table hover className="tw:align-middle! tw:mb-0!">
              <thead className="table-light">
                <tr>
                  <th style={{ width: "60px" }}>#</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Message</th>
                  <th>Date</th>
                  <th className="tw:text-center!" style={{ width: "110px" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {feedbacks.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="tw:p-0!">
                      <div className="adm-empty-state">
                        <span className="adm-empty-icon">
                          <FaInbox size={24} />
                        </span>
                        <div className="adm-empty-title">No feedback available</div>
                        <p className="adm-empty-sub tw:mb-0!">
                          Feedback submitted by site visitors will appear here in real time.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  feedbacks.map((item, index) => (
                    <tr key={item._id}>
                      <td className="text-muted small">{index + 1}</td>
                      <td className="tw:font-semibold!">{item.name}</td>
                      <td>{item.email}</td>
                      <td>{item.phone}</td>
                      <td>
                        <span className="tw:truncate! tw:block!" style={{ maxWidth: "320px" }} title={item.message}>
                          {item.message && item.message.length > 40
                            ? item.message.slice(0, 40) + "…"
                            : item.message || "—"}
                        </span>
                      </td>
                      <td className="text-muted small">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="tw:text-center! tw:whitespace-nowrap!">
                        <div className="tw:inline-flex! tw:gap-1.5! tw:items-center!">
                          <Button
                            size="sm"
                            color="light"
                            className="adm-icon-btn"
                            data-tt="View Feedback Details"
                            onClick={() => viewFeedback(item._id)}
                          >
                            <FaEye size={12} />
                          </Button>
                          <Button
                            size="sm"
                            color="light"
                            className="adm-icon-btn is-danger"
                            data-tt="Delete Feedback"
                            onClick={() => deleteFeedback(item._id)}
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
        </CardBody>
      </Card>

      {/* ------------------ View Modal ------------------ */}
      <Modal isOpen={modalOpen} toggle={toggleModal} centered>
        <ModalHeader toggle={toggleModal} className="text-white bg-dark">
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <FaComments />
            <span>Feedback Details</span>
          </div>
          {selectedFeedback?.createdAt && (
            <small className="text-white-50 tw:block! tw:mt-1!">
              {new Date(selectedFeedback.createdAt).toLocaleString()}
            </small>
          )}
        </ModalHeader>
        <ModalBody>
          {detailLoading ? (
            <PageLoader inline={true} />
          ) : selectedFeedback ? (
            <div className="tw:flex! tw:flex-col! tw:gap-4!">
              <div className="tw:flex! tw:flex-col! tw:gap-1!">
                <span className="text-muted small tw:font-bold! tw:uppercase!" style={{ fontSize: "0.72rem", letterSpacing: "0.5px" }}>
                  Name
                </span>
                <span className="tw:font-semibold!">{selectedFeedback.name || "—"}</span>
              </div>
              <div className="tw:flex! tw:flex-col! tw:gap-1!">
                <span className="text-muted small tw:font-bold! tw:uppercase!" style={{ fontSize: "0.72rem", letterSpacing: "0.5px" }}>
                  Email
                </span>
                <span className="tw:font-semibold!">{selectedFeedback.email || "—"}</span>
              </div>
              <div className="tw:flex! tw:flex-col! tw:gap-1!">
                <span className="text-muted small tw:font-bold! tw:uppercase!" style={{ fontSize: "0.72rem", letterSpacing: "0.5px" }}>
                  Phone
                </span>
                <span className="tw:font-semibold!">{selectedFeedback.phone || "—"}</span>
              </div>
              <div className="tw:flex! tw:flex-col! tw:gap-1!">
                <span className="text-muted small tw:font-bold! tw:uppercase!" style={{ fontSize: "0.72rem", letterSpacing: "0.5px" }}>
                  Message
                </span>
                <div className="border tw:p-4! bg-light tw:rounded-lg!" style={{ fontSize: "0.875rem", lineHeight: 1.6 }}>
                  {selectedFeedback.message || "No message provided"}
                </div>
              </div>
            </div>
          ) : (
            <p className="tw:text-center! text-muted">No feedback data available.</p>
          )}
        </ModalBody>
      </Modal>
    </>
  );
};

export default FeedbackList;