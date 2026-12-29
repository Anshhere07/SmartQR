"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type TabKey = "details" | "qr" | "keywords" | "questions" | "assistant";

interface BusinessData {
  id: string;
  name: string;
  slug: string;
  category: string;
  address: string | null;
  location: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  googleReviewUrl: string | null;
  isActive: boolean;
  settings: {
    aiTone: string;
    aiProvider: string;
    language: string;
    contextSummary: string | null;
    draftCount: number;
    maxDraftLength: number;
    allowCustomEdit: boolean;
    showKeywordsHint: boolean;
    maxDraftRegens: number;
  } | null;
  qrCodes: Array<{
    id: string;
    code: string;
    label: string;
    locationHint: string | null;
    scanCount: number;
    isActive: boolean;
  }>;
  keywords: Array<{
    id: string;
    keyword: string;
    categoryTag: string | null;
    weight: number;
    isApproved: boolean;
    isActive: boolean;
  }>;
  keywordRefreshLogs?: Array<{
    id: string;
    status: string;
    addedCount: number;
    updatedCount: number;
    skippedCount: number;
    disabledCount: number;
    totalApproved: number;
    shortfallFlag: boolean;
    notes: string | null;
    executedAt: string | Date;
    nextScheduledAt: string | Date;
  }>;
  suggestionUsageCount?: number;
  feedbackQuestions: Array<{
    id: string;
    promptText: string;
    inputType: "CHIPS" | "TEXT" | "SINGLE_SELECT";
    optionsJson: string | null;
    sortOrder: number;
    isRequired: boolean;
    isActive: boolean;
  }>;
}

interface Props {
  initialBusiness: BusinessData;
  isSuperAdmin: boolean;
}

