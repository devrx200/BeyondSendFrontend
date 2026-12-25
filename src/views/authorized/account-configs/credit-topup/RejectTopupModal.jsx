import React from "react";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/feedback";
import {
  X as FaTimes
} from "lucide-react";

const RejectTopupModal = ({
  isOpen,
  toggle,
  activeRequest,
  rejectionReason,
  setRejectionReason,
  onSubmit,
  actionLoading = false,
}) => {
  return (
    <Modal isOpen={isOpen} toggle={toggle} backdrop="static">
      <Form onSubmit={onSubmit}>
        <ModalHeader toggle={toggle}>
          <span className="text-danger tw:flex! tw:items-center! tw:gap-2!">
            <FaTimes /> Reject Credit Topup Request
          </span>
        </ModalHeader>
        <ModalBody>
          <p className="small text-muted tw:mb-4!">
            Provide a reason for rejecting the topup request from{" "}
            <strong>{activeRequest?.user?.name || "User"}</strong> (Amount: ₹{activeRequest?.amount}).
          </p>
          <FormGroup>
            <Label className="small tw:font-semibold!">Rejection Reason</Label>
            <Input
              type="textarea"
              rows="3"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Invalid UTR reference, payment not received, duplicate request"
              required
            />
          </FormGroup>
        </ModalBody>
        <ModalFooter className="tw:py-2!">
          <Button color="light" onClick={toggle} disabled={actionLoading}>
            Cancel
          </Button>
          <Button color="danger" type="submit" disabled={actionLoading}>
            {actionLoading ? <Spinner size="sm" className="tw:me-1!" /> : <FaTimes className="tw:me-1!" />}
            Confirm Rejection
          </Button>
        </ModalFooter>
      </Form>
    </Modal>
  );
};

export default RejectTopupModal;
