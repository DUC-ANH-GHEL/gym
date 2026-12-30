"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { AppButton, AppInput, AppSelect, PendingButton } from "@/components/ui";
import { setRestTimerEnabledAction } from "@/lib/profile-actions";

const TIMEZONES = ["Asia/Bangkok", "Asia/Ho_Chi_Minh", "Asia/Singapore", "UTC"];

export type MembershipCountdown = {
  daysLeft: number;
  nextDueLabel: string;
  progressPct: number;
};

export function ProfileView({
  email,
  displayName,
  goal,
  heightCm,
  weightKg,
  bmi,
  bmiLabel,
  timezone,
  membershipStartDate,
  membershipCountdown,
  restTimerEnabled,
  isAdmin,
  error,
  saveProfileAction,
  logoutAction,
}: {
  email: string;
  displayName: string;
  goal: string;
  heightCm: number | null;
  weightKg: number | null;
  bmi: string | null;
  bmiLabel: string | null;
  timezone: string;
  membershipStartDate: string;
  membershipCountdown: MembershipCountdown | null;
  restTimerEnabled: boolean;
  isAdmin: boolean;
  error?: string;
  saveProfileAction: (formData: FormData) => Promise<void>;
  logoutAction: () => Promise<void>;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [timerOn, setTimerOn] = useState(restTimerEnabled);
  const [timerPending, startTimerTransition] = useTransition();

  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || email.slice(0, 2).toUpperCase();

  function handleToggleRest() {
    const next = !timerOn;
    setTimerOn(next);
    startTimerTransition(async () => {
      try {
        await setRestTimerEnabledAction(next);
      } catch {
        setTimerOn(!next);
      }
    });
  }

  return (
    <div className="space-y-3.5">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-[24px] font-black leading-none tracking-[-0.03em] text-[#F4F5F7]">Cá nhân</h1>
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="min-h-[34px] rounded-full border border-[#2A2F36] bg-[#16191F] px-3.5 text-[12px] font-bold text-[#E5E7EB] transition active:scale-95"
        >
          Sửa hồ sơ
        </button>
      </header>

      {error ? (
        <p className="rounded-[14px] border border-[#EF4444]/50 bg-[#EF4444]/10 px-3.5 py-2.5 text-[13px] font-semibold text-[#FCA5A5]">
          {error === "admin-access"
            ? "Tài khoản hiện tại không có quyền admin. Hãy kiểm tra ADMIN_IDENTIFIERS."
            : "Hồ sơ chưa hợp lệ. Kiểm tra lại chiều cao, cân nặng và múi giờ."}
        </p>
      ) : null}

      {/* Profile Hero Card */}
      <section className="space-y-3.5 rounded-[22px] border border-[#1F2329] bg-[#131519] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#C8F31D] text-[17px] font-black text-[#0A0B0D]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-[18px] font-black text-[#F9FAFB]">{displayName || "Người tập"}</h2>
              {isAdmin ? (
                <span className="shrink-0 rounded-full bg-[#C8F31D]/15 px-2 py-0.5 text-[10px] font-black text-[#C8F31D]">
                  Admin
                </span>
              ) : null}
            </div>
            <p className="truncate text-[12px] font-semibold text-[#8B919B]">
              {goal || "Chưa đặt mục tiêu — bấm Sửa hồ sơ để thêm"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[14px] border border-[#1F2329] bg-[#0D0F12] p-2.5 text-center">
            <p className="text-[16px] font-black tabular-nums text-[#F9FAFB]">
              {heightCm ?? "—"} <span className="text-[10px] font-bold text-[#8B919B]">cm</span>
            </p>
            <p className="mt-0.5 text-[10px] font-bold text-[#8B919B]">Chiều cao</p>
          </div>
          <div className="rounded-[14px] border border-[#1F2329] bg-[#0D0F12] p-2.5 text-center">
            <p className="text-[16px] font-black tabular-nums text-[#F9FAFB]">
              {weightKg ?? "—"} <span className="text-[10px] font-bold text-[#8B919B]">kg</span>
            </p>
            <p className="mt-0.5 text-[10px] font-bold text-[#8B919B]">Cân nặng</p>
          </div>
          <div
            className={`rounded-[14px] border p-2.5 text-center ${
              bmi ? "border-[#C8F31D]/25 bg-[#16200E]" : "border-[#1F2329] bg-[#0D0F12]"
            }`}
          >
            <p className={`text-[16px] font-black tabular-nums ${bmi ? "text-[#C8F31D]" : "text-[#8B919B]"}`}>
              {bmi ?? "—"}
            </p>
            <p className={`mt-0.5 text-[10px] font-bold ${bmi ? "text-[#D9F99D]" : "text-[#8B919B]"}`}>
              {bmiLabel ? `BMI ${bmiLabel}` : "BMI"}
            </p>
          </div>
        </div>
      </section>

      {/* Gym Membership Countdown */}
      {membershipCountdown ? (
        <section className="space-y-2 rounded-[20px] border border-[#1F2329] bg-[#131519] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-black text-[#F9FAFB]">Thẻ tập gym hằng tháng</p>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                membershipCountdown.daysLeft <= 3
                  ? "bg-[#3B0C0C] text-[#FCA5A5]"
                  : "bg-[#C8F31D]/15 text-[#C8F31D]"
              }`}
            >
              {membershipCountdown.daysLeft === 0 ? "Đến hạn hôm nay" : `Còn ${membershipCountdown.daysLeft} ngày`}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E222A]">
            <div className="h-full rounded-full bg-[#C8F31D]" style={{ width: `${membershipCountdown.progressPct}%` }} />
          </div>
          <p className="text-[11px] font-semibold text-[#8B919B]">
            Kỳ đóng tiếp theo: {membershipCountdown.nextDueLabel} (nhắc lúc 16:00)
          </p>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="flex w-full items-center justify-between rounded-[20px] border border-dashed border-[#2A2F36] bg-[#131519] px-4 py-3 text-left transition hover:border-[#C8F31D]/45"
        >
          <div>
            <p className="text-[13px] font-black text-[#F4F5F7]">Chưa đặt ngày đóng tiền gym</p>
            <p className="mt-0.5 text-[11px] text-[#8B919B]">Thêm ngày đăng ký để đếm ngược &amp; nhắc hàng tháng</p>
          </div>
          <span className="text-[12px] font-black text-[#C8F31D]">+ Thêm</span>
        </button>
      )}

      {/* Quick Settings */}
      <section className="overflow-hidden rounded-[20px] border border-[#1F2329] bg-[#131519]">
        <div className="flex items-center justify-between gap-3 border-b border-white/5 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[14px] font-black text-[#F9FAFB]">Đồng hồ nghỉ giữa bài</p>
            <p className="text-[11px] font-semibold text-[#8B919B]">Tự đếm ngược &amp; nhắc nghỉ sau mỗi bài</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={timerOn}
            disabled={timerPending}
            onClick={handleToggleRest}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${timerOn ? "bg-[#C8F31D]" : "bg-[#2A2F36]"}`}
          >
            <span
              className={`absolute left-1 top-1 h-5 w-5 rounded-full transition-transform ${
                timerOn ? "translate-x-5 bg-[#0A0B0D]" : "bg-[#9CA3AF]"
              }`}
            />
          </button>
        </div>

        {isAdmin ? (
          <Link
            href="/admin"
            className="flex items-center justify-between border-b border-white/5 px-3.5 py-3 transition active:bg-[#191C22]"
          >
            <div>
              <p className="text-[14px] font-black text-[#C8F31D]">Mở khu Admin</p>
              <p className="text-[11px] font-semibold text-[#8B919B]">Kho bài tập, GIF &amp; Template lịch</p>
            </div>
            <span className="text-[15px] font-black text-[#C8F31D]">→</span>
          </Link>
        ) : null}

        <form action={logoutAction}>
          <PendingButton
            className="flex w-full items-center justify-between px-3.5 py-3 text-left transition active:bg-[#191C22]"
            pendingLabel="Đang đăng xuất..."
          >
            <span className="text-[14px] font-black text-[#FCA5A5]">Đăng xuất</span>
            <span className="truncate text-[12px] font-semibold text-[#8B919B]">{email}</span>
          </PendingButton>
        </form>
      </section>

      {/* Edit Profile Bottom Sheet */}
      {editOpen ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 px-2 pb-[calc(76px+env(safe-area-inset-bottom))] pt-[calc(16px+env(safe-area-inset-top))] backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="w-full max-w-[480px] rounded-t-[24px] border border-[#232730] bg-[#0D0F12] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[17px] font-black text-[#F9FAFB]">Chỉnh sửa hồ sơ</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-full border border-[#2A2F36] bg-[#16191F] px-3 py-1 text-[12px] font-bold text-[#F4F5F7]"
              >
                Đóng
              </button>
            </div>

            <form action={saveProfileAction} className="space-y-3">
              <AppInput name="displayName" defaultValue={displayName} placeholder="Tên hiển thị" className="min-h-[42px] border-[#252A33] bg-[#14171D]" />
              <AppInput name="goal" defaultValue={goal} placeholder="Mục tiêu (vd: Tăng cơ, giảm mỡ)" className="min-h-[42px] border-[#252A33] bg-[#14171D]" />
              <div className="grid grid-cols-2 gap-2">
                <AppInput name="heightCm" type="number" defaultValue={heightCm ?? ""} placeholder="Chiều cao (cm)" className="min-h-[42px] border-[#252A33] bg-[#14171D]" />
                <AppInput name="weightKg" type="number" step="0.5" defaultValue={weightKg ?? ""} placeholder="Cân nặng (kg)" className="min-h-[42px] border-[#252A33] bg-[#14171D]" />
              </div>
              <AppSelect name="timezone" defaultValue={timezone} className="min-h-[42px] border-[#252A33] bg-[#14171D]">
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </AppSelect>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[#8B919B]">Ngày đăng ký phòng gym (nhắc đóng tiền hằng tháng)</span>
                <AppInput
                  name="membershipStartDate"
                  type="date"
                  defaultValue={membershipStartDate}
                  className="min-h-[42px] border-[#252A33] bg-[#14171D]"
                />
              </label>
              <AppButton className="min-h-[46px] w-full text-[14px]" pendingLabel="Đang lưu...">
                Lưu hồ sơ
              </AppButton>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
