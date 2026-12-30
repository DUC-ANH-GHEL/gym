"use client";

import { useState } from "react";
import { AppButton, AppInput, AppTextarea } from "@/components/ui";

export function AdminTemplatesToolbar({
  selectedTemplateId,
  createAction,
  importAction,
}: {
  selectedTemplateId: string | null;
  createAction: (formData: FormData) => Promise<void>;
  importAction: (formData: FormData) => Promise<void>;
}) {
  const [modal, setModal] = useState<"create" | "import" | null>(null);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-black leading-tight text-[#F9FAFB]">Template lịch</h1>
          <p className="mt-0.5 text-[12px] font-semibold text-[#8B919B]">Quản lý mẫu lịch tập và bài theo từng ngày.</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setModal("import")}
            className="min-h-[38px] rounded-[12px] border border-[#252A33] bg-[#14171D] px-3 text-[12px] font-bold text-[#D1D5DB] transition hover:border-[#C8F31D]/50"
          >
            Nhập JSON
          </button>
          <a
            href="/api/admin/templates/export"
            download
            className="inline-flex min-h-[38px] items-center rounded-[12px] border border-[#252A33] bg-[#14171D] px-3 text-[12px] font-bold text-[#D1D5DB] transition hover:border-[#C8F31D]/50"
          >
            Xuất tất cả
          </a>
          {selectedTemplateId ? (
            <a
              href={`/api/admin/templates/export?template=${encodeURIComponent(selectedTemplateId)}`}
              download
              className="inline-flex min-h-[38px] items-center rounded-[12px] border border-[#252A33] bg-[#14171D] px-3 text-[12px] font-bold text-[#D1D5DB] transition hover:border-[#C8F31D]/50"
            >
              Xuất mẫu này
            </a>
          ) : null}
          <button
            type="button"
            data-qa="template-create"
            onClick={() => setModal("create")}
            className="min-h-[38px] rounded-[12px] bg-[#C8F31D] px-3.5 text-[12px] font-black text-[#0A0B0D] transition active:scale-95"
          >
            + Tạo mẫu
          </button>
        </div>
      </div>

      {modal === "create" ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-[460px] rounded-[22px] border border-[#232730] bg-[#0E1014] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-black text-[#F9FAFB]">Tạo mẫu lịch mới</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-full border border-[#2A2F36] bg-[#16191F] px-3 py-1 text-[12px] font-bold text-[#F4F5F7]"
              >
                Đóng
              </button>
            </div>
            <form action={createAction} className="space-y-3">
              <AppInput name="name" placeholder="Tên mẫu, ví dụ 5 buổi mỗi tuần" required className="border-[#252A33] bg-[#14171D]" />
              <AppTextarea name="description" rows={3} placeholder="Mô tả ngắn" className="border-[#252A33] bg-[#14171D]" />
              <div className="grid grid-cols-2 gap-2">
                <AppInput name="sessionsPerWeek" type="number" placeholder="Số buổi" inputMode="numeric" className="border-[#252A33] bg-[#14171D]" />
                <AppInput name="sortOrder" type="number" placeholder="Thứ tự" inputMode="numeric" className="border-[#252A33] bg-[#14171D]" />
              </div>
              <label className="flex min-h-[46px] items-center gap-2.5 rounded-[14px] border border-[#1F2329] bg-[#14171D] px-3.5 text-[13px] font-semibold text-[#F4F5F7]">
                <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 shrink-0 accent-[#C8F31D]" />
                Hiện trong danh sách chọn mẫu
              </label>
              <AppButton className="w-full" pendingLabel="Đang tạo...">
                Tạo mẫu
              </AppButton>
            </form>
          </div>
        </div>
      ) : null}

      {modal === "import" ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-[460px] rounded-[22px] border border-[#232730] bg-[#0E1014] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-black text-[#F9FAFB]">Nhập mẫu từ JSON</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-full border border-[#2A2F36] bg-[#16191F] px-3 py-1 text-[12px] font-bold text-[#F4F5F7]"
              >
                Đóng
              </button>
            </div>
            <form action={importAction} className="space-y-3">
              <p className="text-[12px] leading-5 text-[#9CA3AF]">
                Mẫu nhập vào luôn được thêm mới (trùng tên tự thêm số), không ghi đè mẫu hiện có. Bài chưa có trong kho sẽ tự được tạo.
              </p>
              <input
                type="file"
                name="file"
                accept="application/json,.json"
                required
                className="block w-full text-[13px] text-[#B6BBC4] file:mr-3 file:rounded-[10px] file:border-0 file:bg-[#1B1E23] file:px-3 file:py-2 text-[12px] file:font-black file:text-[#F4F5F7]"
              />
              <AppButton className="w-full" pendingLabel="Đang nhập...">
                Nhập JSON
              </AppButton>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