export function BusinessWorkspaceClient({ initialBusiness, isSuperAdmin }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("details");
  const [biz, setBiz] = useState<BusinessData>(initialBusiness);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Details state
  const [name, setName] = useState(biz.name);
  const [slug, setSlug] = useState(biz.slug);
  const [category, setCategory] = useState(biz.category);
  const [address, setAddress] = useState(biz.address ?? "");
  const [location, setLocation] = useState(biz.location);
  const [logoUrl, setLogoUrl] = useState(biz.logoUrl ?? "");
  const [primaryColor, setPrimaryColor] = useState(biz.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(biz.secondaryColor);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(biz.googleReviewUrl ?? "");
  const [isActive, setIsActive] = useState(biz.isActive);

  // QR state
  const [qrLabel, setQrLabel] = useState("");
  const [qrHint, setQrHint] = useState("");

  // Keyword state
  const [kwText, setKwText] = useState("");
  const [kwTag, setKwTag] = useState("");
  const [kwWeight, setKwWeight] = useState(1);

  // Question state
  const [qPrompt, setQPrompt] = useState("");
  const [qType, setQType] = useState<"CHIPS" | "TEXT" | "SINGLE_SELECT">("CHIPS");
  const [qOptions, setQOptions] = useState("");
  const [qRequired, setQRequired] = useState(false);

  // Assistant config state
  const [aiTone, setAiTone] = useState(biz.settings?.aiTone ?? "natural_warm");
  const [aiProvider, setAiProvider] = useState(biz.settings?.aiProvider ?? "auto");
  const [language, setLanguage] = useState(biz.settings?.language ?? "en");
  const [contextSummary, setContextSummary] = useState(
    biz.settings?.contextSummary ?? ""
  );
  const [draftCount, setDraftCount] = useState(biz.settings?.draftCount ?? 4);
  const [maxDraftLength, setMaxDraftLength] = useState(
    biz.settings?.maxDraftLength ?? 400
  );
  const [allowCustomEdit, setAllowCustomEdit] = useState(
    biz.settings?.allowCustomEdit ?? true
  );
  const [maxDraftRegens, setMaxDraftRegens] = useState(
    biz.settings?.maxDraftRegens ?? 3
  );

  function notify(msg: string) {
    setErrorMsg(null);
    setStatusMsg(msg);
  }

  function fail(err: unknown) {
    setStatusMsg(null);
    setErrorMsg(err instanceof Error ? err.message : "Operation failed");
  }

  function handleLogoFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveDetails(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          category,
          address: address.trim() || null,
          location,
          logoUrl: logoUrl.trim() || null,
          primaryColor,
          secondaryColor,
          googleReviewUrl: googleReviewUrl.trim() || null,
          isActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update business");
      notify("Business details updated.");
      router.refresh();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteBusiness() {
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        throw new Error(json.error ?? "Failed to delete business");
      }
      router.push("/admin/businesses");
      router.refresh();
    } catch (err) {
      fail(err);
    }
  }

  async function createQr(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}/qr-codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: qrLabel,
          locationHint: qrHint.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        qrCode?: BusinessData["qrCodes"][number];
        error?: string;
      };
      if (!res.ok || !json.qrCode) throw new Error(json.error ?? "Failed");
      setBiz((prev) => ({ ...prev, qrCodes: [json.qrCode!, ...prev.qrCodes] }));
      setQrLabel("");
      setQrHint("");
      notify("QR code created.");
    } catch (err) {
      fail(err);
    }
  }

  async function toggleQrActive(qrId: string, nextActive: boolean) {
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}/qr-codes/${qrId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const json = (await res.json()) as {
        qrCode?: BusinessData["qrCodes"][number];
        error?: string;
      };
      if (!res.ok || !json.qrCode) throw new Error(json.error ?? "Failed");
      setBiz((prev) => ({
        ...prev,
        qrCodes: prev.qrCodes.map((q) => (q.id === qrId ? json.qrCode! : q)),
      }));
      notify(`QR code ${nextActive ? "activated" : "deactivated"}.`);
    } catch (err) {
      fail(err);
    }
  }

  async function regenerateQrCode(qrId: string) {
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}/qr-codes/${qrId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerate: true }),
      });
      const json = (await res.json()) as {
        qrCode?: BusinessData["qrCodes"][number];
        error?: string;
      };
      if (!res.ok || !json.qrCode) throw new Error(json.error ?? "Failed");
      setBiz((prev) => ({
        ...prev,
        qrCodes: prev.qrCodes.map((q) => (q.id === qrId ? json.qrCode! : q)),
      }));
      notify(`QR code regenerated: /q/${json.qrCode.code}`);
    } catch (err) {
      fail(err);
    }
  }

  async function addKeyword(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}/keywords`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: kwText,
          categoryTag: kwTag.trim() || null,
          weight: kwWeight,
        }),
      });
      const json = (await res.json()) as {
        keyword?: BusinessData["keywords"][number];
        error?: string;
      };
      if (!res.ok || !json.keyword) throw new Error(json.error ?? "Failed");
      setBiz((prev) => ({
        ...prev,
        keywords: [
          ...prev.keywords.filter((k) => k.id !== json.keyword!.id),
          json.keyword!,
        ],
      }));
      setKwText("");
      setKwTag("");
      notify("Keyword saved.");
    } catch (err) {
      fail(err);
    }
  }

  async function toggleKeywordActive(keywordId: string, nextActive: boolean) {
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}/keywords`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywordId, isActive: nextActive }),
      });
      const json = (await res.json()) as {
        keyword?: BusinessData["keywords"][number];
        error?: string;
      };
      if (!res.ok || !json.keyword) throw new Error(json.error ?? "Failed");
      setBiz((prev) => ({
        ...prev,
        keywords: prev.keywords.map((k) => (k.id === keywordId ? json.keyword! : k)),
      }));
      notify(`Keyword ${nextActive ? "enabled" : "disabled"}.`);
    } catch (err) {
      fail(err);
    }
  }

  async function runKeywordRefreshNow() {
    try {
      const res = await fetch(
        `/api/cron/refresh-keywords?businessId=${encodeURIComponent(biz.id)}`,
        { method: "POST" }
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Refresh failed");
      notify("Keyword library refreshed.");
      router.refresh();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteKeyword(keywordId: string) {
    try {
      const res = await fetch(
        `/api/admin/businesses/${biz.id}/keywords?keywordId=${encodeURIComponent(keywordId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete keyword");
      setBiz((prev) => ({
        ...prev,
        keywords: prev.keywords.filter((k) => k.id !== keywordId),
      }));
      notify("Keyword deleted.");
    } catch (err) {
      fail(err);
    }
  }

  async function addQuestion(e: FormEvent) {
    e.preventDefault();
    try {
      const options = qOptions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`/api/admin/businesses/${biz.id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promptText: qPrompt,
          inputType: qType,
          options: qType === "TEXT" ? undefined : options,
          sortOrder: biz.feedbackQuestions.length + 1,
          isRequired: qRequired,
        }),
      });
      const json = (await res.json()) as {
        question?: BusinessData["feedbackQuestions"][number];
        error?: string;
      };
      if (!res.ok || !json.question) throw new Error(json.error ?? "Failed");
      setBiz((prev) => ({
        ...prev,
        feedbackQuestions: [...prev.feedbackQuestions, json.question!],
      }));
      setQPrompt("");
      setQOptions("");
      notify("Question added.");
    } catch (err) {
      fail(err);
    }
  }

  async function moveQuestion(questionId: string, delta: number) {
    const idx = biz.feedbackQuestions.findIndex((q) => q.id === questionId);
    if (idx < 0) return;
    const nextOrder = Math.max(0, biz.feedbackQuestions[idx].sortOrder + delta);
    try {
      const res = await fetch(
        `/api/admin/businesses/${biz.id}/questions/${questionId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sortOrder: nextOrder }),
        }
      );
      const json = (await res.json()) as {
        question?: BusinessData["feedbackQuestions"][number];
      };
      if (!res.ok || !json.question) throw new Error("Failed to reorder");
      setBiz((prev) => ({
        ...prev,
        feedbackQuestions: prev.feedbackQuestions
          .map((q) => (q.id === questionId ? json.question! : q))
          .sort((a, b) => a.sortOrder - b.sortOrder),
      }));
    } catch (err) {
      fail(err);
    }
  }

  async function deleteQuestion(questionId: string) {
    try {
      const res = await fetch(
        `/api/admin/businesses/${biz.id}/questions/${questionId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete question");
      setBiz((prev) => ({
        ...prev,
        feedbackQuestions: prev.feedbackQuestions.filter((q) => q.id !== questionId),
      }));
      notify("Question deleted.");
    } catch (err) {
      fail(err);
    }
  }

  async function saveAssistantSettings(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/businesses/${biz.id}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiTone,
          aiProvider,
          language,
          contextSummary: contextSummary.trim() || null,
          draftCount: Number(draftCount),
          maxDraftLength: Number(maxDraftLength),
          allowCustomEdit,
          maxDraftRegens: Number(maxDraftRegens),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update settings");
      notify("Review assistant settings saved.");
    } catch (err) {
      fail(err);
    }
  }

  return (
    <div>
      <div className="adm-header">
        <div>
          <h1 className="adm-title">{biz.name}</h1>
          <p className="adm-subtitle">
            {biz.category} · {biz.location} · <code>/r/{biz.slug}</code>
          </p>
        </div>
        <a
          href={`/r/${biz.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="adm-btn adm-btn-secondary"
        >
          Preview Customer Route
        </a>
      </div>

      {statusMsg && (
        <div
          className="adm-note"
          style={{ background: "#ecfdf5", borderColor: "#a7f3d0", color: "#065f46" }}
        >
          {statusMsg}
        </div>
      )}
      {errorMsg && <div className="adm-error">{errorMsg}</div>}

      <div className="adm-tabs">
        {(
          [
            ["details", "Details & Branding"],
            ["qr", `QR Codes (${biz.qrCodes.length})`],
            ["keywords", `Keywords (${biz.keywords.length})`],
            ["questions", `Questions (${biz.feedbackQuestions.length})`],
            ["assistant", "Review Assistant"],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`adm-tab ${tab === key ? "is-active" : ""}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "details" && (
        <form onSubmit={saveDetails} className="adm-card">
          <h2 className="adm-card-title">Business Details &amp; Branding</h2>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label className="adm-label">Business Name</label>
              <input
                required
                className="adm-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Unique Slug</label>
              <input
                required
                className="adm-input"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Category</label>
              <input
                required
                className="adm-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Location</label>
              <input
                required
                className="adm-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Address</label>
              <input
                className="adm-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Google Review URL</label>
              <input
                type="url"
                className="adm-input"
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                placeholder="https://g.page/r/..."
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Primary Brand Color</label>
              <input
                type="color"
                className="adm-input"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Secondary Color</label>
              <input
                type="color"
                className="adm-input"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
              />
            </div>
          </div>

          <div className="adm-field">
            <label className="adm-label">Business Logo URL or Upload Image</label>
            <input
              className="adm-input"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://... or upload below"
            />
            <input type="file" accept="image/*" onChange={handleLogoFile} />
          </div>

          <div className="adm-field">
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Business is Active
            </label>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button type="submit" className="adm-btn adm-btn-primary">
              Save Changes
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                className="adm-btn adm-btn-danger"
                onClick={handleDeleteBusiness}
              >
                Delete Business
              </button>
            )}
          </div>
        </form>
      )}

      {tab === "qr" && (
        <div>
          <form onSubmit={createQr} className="adm-card">
            <h2 className="adm-card-title">Generate QR Code</h2>
            <div className="adm-form-grid">
              <div className="adm-field">
                <label className="adm-label">Label</label>
                <input
                  required
                  className="adm-input"
                  value={qrLabel}
                  onChange={(e) => setQrLabel(e.target.value)}
                  placeholder="Billing Counter"
                />
              </div>
              <div className="adm-field">
                <label className="adm-label">Location Hint</label>
                <input
                  className="adm-input"
                  value={qrHint}
                  onChange={(e) => setQrHint(e.target.value)}
                  placeholder="Ground Floor"
                />
              </div>
            </div>
            <button type="submit" className="adm-btn adm-btn-primary">
              Generate QR Code
            </button>
          </form>

          <div className="adm-card">
            <h2 className="adm-card-title">QR Codes</h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Preview</th>
                    <th>Label</th>
                    <th>Code</th>
                    <th>Scans</th>
                    <th>Status</th>
                    <th>Downloads &amp; Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {biz.qrCodes.map((qr) => {
                    const isVedaPrimaryQr =
                      biz.slug === "veda-clothing" && qr.code === "veda-main";
                    const previewSrc = isVedaPrimaryQr
                      ? "/veda-clothing-google-search-qr.png"
                      : `/api/admin/businesses/${biz.id}/qr-codes/${qr.id}/download?format=svg&size=128`;
                    const pngHref = isVedaPrimaryQr
                      ? "/veda-clothing-google-search-qr.png"
                      : `/api/admin/businesses/${biz.id}/qr-codes/${qr.id}/download?format=png&size=512`;

                    return (
                    <tr key={qr.id}>
                      <td>
                        <img
                          src={previewSrc}
                          alt={qr.label}
                          width={56}
                          height={56}
                          style={{ objectFit: "contain" }}
                        />
                      </td>
                      <td>
                        <strong>{qr.label}</strong>
                      </td>
                      <td>
                        <code>/q/{qr.code}</code>
                        <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>
                          Slug route: <code>/r/{biz.slug}</code>
                        </div>
                      </td>
                      <td>{qr.scanCount}</td>
                      <td>
                        <span
                          className={`adm-badge ${
                            qr.isActive ? "adm-badge-green" : "adm-badge-gray"
                          }`}
                        >
                          {qr.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <a
                            href={pngHref}
                            download={
                              isVedaPrimaryQr
                                ? "veda-clothing-google-search-qr.png"
                                : undefined
                            }
                            className="adm-btn adm-btn-secondary"
                          >
                            PNG
                          </a>
                          <a
                            href={`/api/admin/businesses/${biz.id}/qr-codes/${qr.id}/download?format=svg&size=512`}
                            className="adm-btn adm-btn-secondary"
                          >
                            SVG
                          </a>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary"
                            onClick={() => toggleQrActive(qr.id, !qr.isActive)}
                          >
                            {qr.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary"
                            onClick={() => regenerateQrCode(qr.id)}
                          >
                            Regenerate
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "keywords" && (
        <div>
          <div className="adm-note">
            Keywords provide verified business context only. Approved active keywords:{" "}
            <strong>{biz.keywords.filter((k) => k.isActive && k.isApproved).length}</strong>{" "}
            (minimum target: 100) · Total suggestions served:{" "}
            <strong>{biz.suggestionUsageCount ?? 0}</strong>.
          </div>

          <div className="adm-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h2 className="adm-card-title" style={{ marginBottom: 4 }}>Weekly Keyword Refresh Status</h2>
                {biz.keywordRefreshLogs && biz.keywordRefreshLogs[0] ? (
                  <p className="adm-subtitle" style={{ margin: 0 }}>
                    Last refresh: {new Date(biz.keywordRefreshLogs[0].executedAt).toLocaleString()} ·
                    Next scheduled: {new Date(biz.keywordRefreshLogs[0].nextScheduledAt).toLocaleString()} ·
                    Status: <strong>{biz.keywordRefreshLogs[0].status}</strong>
                  </p>
                ) : (
                  <p className="adm-subtitle" style={{ margin: 0 }}>No refresh runs logged yet.</p>
                )}
              </div>
              <button
                type="button"
                className="adm-btn adm-btn-secondary"
                onClick={runKeywordRefreshNow}
              >
                Run Refresh Now
              </button>
            </div>
          </div>
          <form onSubmit={addKeyword} className="adm-card">
            <h2 className="adm-card-title">Add Business Keyword</h2>
            <div className="adm-form-grid">
              <div className="adm-field">
                <label className="adm-label">Keyword / Product / Service</label>
                <input
                  required
                  className="adm-input"
                  value={kwText}
                  onChange={(e) => setKwText(e.target.value)}
                  placeholder="fabric quality"
                />
              </div>
              <div className="adm-field">
                <label className="adm-label">Category Tag</label>
                <input
                  className="adm-input"
                  value={kwTag}
                  onChange={(e) => setKwTag(e.target.value)}
                  placeholder="product"
                />
              </div>
              <div className="adm-field">
                <label className="adm-label">Relevance Weight (1–10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  className="adm-input"
                  value={kwWeight}
                  onChange={(e) => setKwWeight(Number(e.target.value))}
                />
              </div>
            </div>
            <button type="submit" className="adm-btn adm-btn-primary">
              Save Keyword
            </button>
          </form>

          <div className="adm-card">
            <h2 className="adm-card-title">Configured Keywords</h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Keyword</th>
                    <th>Category</th>
                    <th>Weight</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {biz.keywords.map((kw) => (
                    <tr key={kw.id}>
                      <td>{kw.keyword}</td>
                      <td>{kw.categoryTag ?? "—"}</td>
                      <td>{kw.weight}</td>
                      <td>
                        <span
                          className={`adm-badge ${
                            kw.isActive && kw.isApproved ? "adm-badge-green" : "adm-badge-gray"
                          }`}
                        >
                          {kw.isActive ? (kw.isApproved ? "Approved" : "Pending") : "Disabled"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary"
                            onClick={() => toggleKeywordActive(kw.id, !kw.isActive)}
                          >
                            {kw.isActive ? "Disable" : "Enable"}
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary"
                            onClick={() => deleteKeyword(kw.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "questions" && (
        <div>
          <form onSubmit={addQuestion} className="adm-card">
            <h2 className="adm-card-title">Add Feedback Question</h2>
            <div className="adm-field">
              <label className="adm-label">Question Prompt</label>
              <input
                required
                className="adm-input"
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="How was the clothing quality?"
              />
            </div>
            <div className="adm-form-grid">
              <div className="adm-field">
                <label className="adm-label">Input Type</label>
                <select
                  className="adm-select"
                  value={qType}
                  onChange={(e) =>
                    setQType(e.target.value as "CHIPS" | "TEXT" | "SINGLE_SELECT")
                  }
                >
                  <option value="CHIPS">Multi-Select Chips</option>
                  <option value="SINGLE_SELECT">Single Select</option>
                  <option value="TEXT">Short Text</option>
                </select>
              </div>
              {qType !== "TEXT" && (
                <div className="adm-field">
                  <label className="adm-label">Options (comma-separated)</label>
                  <input
                    className="adm-input"
                    value={qOptions}
                    onChange={(e) => setQOptions(e.target.value)}
                    placeholder="Fabric quality, Fitting, Helpful staff"
                  />
                </div>
              )}
            </div>
            <div className="adm-field">
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={qRequired}
                  onChange={(e) => setQRequired(e.target.checked)}
                />
                Required question
              </label>
            </div>
            <button type="submit" className="adm-btn adm-btn-primary">
              Add Question
            </button>
          </form>

          <div className="adm-card">
            <h2 className="adm-card-title">Business Questions</h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Prompt</th>
                    <th>Type</th>
                    <th>Required</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {biz.feedbackQuestions.map((q) => (
                    <tr key={q.id}>
                      <td>{q.sortOrder}</td>
                      <td>{q.promptText}</td>
                      <td>{q.inputType}</td>
                      <td>{q.isRequired ? "Required" : "Optional"}</td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary"
                            onClick={() => moveQuestion(q.id, -1)}
                          >
                            Up
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary"
                            onClick={() => moveQuestion(q.id, 1)}
                          >
                            Down
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary"
                            onClick={() => deleteQuestion(q.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "assistant" && (
        <form onSubmit={saveAssistantSettings} className="adm-card">
          <h2 className="adm-card-title">Review Assistant Configuration</h2>
          <div className="adm-note">
            SmartQR assists customers in expressing their genuine experience. Uploading
            pre-written or fabricated positive reviews for distribution is disabled by
            policy.
          </div>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label className="adm-label">Maximum Suggestions (3–4)</label>
              <input
                type="number"
                min={3}
                max={4}
                className="adm-input"
                value={draftCount}
                onChange={(e) => setDraftCount(Number(e.target.value))}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Maximum Draft Length (chars)</label>
              <input
                type="number"
                min={120}
                max={1000}
                className="adm-input"
                value={maxDraftLength}
                onChange={(e) => setMaxDraftLength(Number(e.target.value))}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Language Preference</label>
              <select
                className="adm-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="en">English (en)</option>
                <option value="en-IN">English - India (en-IN)</option>
                <option value="hi">Hindi (hi)</option>
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">AI Provider</label>
              <select
                className="adm-select"
                value={aiProvider}
                onChange={(e) => setAiProvider(e.target.value)}
              >
                <option value="auto">Auto (Gemini if configured, else Grounded)</option>
                <option value="gemini">Google Gemini</option>
                <option value="template">Grounded Template Engine</option>
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Writing Tone</label>
              <select
                className="adm-select"
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
              >
                <option value="natural_warm">Natural &amp; Warm</option>
                <option value="professional">Professional</option>
                <option value="friendly_casual">Friendly &amp; Casual</option>
                <option value="concise">Concise</option>
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Max Regenerations per Session</label>
              <input
                type="number"
                min={1}
                max={10}
                className="adm-input"
                value={maxDraftRegens}
                onChange={(e) => setMaxDraftRegens(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="adm-field">
            <label className="adm-label">Business-Specific Writing Context</label>
            <textarea
              rows={3}
              className="adm-textarea"
              value={contextSummary}
              onChange={(e) => setContextSummary(e.target.value)}
              placeholder="Describe the business accurately so drafts stay grounded..."
            />
          </div>

          <div className="adm-field">
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
              <input
                type="checkbox"
                checked={allowCustomEdit}
                onChange={(e) => setAllowCustomEdit(e.target.checked)}
              />
              Allow customers to edit selected drafts
            </label>
          </div>

          <button type="submit" className="adm-btn adm-btn-primary">
            Save Assistant Configuration
          </button>
        </form>
      )}
    </div>
  );
}
