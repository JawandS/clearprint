"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { RouterConfig } from "@/lib/openai-router";
import { CloseIcon } from "./Icons";

export interface AccessStatus {
  unlocked: boolean;
  configured: boolean;
  keySource: "runtime" | "env" | null;
  keyPreview: string | null;
  models: RouterConfig;
}

interface AccessDialogProps {
  open: boolean;
  status: AccessStatus;
  reason?: string | null;
  onClose: () => void;
  onStatusUpdated: (next: AccessStatus) => void;
}

export function AccessDialog({
  open,
  status,
  reason,
  onClose,
  onStatusUpdated,
}: AccessDialogProps) {
  const titleId = useId();
  const passId = useId();
  const keyId = useId();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback click-outside dismiss for browsers without closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) dialog.close();
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      return () => {
        dialog.removeEventListener("close", handleClose);
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!status.unlocked && !passphrase.trim()) {
      setError("Enter passphrase to unlock.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(passphrase.trim() ? { passphrase: passphrase.trim() } : {}),
          ...(apiKey.trim() ? { openaiApiKey: apiKey.trim() } : {}),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error || "Could not update access.");
        return;
      }
      onStatusUpdated(payload as AccessStatus);
      setPassphrase("");
      setApiKey("");
      if (payload.configured) {
        dialogRef.current?.close();
      }
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearKey = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearKey: true }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error || "Could not clear key.");
        return;
      }
      onStatusUpdated(payload as AccessStatus);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLock = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/session", { method: "DELETE" });
      if (response.ok) {
        const payload = (await response.json()) as AccessStatus;
        onStatusUpdated(payload);
        dialogRef.current?.close();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="access-dialog"
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="access-dialog__header">
        <h1 id={titleId} className="access-dialog__title">
          API Access
        </h1>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close API access dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <CloseIcon size={18} />
        </button>
      </div>

      {reason && (
        <p className="access-dialog__notice" role="status">
          {reason}
        </p>
      )}

      {error && (
        <p className="access-dialog__error" role="alert">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="access-dialog__form">
        {!status.unlocked && (
          <div className="field-stack">
            <label htmlFor={passId} className="field-label">
              Passphrase
            </label>
            <input
              id={passId}
              type="password"
              className="input-field"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter site passphrase"
              autoComplete="current-password"
              autoFocus
              required
            />
          </div>
        )}

        <div className="field-stack">
          <div className="field-label-row">
            <label htmlFor={keyId} className="field-label">
              OpenAI API key
            </label>
            {status.configured && (
              <span className="status-tag tabular">
                {status.keyPreview ? status.keyPreview : "Active"}
                {status.keySource === "env" ? " (env)" : ""}
              </span>
            )}
          </div>
          <input
            id={keyId}
            type="password"
            className="input-field"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={
              status.configured
                ? "Paste new sk-... key to replace"
                : "sk-..."
            }
            autoComplete="off"
            autoFocus={status.unlocked}
          />
        </div>

        <div className="access-dialog__actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting
              ? "Saving..."
              : !status.unlocked && apiKey.trim()
                ? "Unlock & Save Key"
                : !status.unlocked
                  ? "Unlock"
                  : "Save Key"}
          </button>

          {status.unlocked && status.keySource === "runtime" && (
            <button
              type="button"
              className="btn"
              onClick={handleClearKey}
              disabled={submitting}
            >
              Remove Key
            </button>
          )}

          {status.unlocked && (
            <button
              type="button"
              className="btn"
              onClick={handleLock}
              disabled={submitting}
            >
              Lock
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
