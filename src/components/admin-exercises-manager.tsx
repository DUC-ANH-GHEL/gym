"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { ExerciseMediaPreview } from "@/components/exercise-media-preview";
import { ImageUpload } from "@/components/image-upload";
import { AppButton, AppInput, AppSelect, AppTextarea, PendingButton } from "@/components/ui";
import {
  EQUIPMENT_TYPES,
  EXERCISE_TIERS,
  MOVEMENT_PATTERNS,
} from "@/lib/exercise-classification";
import { EXERCISE_PLACEHOLDER_SRC, type ExerciseMedia } from "@/lib/exercise-media";
import { getUploadPolicy, type UploadKind, validateUploadFile } from "@/lib/media-upload-policy";

export type AdminExerciseRow = {
  id: string;
  slug: string;
  name: string;
  muscleGroup: string | null;
  imageUrl: string | null;
  animationUrl: string | null;
  defaultWeightKg: number | null;
  sortOrder: number;
  note: string | null;
  isActive: boolean;
  movementPattern: string;
  movementPatternLabel: string;
  exerciseTier: string;
  exerciseTierLabel: string;
  equipment: string;
  equipmentLabel: string;
  hasImage: boolean;
  hasGif: boolean;
};

const MUSCLE_GROUPS = [
  "Ngực",
  "Lưng",
  "Xô",
  "Lưng dưới",
  "Vai",
  "Cầu vai",
  "Tay trước",
  "Tay sau",
  "Cẳng tay",
  "Đùi trước",
  "Đùi sau",
  "Đùi trong",
  "Mông",
  "Bắp chân",
  "Bụng",
  "Cơ liên sườn",
  "Cardio",
  "Full body",
  "Stretching",
];

type FilterKey = "all" | "missing-image" | "missing-gif" | "hidden";

function getPreviewMedia(item: { imageUrl: string | null; animationUrl: string | null; hasImage: boolean; hasGif: boolean }): ExerciseMedia {
  if (item.hasGif && item.animationUrl) {
    return { src: item.animationUrl, kind: "animation", isPlaceholder: false };
  }
  if (item.hasImage && item.imageUrl) {
    return { src: item.imageUrl, kind: "image", isPlaceholder: false };
  }
  return { src: EXERCISE_PLACEHOLDER_SRC, kind: "placeholder", isPlaceholder: true };
}

