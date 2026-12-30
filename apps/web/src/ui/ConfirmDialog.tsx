import { useEffect, useState, type ReactNode } from "react";
import { useModal } from "../hooks/useModal.js";
import { Button } from "./Button.js";
import { Field, Input } from "./Field.js";

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  requireText,
  danger = true,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  requireText?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useModal(open, onClose);

  useEffect(() => {
    if (open) setTyped("");
  }, [open]);

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="dialog" aria-label={title}>
      <div className="dialog-body">
        <h2>{title}</h2>
        {children ? <p className="muted">{children}</p> : null}
        {requireText !== undefined ? (
          <Field label={`Type ${requireText} to confirm`}>
            {(id) => (
              <Input
                id={id}
                autoComplete="off"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
              />
            )}
          </Field>
        ) : null}
        <div className="cluster dialog-actions">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            loading={busy}
            disabled={requireText !== undefined && typed.trim() !== requireText}
            onClick={() => void confirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
