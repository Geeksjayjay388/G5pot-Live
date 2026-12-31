"use client";

import { useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Upload, X, Loader2, Image as ImageIcon } from "lucide-react";
import { uploadAdminImage } from "@/lib/admin-upload";

export default function AdminImagePicker({
  label = "Picture",
  value,
  onChange,
  supabase,
  accessToken,
  folder,
}: {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  supabase: SupabaseClient;
  accessToken?: string;
  folder: "gallery" | "products" | "events";
  galleryUrls?: { id: string; title: string; imageUrl: string }[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function processFile(file: File | undefined) {
    if (!file) return;
    setErr(null);
    setUploading(true);
    try {
      const result = await uploadAdminImage(supabase, accessToken, file, folder);
      if (result.error || !result.url) {
        setErr(result.error || "Upload failed.");
        return;
      }
      onChange(result.url);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="admin-image-picker">
      <div className="admin-picker-head">
        <span className="eyebrow">{label}</span>
        {value && (
          <button
            type="button"
            className="section-link"
            style={{ fontSize: "0.68rem" }}
            onClick={() => {
              onChange("");
              setErr(null);
            }}
          >
            <X size={12} /> Remove Picture
          </button>
        )}
      </div>

      <div className="admin-picker-body">
        <div
          className={`admin-dropzone ${dragging ? "is-dragging" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            processFile(e.dataTransfer.files?.[0]);
          }}
        >
          {value ? (
            <div className="admin-preview-frame">
              <img
                src={value}
                alt="Selected preview"
                className="admin-preview-img"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                className="btn btn-glass btn-sm admin-replace-btn"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <Loader2 size={13} className="spin-icon" /> : <Upload size={13} />}
                {uploading ? "Uploading..." : "Change Photo"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="admin-drop-trigger"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 size={20} className="spin-icon" color="#f2f0eb" />
              ) : (
                <ImageIcon size={20} color="#bcb9b2" />
              )}
              <span style={{ color: "var(--white)", fontWeight: 600, fontSize: "0.86rem" }}>
                {uploading ? "Uploading picture..." : "Upload Picture or Drag & Drop"}
              </span>
              <span className="mono" style={{ color: "var(--grey)", fontSize: "0.7rem" }}>
                JPG, PNG, or WebP up to 5MB
              </span>
            </button>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            style={{ display: "none" }}
            onChange={(e) => processFile(e.target.files?.[0])}
          />
        </div>

        <div className="admin-picker-meta">
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={`img-url-${folder}`}>Or paste image URL</label>
            <input
              id={`img-url-${folder}`}
              type="text"
              value={value}
              onChange={(e) => {
                setErr(null);
                onChange(e.target.value);
              }}
              placeholder="https://... or /api/media/..."
            />
          </div>

          {err && (
            <p className="notice notice-error" style={{ padding: "0.65rem 0.85rem", fontSize: "0.8rem" }}>
              {err}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