export function AdminExercisesManager({
  initialItems,
  initialSearch = "",
  initialStatus,
  saveAction,
  updateAction,
  toggleActiveAction,
  backfillAction,
}: {
  initialItems: AdminExerciseRow[];
  initialSearch?: string;
  initialStatus?: string;
  saveAction: (formData: FormData) => Promise<void>;
  updateAction: (formData: FormData) => Promise<void>;
  toggleActiveAction: (formData: FormData) => Promise<void>;
  backfillAction: (formData: FormData) => Promise<void>;
}) {
  const [items, setItems] = useState<AdminExerciseRow[]>(initialItems);
  const [query, setQuery] = useState(initialSearch);
  const [filter, setFilter] = useState<FilterKey>(
    initialStatus === "missing-image" || initialStatus === "missing-gif" || initialStatus === "hidden"
      ? initialStatus
      : "all",
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Media upload state inside Edit Drawer
  const [uploadingKind, setUploadingKind] = useState<UploadKind | null>(null);
  const [datasetFolder, setDatasetFolder] = useState("");
  const [datasetBusy, setDatasetBusy] = useState(false);
  const [mediaNotice, setMediaNotice] = useState("");

  const editingItem = useMemo(() => items.find((item) => item.id === editingId) ?? null, [items, editingId]);

  const counts = useMemo(() => {
    return {
      all: items.length,
      missingImage: items.filter((i) => !i.hasImage).length,
      missingGif: items.filter((i) => !i.hasGif).length,
      hidden: items.filter((i) => !i.isActive).length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "missing-image" && item.hasImage) return false;
      if (filter === "missing-gif" && item.hasGif) return false;
      if (filter === "hidden" && item.isActive) return false;
      if (q) {
        const hay = `${item.name} ${item.slug} ${item.muscleGroup ?? ""} ${item.note ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, query]);

  function openEditDrawer(id: string) {
    setEditingId(id);
    setDatasetFolder("");
    setMediaNotice("");
  }

  function patchItemMedia(id: string, nextImageUrl: string | null, nextAnimationUrl: string | null) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const imageUrl = nextImageUrl ?? item.imageUrl;
        const animationUrl = nextAnimationUrl ?? item.animationUrl;
        const hasImage = Boolean(imageUrl && imageUrl !== EXERCISE_PLACEHOLDER_SRC);
        const hasGif = Boolean(animationUrl);
        return { ...item, imageUrl, animationUrl, hasImage, hasGif };
      }),
    );
  }

  async function handleDirectUpload(event: ChangeEvent<HTMLInputElement>, kind: UploadKind) {
    if (!editingItem) return;
    const file = event.target.files?.[0];
    if (!file) return;

    const validation = validateUploadFile(file, kind);
    if (!validation.ok) {
      setMediaNotice(validation.error);
      event.target.value = "";
      return;
    }

    setUploadingKind(kind);
    setMediaNotice(kind === "animation" ? "Đang tải GIF lên..." : "Đang tải ảnh lên...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadJson = (await uploadRes.json()) as { secure_url?: string; error?: string };
      if (!uploadRes.ok || !uploadJson.secure_url) {
        throw new Error(uploadJson.error || "Không tải được file.");
      }

      const saveRes = await fetch("/api/admin/exercise-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: editingItem.slug,
          action: "manual-update",
          mediaKind: kind,
          mediaUrl: uploadJson.secure_url,
        }),
      });
      const saveJson = (await saveRes.json()) as {
        error?: string;
        message?: string;
        imageUrl?: string | null;
        animationUrl?: string | null;
      };
      if (!saveRes.ok) {
        throw new Error(saveJson.error || "Không cập nhật được media.");
      }

      patchItemMedia(editingItem.id, saveJson.imageUrl ?? null, saveJson.animationUrl ?? null);
      setMediaNotice(saveJson.message || (kind === "animation" ? "Đã cập nhật GIF." : "Đã cập nhật ảnh."));
    } catch (error) {
      setMediaNotice(error instanceof Error ? error.message : "Upload thất bại.");
    } finally {
      setUploadingKind(null);
      event.target.value = "";
    }
  }

  async function handleDatasetSeed() {
    if (!editingItem) return;
    const folder = datasetFolder.trim();
    if (!folder) {
      setMediaNotice("Nhập tên folder free-exercise-db trước.");
      return;
    }
    setDatasetBusy(true);
    setMediaNotice("Đang cập nhật từ dataset...");
    try {
      const res = await fetch("/api/admin/exercise-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: editingItem.slug, datasetFolderName: folder, action: "update" }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        imageUrl?: string | null;
        animationUrl?: string | null;
      };
      if (!res.ok) {
        throw new Error(json.error || "Không xử lý được folder này.");
      }
      patchItemMedia(editingItem.id, json.imageUrl ?? null, json.animationUrl ?? null);
      setMediaNotice(json.message || "Đã cập nhật media từ dataset.");
    } catch (error) {
      setMediaNotice(error instanceof Error ? error.message : "Không gọi được công cụ media.");
    } finally {
      setDatasetBusy(false);
    }
  }

  const filterButtons: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "Tất cả", count: counts.all },
    { key: "missing-image", label: "Thiếu ảnh", count: counts.missingImage },
    { key: "missing-gif", label: "Thiếu GIF", count: counts.missingGif },
    { key: "hidden", label: "Đang ẩn", count: counts.hidden },
  ];

  const imagePolicy = getUploadPolicy("image");
  const gifPolicy = getUploadPolicy("animation");

  return (
    <div className="space-y-4">
      {/* Compact Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <AppInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên bài, nhóm cơ, slug..."
            className="min-h-[42px] max-w-[400px] border-[#252A33] bg-[#14171D] text-[14px]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <form action={backfillAction}>
            <PendingButton
              className="min-h-[40px] rounded-[12px] border border-[#252A33] bg-[#14171D] px-3 text-[12px] font-bold text-[#D1D5DB] transition hover:border-[#C8F31D]/50"
              pendingLabel="Đang phân loại..."
            >
              Phân loại tự động
            </PendingButton>
          </form>
          <a
            href="/api/admin/exercises/export"
            download
            className="inline-flex min-h-[40px] items-center rounded-[12px] border border-[#252A33] bg-[#14171D] px-3 text-[12px] font-bold text-[#D1D5DB] transition hover:border-[#C8F31D]/50"
          >
            Xuất JSON
          </a>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[40px] rounded-[12px] bg-[#C8F31D] px-3.5 text-[12px] font-black text-[#0A0B0D] transition active:scale-95"
          >
            + Thêm bài
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterButtons.map((btn) => {
          const active = filter === btn.key;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => setFilter(btn.key)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-black transition ${
                active
                  ? "border-[#C8F31D] bg-[#C8F31D] text-[#0A0B0D]"
                  : "border-[#252A33] bg-[#14171D] text-[#9CA3AF] hover:text-[#F4F5F7]"
              }`}
            >
              <span>{btn.label}</span>
              <span className={`text-[11px] tabular-nums ${active ? "text-[#0A0B0D]/75" : "text-[#6B7280]"}`}>
                {btn.count}
              </span>
            </button>
          );
        })}
        <span className="ml-auto text-[12px] font-semibold text-[#8B919B]">Hiển thị {filtered.length} bài</span>
      </div>

      {/* Compact List View */}
      {filtered.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-[#2A2F36] bg-[#131519] p-6 text-center text-[13px] font-semibold text-[#8B919B]">
          Không có bài tập nào khớp bộ lọc.
        </div>
      ) : (
        <div className="overflow-hidden rounded-[18px] border border-[#1F2329] bg-[#131519]">
          {filtered.map((item) => {
            const media = getPreviewMedia(item);
            return (
              <div
                key={item.id}
                className={`flex flex-wrap items-center gap-3 border-b border-white/5 px-3.5 py-2.5 last:border-b-0 transition hover:bg-[#171B22] sm:flex-nowrap ${
                  item.isActive ? "" : "opacity-60"
                }`}
              >
                <div className="h-12 w-16 shrink-0 overflow-hidden rounded-[10px] border border-[#252A33] bg-[#0A0B0D]">
                  <ExerciseMediaPreview
                    media={media}
                    alt={item.name}
                    width={96}
                    height={72}
                    imageClassName="h-12 w-16 object-cover"
                    placeholderClassName="flex h-12 w-16 items-center justify-center text-[10px] font-bold text-[#6B7280]"
                    placeholderLabel="Trống"
                    buttonClassName="block h-12 w-16"
                    sizes="64px"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[14px] font-black text-[#F9FAFB]">{item.name}</p>
                    {!item.isActive ? (
                      <span className="shrink-0 rounded-full bg-[#3B0C0C] px-2 py-0.5 text-[10px] font-black text-[#FCA5A5]">
                        Đã ẩn
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] font-semibold text-[#8B919B]">
                    <span className="text-[#C8F31D]">{item.muscleGroup || "Chưa nhóm cơ"}</span>
                    {" · "}
                    {item.defaultWeightKg ?? 0} kg
                    {" · "}
                    {item.movementPatternLabel} · {item.equipmentLabel}
                  </p>
                </div>

                <div className="hidden shrink-0 items-center gap-1.5 md:flex">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                      item.hasImage ? "bg-[#C8F31D]/12 text-[#C8F31D]" : "bg-[#3B0C0C] text-[#FCA5A5]"
                    }`}
                  >
                    {item.hasImage ? "Ảnh ✓" : "Thiếu ảnh"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                      item.hasGif ? "bg-[#C8F31D]/12 text-[#C8F31D]" : "bg-[#2A1F08] text-[#FCD34D]"
                    }`}
                  >
                    {item.hasGif ? "GIF ✓" : "Thiếu GIF"}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditDrawer(item.id)}
                    className="min-h-[34px] rounded-[10px] border border-[#2A2F36] bg-[#181D26] px-3 text-[12px] font-black text-[#F4F5F7] transition hover:border-[#C8F31D]/50 active:scale-95"
                  >
                    Sửa / Media
                  </button>
                  <form action={toggleActiveAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="isActive" value={item.isActive ? "" : "on"} />
                    <PendingButton
                      className="min-h-[34px] rounded-[10px] border border-[#252A33] bg-[#14171D] px-2.5 text-[12px] font-bold text-[#9CA3AF] hover:text-[#F4F5F7]"
                      pendingLabel="..."
                    >
                      {item.isActive ? "Ẩn" : "Hiện"}
                    </PendingButton>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Slide-over Edit Drawer (Unified Metadata + Media) */}
      {editingItem ? (
        <div
          className="fixed inset-0 z-[70] flex justify-end bg-black/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingId(null)}
        >
          <div
            className="flex h-full w-full max-w-[460px] flex-col border-l border-[#232730] bg-[#0E1014] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#1F2329] px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase text-[#C8F31D]">Sửa bài tập &amp; Media</p>
                <h3 className="truncate text-[16px] font-black text-[#F9FAFB]">{editingItem.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="shrink-0 rounded-full border border-[#2A2F36] bg-[#16191F] px-3 py-1 text-[12px] font-bold text-[#F4F5F7]"
              >
                Đóng
              </button>
            </div>

            <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto p-5">
              {/* Section 1: Media Upload & Dataset Seed */}
              <div className="space-y-3">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#8B919B]">1. Media (Ảnh &amp; GIF)</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-2 rounded-[14px] border border-[#232730] bg-[#14171D] p-2.5">
                    {editingItem.hasImage && editingItem.imageUrl ? (
                      <ExerciseMediaPreview
                        media={{ src: editingItem.imageUrl, kind: "image", isPlaceholder: false }}
                        alt={editingItem.name}
                        width={220}
                        height={140}
                        imageClassName="h-24 w-full rounded-[10px] object-cover"
                        placeholderClassName="hidden"
                        buttonClassName="block w-full rounded-[10px]"
                        sizes="200px"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center rounded-[10px] border border-dashed border-[#2A2F36] bg-[#0A0B0D] text-[11px] font-bold text-[#8B919B]">
                        Chưa có ảnh
                      </div>
                    )}
                    <label className="flex min-h-[36px] cursor-pointer items-center justify-center rounded-[10px] border border-[#2A2F36] bg-[#1B1F27] px-2 text-[11px] font-black text-[#F4F5F7]">
                      {uploadingKind === "image" ? "Đang tải..." : "Upload Ảnh"}
                      <input
                        type="file"
                        accept={imagePolicy.accept}
                        disabled={uploadingKind !== null}
                        onChange={(e) => handleDirectUpload(e, "image")}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="space-y-2 rounded-[14px] border border-[#232730] bg-[#14171D] p-2.5">
                    {editingItem.hasGif && editingItem.animationUrl ? (
                      <ExerciseMediaPreview
                        media={{ src: editingItem.animationUrl, kind: "animation", isPlaceholder: false }}
                        alt={editingItem.name}
                        width={220}
                        height={140}
                        imageClassName="h-24 w-full rounded-[10px] object-cover"
                        placeholderClassName="hidden"
                        buttonClassName="block w-full rounded-[10px]"
                        sizes="200px"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center rounded-[10px] border border-dashed border-[#2A2F36] bg-[#0A0B0D] text-[11px] font-bold text-[#FCD34D]">
                        Chưa có GIF
                      </div>
                    )}
                    <label className="flex min-h-[36px] cursor-pointer items-center justify-center rounded-[10px] bg-[#C8F31D] px-2 text-[11px] font-black text-[#0A0B0D]">
                      {uploadingKind === "animation" ? "Đang tải..." : "Upload GIF"}
                      <input
                        type="file"
                        accept={gifPolicy.accept}
                        disabled={uploadingKind !== null}
                        onChange={(e) => handleDirectUpload(e, "animation")}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <details className="rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 py-2">
                  <summary className="cursor-pointer list-none text-[11px] font-bold text-[#9CA3AF]">
                    Nạp nhanh từ folder free-exercise-db ({editingItem.slug})
                  </summary>
                  <div className="mt-2 flex gap-2">
                    <AppInput
                      value={datasetFolder}
                      onChange={(e) => setDatasetFolder(e.target.value)}
                      placeholder="Tên folder dataset..."
                      className="min-h-[38px] flex-1 border-[#252A33] bg-[#0A0B0D] text-[12px]"
                    />
                    <button
                      type="button"
                      disabled={datasetBusy}
                      onClick={handleDatasetSeed}
                      className="shrink-0 rounded-[10px] bg-[#C8F31D] px-3 text-[12px] font-black text-[#0A0B0D] disabled:opacity-50"
                    >
                      {datasetBusy ? "..." : "Cập nhật"}
                    </button>
                  </div>
                </details>

                {mediaNotice ? (
                  <p className="rounded-[10px] border border-[#C8F31D]/35 bg-[#17210D] px-3 py-1.5 text-[12px] font-bold text-[#D9F99D]">
                    {mediaNotice}
                  </p>
                ) : null}
              </div>

              {/* Section 2: Metadata Form */}
              <form key={editingItem.id} action={updateAction} className="space-y-3 border-t border-white/5 pt-4">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#8B919B]">2. Metadata &amp; Phân loại</p>
                <input type="hidden" name="id" value={editingItem.id} />
                <input type="hidden" name="imageUrl" value={editingItem.imageUrl || ""} />
                <input type="hidden" name="animationUrl" value={editingItem.animationUrl || ""} />

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#9CA3AF]">Tên bài tập</span>
                  <AppInput name="name" defaultValue={editingItem.name} required className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[14px]" />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#9CA3AF]">Nhóm cơ</span>
                    <AppSelect name="muscleGroup" defaultValue={editingItem.muscleGroup || ""} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[13px]">
                      <option value="">Chọn nhóm cơ</option>
                      {MUSCLE_GROUPS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </AppSelect>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#9CA3AF]">Tạ gợi ý (kg)</span>
                    <AppInput
                      name="defaultWeightKg"
                      type="number"
                      step="0.5"
                      defaultValue={editingItem.defaultWeightKg ?? ""}
                      inputMode="decimal"
                      className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[14px]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#9CA3AF]">Kiểu chuyển động</span>
                  <AppSelect name="movementPattern" defaultValue={editingItem.movementPattern} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[13px]">
                    {MOVEMENT_PATTERNS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </AppSelect>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#9CA3AF]">Hạng bài</span>
                    <AppSelect name="exerciseTier" defaultValue={editingItem.exerciseTier} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[13px]">
                      {EXERCISE_TIERS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </AppSelect>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#9CA3AF]">Dụng cụ</span>
                    <AppSelect name="equipment" defaultValue={editingItem.equipment} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[13px]">
                      {EQUIPMENT_TYPES.map((eq) => (
                        <option key={eq.value} value={eq.value}>
                          {eq.label}
                        </option>
                      ))}
                    </AppSelect>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#9CA3AF]">Thứ tự</span>
                    <AppInput name="sortOrder" type="number" defaultValue={editingItem.sortOrder} className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[14px]" />
                  </label>
                  <label className="mt-5 flex min-h-[40px] items-center gap-2 rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 text-[12px] font-bold text-[#F4F5F7]">
                    <input type="checkbox" name="isActive" defaultChecked={editingItem.isActive} className="h-4 w-4 accent-[#C8F31D]" />
                    Hiện trong kho
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#9CA3AF]">Ghi chú kỹ thuật</span>
                  <AppTextarea name="note" rows={3} defaultValue={editingItem.note || ""} className="border-[#252A33] bg-[#14171D] text-[13px]" />
                </label>

                <div className="pt-2">
                  <AppButton className="min-h-[46px] w-full text-[14px]" pendingLabel="Đang lưu...">
                    Lưu thay đổi
                  </AppButton>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {/* Slide-over Create New Exercise Drawer */}
      {createOpen ? (
        <div
          className="fixed inset-0 z-[70] flex justify-end bg-black/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-[460px] flex-col border-l border-[#232730] bg-[#0E1014] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#1F2329] px-5 py-3.5">
              <div>
                <p className="text-[11px] font-black uppercase text-[#C8F31D]">Kho bài tập</p>
                <h3 className="text-[16px] font-black text-[#F9FAFB]">Thêm bài tập mới</h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-full border border-[#2A2F36] bg-[#16191F] px-3 py-1 text-[12px] font-bold text-[#F4F5F7]"
              >
                Đóng
              </button>
            </div>

            <form action={saveAction} className="no-scrollbar flex-1 space-y-3 overflow-y-auto p-5">
              <AppInput name="name" placeholder="Tên bài tập" required className="border-[#252A33] bg-[#14171D]" />
              <div className="grid grid-cols-2 gap-2">
                <AppSelect name="muscleGroup" defaultValue="" className="border-[#252A33] bg-[#14171D] text-[13px]">
                  <option value="">Nhóm cơ</option>
                  {MUSCLE_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </AppSelect>
                <AppInput name="defaultWeightKg" type="number" step="0.5" placeholder="Tạ gợi ý (kg)" className="border-[#252A33] bg-[#14171D]" />
              </div>
              <AppSelect name="movementPattern" defaultValue="" className="border-[#252A33] bg-[#14171D] text-[13px]">
                <option value="">Kiểu chuyển động (tự động nếu trống)</option>
                {MOVEMENT_PATTERNS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </AppSelect>
              <div className="grid grid-cols-2 gap-2">
                <AppSelect name="exerciseTier" defaultValue="" className="border-[#252A33] bg-[#14171D] text-[13px]">
                  <option value="">Hạng bài (tự động)</option>
                  {EXERCISE_TIERS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </AppSelect>
                <AppSelect name="equipment" defaultValue="" className="border-[#252A33] bg-[#14171D] text-[13px]">
                  <option value="">Dụng cụ (tự động)</option>
                  {EQUIPMENT_TYPES.map((eq) => (
                    <option key={eq.value} value={eq.value}>
                      {eq.label}
                    </option>
                  ))}
                </AppSelect>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <ImageUpload name="imageUrl" kind="image" label="Upload ảnh" />
                <ImageUpload name="animationUrl" kind="animation" label="Upload GIF" />
              </div>
              <AppTextarea name="note" rows={3} placeholder="Ghi chú kỹ thuật" className="border-[#252A33] bg-[#14171D]" />
              <label className="flex min-h-[44px] items-center gap-2.5 rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 text-[13px] font-bold text-[#F4F5F7]">
                <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 accent-[#C8F31D]" />
                Hiện trong kho bài tập
              </label>
              <AppButton className="min-h-[46px] w-full text-[14px]" pendingLabel="Đang lưu...">
                Tạo bài tập
              </AppButton>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
