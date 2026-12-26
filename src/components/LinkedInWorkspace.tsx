"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { SavedLinkedInTurn } from "@/lib/history";
import type {
  LinkedInChatMessage,
  LinkedInChatResult,
  LinkedInSelection,
  LinkedInSpecificEdit,
} from "@/lib/linkedin-astra";
import { analyzeLinkedInPost } from "@/lib/linkedin-checks";
import type { StreamProgressEvent } from "@/lib/openai-router";
import type { AccessStatus } from "./AccessDialog";
import { ChatMarkdown } from "./ChatMarkdown";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  ImageIcon,
  ResetIcon,
  SendIcon,
  TrashIcon,
  UndoIcon,
} from "./Icons";
import { InfoTip } from "./InfoTip";

type ChatTurn = SavedLinkedInTurn;

interface LinkedInWorkspaceProps {
  access: AccessStatus;
  post: string;
  firstComment: string;
  turns: ChatTurn[];
  onPostChange: (next: string) => void;
  onFirstCommentChange: (next: string) => void;
  onTurnsChange: (next: ChatTurn[]) => void;
  onClearSession: () => void;
  onOpenAccess: (reason: string) => void;
  onAccessPatch: (patch: Partial<AccessStatus>) => void;
  onError: (msg: string) => void;
  onSaveHistory: (meta: {
    post: string;
    firstComment: string;
    turns: ChatTurn[];
    wordCount: number;
    model: string;
  }) => void;
  onAnnounce: (msg: string) => void;
}

type PostTab = "write" | "preview";

async function fileToOptimizedDataUrl(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image file."));
    el.src = rawUrl;
  });

  const maxDim = 1400;
  let width = img.naturalWidth;
  let height = img.naturalHeight;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, width, height);

  // Keep PNG for crisp UI screenshots when small enough, otherwise JPEG 0.88
  const pngUrl = canvas.toDataURL("image/png");
  if (pngUrl.length <= 1_800_000) return pngUrl;
  return canvas.toDataURL("image/jpeg", 0.88);
}

