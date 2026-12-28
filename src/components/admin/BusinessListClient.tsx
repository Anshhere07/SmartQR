"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

interface BusinessRow {
  id: string;
  name: string;
  slug: string;
  category: string;
  location: string;
  googleReviewUrl: string | null;
  isActive: boolean;
  _count: {
    qrCodes: number;
    feedbackSessions: number;
  };
}

interface BusinessListClientProps {
  initialBusinesses: BusinessRow[];
  isSuperAdmin: boolean;
}

export function BusinessListClient({
  initialBusinesses,
  isSuperAdmin,
}: BusinessListClientProps) {
  const router = useRouter();
  const [businesses, setBusinesses] = useState(initialBusinesses);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          category,
          location,
          googleReviewUrl: googleReviewUrl.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        business?: BusinessRow;
        error?: string;
      };
      if (!res.ok || !json.business) {
        throw new Error(json.error ?? "Failed to create business");
      }
      setBusinesses((prev) => [
        {
          ...json.business!,
          _count: { qrCodes: 0, feedbackSessions: 0 },
        },
        ...prev,
      ]);
      setShowCreate(false);
      setName("");
      setSlug("");
      setCategory("");
      setLocation("");
      setGoogleReviewUrl("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create business");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="adm-header">
        <div>
          <h1 className="adm-title">Businesses</h1>
          <p className="adm-subtitle">
            Onboard and configure independent businesses with zero code changes.
          </p>
        </div>
        {isSuperAdmin && (
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? "Cancel" : "+ Add New Business"}
          </button>
        )}
      </div>

      {showCreate && isSuperAdmin && (
        <form onSubmit={handleCreate} className="adm-card">
          <h2 className="adm-card-title">Add New Business</h2>
          {error && <div className="adm-error">{error}</div>}
          <div className="adm-form-grid">
            <div className="adm-field">
              <label className="adm-label">Business Name</label>
              <input
                required
                className="adm-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="GastroClinic27"
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Unique Slug</label>
              <input
                required
                className="adm-input"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="gastroclinic27"
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Category</label>
              <input
                required
                className="adm-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Healthcare / Gastroenterology"
              />
            </div>
            <div className="adm-field">
              <label className="adm-label">Location</label>
              <input
                required
                className="adm-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Gurugram, Haryana, India"
              />
            </div>
          </div>
          <div className="adm-field">
            <label className="adm-label">Google Review URL (Optional)</label>
            <input
              type="url"
              className="adm-input"
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              placeholder="https://g.page/r/..."
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="adm-btn adm-btn-primary"
          >
            {saving ? "Creating..." : "Create Business"}
          </button>
        </form>
      )}

      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Category</th>
                <th>Location</th>
                <th>Status</th>
                <th>QR Codes</th>
                <th>Sessions</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {businesses.map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.name}</strong>
                  </td>
                  <td>
                    <code>/r/{b.slug}</code>
                  </td>
                  <td>{b.category}</td>
                  <td>{b.location}</td>
                  <td>
                    <span
                      className={`adm-badge ${
                        b.isActive ? "adm-badge-green" : "adm-badge-gray"
                      }`}
                    >
                      {b.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>{b._count.qrCodes}</td>
                  <td>{b._count.feedbackSessions}</td>
                  <td>
                    <Link
                      href={`/admin/businesses/${b.id}`}
                      className="adm-btn adm-btn-secondary"
                    >
                      Configure
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