export function LinkedInWorkspace({
  access,
  post,
  firstComment,
  turns,
  onPostChange,
  onFirstCommentChange,
  onTurnsChange,
  onClearSession,
  onOpenAccess,
  onAccessPatch,
  onError,
  onSaveHistory,
  onAnnounce,
}: LinkedInWorkspaceProps) {
  const editorId = useId();
  const commentId = useId();
  const chatInputId = useId();
  const fileInputId = useId();

  const [tab, setTab] = useState<PostTab>("write");
  const [selection, setSelection] = useState<LinkedInSelection | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    post: string;
    firstComment: string;
  } | null>(null);

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>("");
  const [dragActive, setDragActive] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const [copiedPost, setCopiedPost] = useState(false);

  const [progress, setProgress] = useState<{
    active: boolean;
    percent: number;
    label: string;
    elapsedMs: number;
    done: boolean;
  }>({
    active: false,
    percent: 0,
    label: "",
    elapsedMs: 0,
    done: false,
  });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => analyzeLinkedInPost(post), [post]);
  const astraModel = access.models.deep || "gpt-6.3-astra";

  useEffect(() => {
    chatScrollRef.current?.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [turns.length, sending]);

  const captureSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (end <= start) return;
    const text = post.slice(start, end).trim();
    if (text.length < 2) return;
    const line = post.slice(0, start).split("\n").length;
    setSelection({ source: "draft", text, start, end, line });
  };

  const captureAstraSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString().replace(/\s+/g, " ").trim();
    if (text.length < 2) return;
    const anchor = sel.anchorNode;
    const hostEl =
      anchor instanceof Element ? anchor : anchor?.parentElement ?? null;
    if (!hostEl?.closest(".chat-bubble--assistant")) return;
    setSelection({ source: "astra", text });
  };

  const attachImageFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      onError("Attach a PNG, JPEG, or WebP image.");
      return;
    }
    try {
      const dataUrl = await fileToOptimizedDataUrl(file);
      setImageDataUrl(dataUrl);
      setImageName(file.name || "pasted-image.png");
      onAnnounce(`Attached ${file.name || "image"} for Astra.`);
    } catch {
      onError("Could not process attached image.");
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          void attachImageFile(file);
          return;
        }
      }
    }
  };

  const sendToAstra = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    if (!access.unlocked) {
      onOpenAccess("Enter passphrase to chat with Astra.");
      return;
    }
    if (!access.configured) {
      onOpenAccess("Save your OpenAI API key to use Astra.");
      return;
    }

    const activeSelection = selection;
    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      selectionPreview: activeSelection
        ? activeSelection.source === "astra"
          ? `Astra: "${activeSelection.text.slice(0, 64)}${activeSelection.text.length > 64 ? "…" : ""}"`
          : `L${activeSelection.line ?? 1}: "${activeSelection.text.slice(0, 64)}${activeSelection.text.length > 64 ? "…" : ""}"`
        : null,
      hadImage: Boolean(imageDataUrl),
    };

    const nextTurns = [...turns, userTurn];
    onTurnsChange(nextTurns);
    setChatInput("");
    setSending(true);

    const startedAt = Date.now();
    let expectedMs = 14000;
    let serverFloor = 10;
    let currentLabel = `Reviewing with ${astraModel}`;

    setProgress({
      active: true,
      percent: 10,
      label: currentLabel,
      elapsedMs: 0,
      done: false,
    });

    const ticker = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const paced = 14 + Math.round(32 * (1 - Math.exp(-elapsed / (expectedMs * 0.52))));
      setProgress((prev) =>
        prev.active
          ? {
              ...prev,
              elapsedMs: elapsed,
              percent: Math.max(prev.percent, serverFloor, Math.min(46, paced)),
              label: currentLabel,
            }
          : prev
      );
    }, 120);

    try {
      const apiMessages: LinkedInChatMessage[] = nextTurns.map((t) => ({
        role: t.role,
        content: t.content,
      }));

      const response = await fetch("/api/linkedin/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          post,
          firstComment,
          selection: activeSelection,
          imageDataUrl,
          messages: apiMessages,
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("text/event-stream") || !response.body) {
        const errData = await response.json().catch(() => ({}));
        onTurnsChange(turns); // Roll back failed user bubble cleanly
        if (errData.code === "PASSPHRASE_REQUIRED") {
          onAccessPatch({ unlocked: false });
          onOpenAccess(errData.error);
          return;
        }
        if (errData.code === "OPENAI_KEY_MISSING") {
          onAccessPatch({ configured: false });
          onOpenAccess(errData.error);
          return;
        }
        onError(errData.error || `Astra request failed (HTTP ${response.status}).`);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let result: LinkedInChatResult | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const ev = JSON.parse(line.slice(6)) as
            | { type: "progress"; progress: StreamProgressEvent }
            | { type: "done"; result: LinkedInChatResult }
            | { type: "error"; error: string; code?: string };

          if (ev.type === "progress") {
            expectedMs = ev.progress.expectedMs || expectedMs;
            serverFloor = Math.max(serverFloor, ev.progress.percent);
            currentLabel = ev.progress.label;
            setProgress({
              active: true,
              percent: serverFloor,
              label: currentLabel,
              elapsedMs: Date.now() - startedAt,
              done: false,
            });
          } else if (ev.type === "error") {
            onTurnsChange(turns);
            if (ev.code === "OPENAI_KEY_MISSING") {
              onAccessPatch({ configured: false });
              onOpenAccess(ev.error);
            } else {
              onError(ev.error);
            }
            return;
          } else if (ev.type === "done") {
            result = ev.result;
          }
        }
      }

      if (result) {
        const assistantTurn: ChatTurn = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: result.reply,
          edits: result.edits,
          appliedIds: [],
          model: result.model,
          latencyMs: result.latencyMs,
        };
        const completedTurns = [...nextTurns, assistantTurn];
        onTurnsChange(completedTurns);
        onSaveHistory({
          post,
          firstComment,
          turns: completedTurns,
          wordCount: stats.wordCount,
          model: result.model,
        });
        setProgress({
          active: false,
          percent: 100,
          label: "Complete",
          elapsedMs: Date.now() - startedAt,
          done: true,
        });
        window.setTimeout(() => {
          setProgress((prev) =>
            prev.done ? { ...prev, done: false, percent: 0 } : prev
          );
        }, 850);
        onAnnounce("Astra reply ready.");
      }
    } catch {
      onTurnsChange(turns);
      onError("Network error calling /api/linkedin/chat.");
    } finally {
      window.clearInterval(ticker);
      setSending(false);
      setProgress((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  };

  const applySpecificEdit = (turnId: string, edit: LinkedInSpecificEdit) => {
    setUndoSnapshot({ post, firstComment });
    let nextPost = post;
    let nextComment = firstComment;

    if (edit.scope === "first_comment") {
      nextComment = edit.replacement;
      onFirstCommentChange(nextComment);
      setTab("preview");
    } else if (edit.scope === "full_post") {
      nextPost = edit.replacement;
      onPostChange(nextPost);
      setSelection(null);
    } else {
      const target = edit.originalQuote || selection?.text || "";
      if (
        edit.scope === "selection" &&
        selection &&
        selection.source === "draft" &&
        typeof selection.start === "number" &&
        typeof selection.end === "number" &&
        post.slice(selection.start, selection.end).trim() === target.trim()
      ) {
        nextPost =
          post.slice(0, selection.start) +
          edit.replacement +
          post.slice(selection.end);
        onPostChange(nextPost);
      } else if (target && post.includes(target)) {
        nextPost = post.replace(target, edit.replacement);
        onPostChange(nextPost);
      } else {
        const lowerIdx = target
          ? post.toLowerCase().indexOf(target.toLowerCase())
          : -1;
        if (lowerIdx !== -1) {
          nextPost =
            post.slice(0, lowerIdx) +
            edit.replacement +
            post.slice(lowerIdx + target.length);
          onPostChange(nextPost);
        } else {
          onError("Could not locate that exact line in your current draft.");
          return;
        }
      }
      if (edit.scope === "selection") setSelection(null);
    }

    const updatedTurns = turns.map((t) =>
      t.id === turnId
        ? { ...t, appliedIds: [...(t.appliedIds ?? []), edit.id] }
        : t
    );
    onTurnsChange(updatedTurns);
    onSaveHistory({
      post: nextPost,
      firstComment: nextComment,
      turns: updatedTurns,
      wordCount: analyzeLinkedInPost(nextPost).wordCount,
      model: astraModel,
    });
    onAnnounce(`Applied ${edit.title}.`);
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    onPostChange(undoSnapshot.post);
    onFirstCommentChange(undoSnapshot.firstComment);
    setUndoSnapshot(null);
    onAnnounce("Reverted last edit.");
  };

  const handleCopyPost = async () => {
    if (!post.trim()) return;
    try {
      await navigator.clipboard.writeText(post);
      setCopiedPost(true);
      setTimeout(() => setCopiedPost(false), 1600);
    } catch {
      onError("Clipboard copy failed.");
    }
  };

  const wordStatusClass =
    stats.wordCount === 0
      ? ""
      : stats.wordCount >= 140 && stats.wordCount <= 280
        ? "metric-value--good"
        : "";
  const hookStatusClass =
    stats.hookWords === 0
      ? ""
      : stats.hookWords <= 15
        ? "metric-value--good"
        : "metric-value--warn";
  const flagStatusClass =
    stats.wordCount === 0
      ? ""
      : stats.flags.length === 0
        ? "metric-value--good"
        : "metric-value--warn";

  // LinkedIn feed fold cutoff preview (~210 chars or 3 lines)
  const foldIndex = useMemo(() => {
    if (post.length <= 210) return post.length;
    const cut = post.lastIndexOf(" ", 210);
    return cut > 80 ? cut : 210;
  }, [post]);

  return (
    <div className="workbench-grid workbench-grid--linkedin">
      {/* Left Column: LinkedIn Post Editor + Live Playbook Metrics + Image Attachment */}
      <section className="manuscript-column" aria-label="LinkedIn post editor">
        <div className="metrics-strip tabular">
          <div className="metric-cell" title="Target: ~180 to 250 words">
            <span className="metric-label">Words</span>
            <span className={`metric-value ${wordStatusClass}`}>
              {stats.wordCount || "--"}
            </span>
          </div>

          <div className="metric-cell" title="Opening sentence target: <= 15 words">
            <span className="metric-label">Hook</span>
            <span className={`metric-value ${hookStatusClass}`}>
              {stats.hookWords > 0 ? `${stats.hookWords}w` : "--"}
            </span>
          </div>

          <div
            className="metric-cell"
            title={
              stats.flags.length > 0
                ? stats.flags.map((f) => `${f.label}: ${f.detail}`).join("\n")
                : "No playbook violations detected"
            }
          >
            <span className="metric-label">Flags</span>
            <span className={`metric-value ${flagStatusClass}`}>
              {stats.wordCount > 0 ? stats.flags.length : "--"}
            </span>
          </div>
        </div>

        <div className="toolbar-row">
          <div className="toolbar-left">
            <div className="tab-group" role="tablist" aria-label="Post view">
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={tab === "write"}
                onClick={() => setTab("write")}
              >
                Write
              </button>
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={tab === "preview"}
                onClick={() => setTab("preview")}
              >
                Feed Fold
              </button>
            </div>

            <InfoTip label="LinkedIn mode help">
              <strong>Highlight any text</strong> in your draft or in
              Astra&apos;s reply to pin it as context above the chat box.
              <br />
              <strong>Paste or upload</strong> a screenshot/diagram so Astra
              audits visual clarity alongside your post.
              <br />
              <strong>Feed Fold:</strong> checks the LinkedIn{" "}
              <code>...more</code> cutoff and first comment link.
            </InfoTip>
          </div>

          <div className="toolbar-right">
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void attachImageFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className={`icon-btn ${imageDataUrl ? "icon-btn--accent" : ""}`}
              aria-label={
                imageDataUrl
                  ? `Replace attached image (${imageName})`
                  : "Attach post image or screenshot"
              }
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageIcon size={17} />
            </button>

            {undoSnapshot && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Undo last Astra edit"
                onClick={handleUndo}
              >
                <UndoIcon size={16} />
              </button>
            )}

            <button
              type="button"
              className="icon-btn"
              aria-label="Copy LinkedIn post"
              onClick={handleCopyPost}
            >
              {copiedPost ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
            </button>

            <button
              type="button"
              className="icon-btn"
              aria-label="Clear draft, image, and Astra conversation"
              onClick={() => {
                setImageDataUrl(null);
                setImageName("");
                setSelection(null);
                setUndoSnapshot(null);
                onClearSession();
              }}
            >
              <TrashIcon size={16} />
            </button>
          </div>
        </div>

        <div
          className={`manuscript-surface ${dragActive ? "manuscript-surface--drop" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void attachImageFile(file);
          }}
        >
          <div className="manuscript-scroll">
            {tab === "write" ? (
              <>
                <label htmlFor={editorId} className="visually-hidden">
                  LinkedIn post draft
                </label>
                <textarea
                  ref={textareaRef}
                  id={editorId}
                  className="manuscript-textarea"
                  value={post}
                  onChange={(e) => onPostChange(e.target.value)}
                  onSelect={captureSelection}
                  onMouseUp={captureSelection}
                  onKeyUp={captureSelection}
                  onPaste={handlePaste}
                  placeholder="Write or paste your LinkedIn draft here. Highlight any line to discuss it with Astra, or paste/drop an image..."
                />
              </>
            ) : (
              <div className="li-preview">
                <div className="li-preview__card">
                  <div className="li-preview__text">
                    {post.trim() ? (
                      <>
                        <span>{post.slice(0, foldIndex)}</span>
                        {foldIndex < post.length && (
                          <>
                            <span className="li-fold-marker"> ...more</span>
                            <span className="li-fold-rest">
                              {post.slice(foldIndex)}
                            </span>
                          </>
                        )}
                      </>
                    ) : (
                      <span style={{ color: "var(--bs-muted)" }}>
                        Draft is empty.
                      </span>
                    )}
                  </div>

                  {imageDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageDataUrl}
                      alt={imageName || "Attached post graphic"}
                      className="li-preview__img"
                    />
                  )}
                </div>

                <div className="li-comment-box">
                  <label htmlFor={commentId} className="field-label">
                    First comment (links)
                  </label>
                  <textarea
                    id={commentId}
                    className="li-comment-input"
                    rows={2}
                    value={firstComment}
                    onChange={(e) => onFirstCommentChange(e.target.value)}
                    placeholder="By the way, if you're curious..."
                  />
                </div>
              </div>
            )}
          </div>

          {/* Attached image strip docked cleanly above status bar */}
          {imageDataUrl && tab === "write" && (
            <div className="attached-strip">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageDataUrl}
                alt={imageName || "Attached graphic"}
                className="attached-strip__thumb"
              />
              <span className="attached-strip__name">{imageName}</span>
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                aria-label="Remove attached image"
                onClick={() => {
                  setImageDataUrl(null);
                  setImageName("");
                }}
              >
                <CloseIcon size={14} />
              </button>
            </div>
          )}

          {/* Inline compact flag bar when playbook flags exist (fixed height inside box) */}
          {stats.flags.length > 0 && (
            <div className="li-flags-strip" aria-label="Playbook flags">
              {stats.flags.slice(0, 4).map((flag) => (
                <span key={flag.id} className="li-flag-tag" title={flag.detail}>
                  {flag.label}
                </span>
              ))}
            </div>
          )}

          {/* Reserved 36px Determinate SSE Progress & Status Bar */}
          <div
            className={`desk-status-bar tabular ${
              progress.active || progress.done ? "desk-status-bar--running" : ""
            }`}
            role={progress.active ? "progressbar" : undefined}
            aria-valuenow={progress.active ? progress.percent : undefined}
            aria-valuemin={progress.active ? 0 : undefined}
            aria-valuemax={progress.active ? 100 : undefined}
          >
            <div
              className="desk-status-bar__fill"
              style={{
                width:
                  progress.active || progress.done
                    ? `${progress.percent}%`
                    : "0%",
              }}
              aria-hidden="true"
            />
            <div className="desk-status-bar__content">
              {progress.active || progress.done ? (
                <>
                  <span className="desk-status-bar__stage">{progress.label}</span>
                  <span className="desk-status-bar__nums">
                    {progress.percent}% · {(progress.elapsedMs / 1000).toFixed(1)}s
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {stats.wordCount} words · {stats.paragraphCount} paragraphs
                  </span>
                  <span>{astraModel} · high quality</span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Right Column: Interactive Astra Editorial Chatbot */}
      <aside className="inspector-column" aria-label="Astra editorial chat">
        <div className="inspector-head">
          <div className="toolbar-left">
            <h2 className="inspector-title">Astra</h2>
            <span className="inspector-meta tabular">{astraModel}</span>
          </div>
          {turns.length > 0 && (
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              aria-label="Reset chat thread"
              onClick={() => onTurnsChange([])}
            >
              <ResetIcon size={14} />
            </button>
          )}
        </div>

        <div className="quick-prompts" role="group" aria-label="Quick edits">
          <button
            type="button"
            className="filter-btn"
            disabled={sending || !post.trim()}
            onClick={() =>
              void sendToAstra(
                "Audit this post concisely against my LinkedIn playbook and suggest 2 to 4 specific line edits I can apply selectively."
              )
            }
          >
            Audit Post
          </button>
          <button
            type="button"
            className="filter-btn"
            disabled={sending || !post.trim()}
            onClick={() =>
              void sendToAstra(
                "Sharpen the opening hook to under 15 words so the payoff lands before '...more'."
              )
            }
          >
            Sharpen Hook
          </button>
          {imageDataUrl && (
            <button
              type="button"
              className="filter-btn"
              disabled={sending}
              onClick={() =>
                void sendToAstra(
                  "Inspect the attached graphic for focal point, visual clutter, stray UI handles, and alignment with the post."
                )
              }
            >
              Check Image
            </button>
          )}
          <button
            type="button"
            className="filter-btn"
            disabled={sending || !post.trim()}
            onClick={() =>
              void sendToAstra(
                "Draft a casual first comment for any links mentioned in or related to this post."
              )
            }
          >
            1st Comment
          </button>
        </div>

        <div
          ref={chatScrollRef}
          className="inspector-scroll chat-thread"
          onMouseUp={captureAstraSelection}
          onKeyUp={captureAstraSelection}
        >
          {turns.length === 0 ? (
            <p className="inspector-quiet">
              Highlight any line in your post and ask Astra to tighten it, or
              run <strong>Audit Post</strong>.
            </p>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`chat-bubble chat-bubble--${turn.role}`}
              >
                {turn.selectionPreview && (
                  <div className="chat-selection-pill tabular">
                    {turn.selectionPreview}
                  </div>
                )}
                {turn.hadImage && turn.role === "user" && (
                  <div className="chat-meta-tag">With attached image</div>
                )}
                {turn.role === "assistant" ? (
                  <ChatMarkdown text={turn.content} />
                ) : (
                  <p className="chat-bubble__text">{turn.content}</p>
                )}

                {turn.edits && turn.edits.length > 0 && (
                  <div className="chat-edits-stack">
                    {turn.edits.map((edit) => {
                      const isApplied =
                        turn.appliedIds?.includes(edit.id) ?? false;
                      return (
                        <div key={edit.id} className="chat-edit-card">
                          <div className="chat-edit-card__head">
                            <span className="chat-edit-card__title">
                              {edit.title}
                            </span>
                            <button
                              type="button"
                              className="btn btn-compact btn-primary"
                              disabled={isApplied}
                              onClick={() => applySpecificEdit(turn.id, edit)}
                            >
                              {isApplied ? "Applied" : edit.label || "Apply"}
                            </button>
                          </div>

                          {edit.originalQuote && edit.scope !== "full_post" && (
                            <div className="annotation-swap__from chat-edit-quote">
                              {edit.originalQuote}
                            </div>
                          )}

                          <div className="chat-edit-card__text">
                            {edit.originalQuote && edit.scope !== "full_post"
                              ? `→ ${edit.replacement}`
                              : edit.replacement}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {turn.role === "assistant" && turn.latencyMs && (
                  <span className="annotation-meta tabular">
                    {(turn.latencyMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
            ))
          )}
        </div>

        {/* Pinned Zero-Shift Selection Context + Chat Composer */}
        <div className="chat-composer">
          <div
            className={`selection-bar ${selection ? "selection-bar--active" : ""}`}
          >
            {selection ? (
              <>
                <span className="selection-bar__text tabular">
                  <strong>
                    {selection.source === "astra"
                      ? "Astra:"
                      : `L${selection.line ?? 1}:`}
                  </strong>{" "}
                  &ldquo;
                  {selection.text.slice(0, 56)}
                  {selection.text.length > 56 ? "…" : ""}&rdquo;
                </span>
                <button
                  type="button"
                  className="selection-bar__clear"
                  aria-label="Clear highlighted selection"
                  onClick={() => setSelection(null)}
                >
                  <CloseIcon size={13} />
                </button>
              </>
            ) : (
              <span className="selection-bar__hint">
                Highlight text in draft or Astra reply to quote it
                {imageDataUrl ? " · Image attached" : ""}
              </span>
            )}
          </div>

          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void sendToAstra(chatInput);
            }}
          >
            <label htmlFor={chatInputId} className="visually-hidden">
              Message Astra
            </label>
            <textarea
              id={chatInputId}
              className="chat-input"
              rows={2}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void sendToAstra(chatInput);
                }
              }}
              placeholder={
                selection
                  ? selection.source === "astra"
                    ? "Ask Astra about this quote..."
                    : `Ask Astra about L${selection.line ?? 1}...`
                  : "Ask Astra to refine voice, pacing, or structure..."
              }
            />
            <button
              type="submit"
              className="btn btn-primary chat-send-btn"
              disabled={sending || !chatInput.trim()}
              aria-label="Send message to Astra"
            >
              <SendIcon size={16} />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
