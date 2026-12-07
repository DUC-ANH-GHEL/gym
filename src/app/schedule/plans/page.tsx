import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { AppButton, AppCard, AppInput, AppSelect, AppTextarea, PendingButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatIsoWeekLabel } from "@/lib/date";
import {
  getEquipmentLabel,
  getExerciseTierLabel,
  getMovementPatternLabel,
} from "@/lib/exercise-classification";
import { getFriendlyWorkoutTitle } from "@/lib/schedule-summary";
import {
  createBlankUserPlanAction,
  deleteUserPlanAction,
  duplicateUserPlanAction,
  moveUserPlanOrderAction,
  rerollCurrentWeekScheduleAction,
  saveRotationConfigAction,
  toggleUserPlanActiveAction,
} from "@/lib/user-plan-actions";
import { bootstrapUserWorkoutPlansIfNeeded, buildTwoWeekPreview } from "@/lib/user-plans";

type SearchParams = {
  added?: string;
  saved?: string;
  rerolled?: string;
  duplicated?: string;
  deleted?: string;
};

const SHORT_DAY_NAMES: Record<number, string> = {
  0: "CN",
  1: "T2",
  2: "T3",
  3: "T4",
  4: "T5",
  5: "T6",
  6: "T7",
};

const FULL_DAY_NAMES: Record<number, string> = {
  0: "Chủ nhật",
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
};

const MODE_OPTIONS = [
  { value: "HYBRID", label: "Kết hợp: Luân phiên lịch + Xoay bài chuẩn khoa học (Khuyên dùng)" },
  { value: "EXERCISE_ROTATION", label: "Giữ 1 khung lịch, xoay bài thông minh (chống trùng trong tuần & tuần trước)" },
  { value: "PLAN_ROTATION", label: "Chỉ luân phiên giữa các lịch đã nạp theo tuần" },
  { value: "STATIC", label: "Tắt xoay (dùng lịch tuần cố định)" },
] as const;

const INTENSITY_OPTIONS = [
  { value: "BALANCED", label: "Cân bằng — Xoay trong nhóm 3-4 bài tốt nhất để giữ tăng tạ" },
  { value: "CONSERVATIVE", label: "Giữ bài chính — Giữ cố định Compound nặng, chỉ xoay bài phụ" },
  { value: "VARIETY", label: "Đa dạng tối đa — Xoay rộng mọi biến thể tương đương trong kho" },
] as const;

const SOURCE_OPTIONS = [
  { value: "PLANS_THEN_CATALOG", label: "Ưu tiên bài trong các lịch đã nạp, thiếu lấy thêm từ kho bài" },
  { value: "PLANS_ONLY", label: "Chỉ trộn chéo bài nằm trong các lịch bạn đã nạp" },
  { value: "CATALOG", label: "Lấy tự do trong toàn bộ kho bài tương đương" },
] as const;

function getFirstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SchedulePlansPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = (await searchParams) ?? {};
  const params: SearchParams = {
    added: getFirstParam(rawParams.added),
    saved: getFirstParam(rawParams.saved),
    rerolled: getFirstParam(rawParams.rerolled),
    duplicated: getFirstParam(rawParams.duplicated),
    deleted: getFirstParam(rawParams.deleted),
  };

  const user = await requireUser();
  const timezone = user.gymProfile?.timezone || "Asia/Bangkok";
  const now = new Date();

  await bootstrapUserWorkoutPlansIfNeeded(user.id);
  const { context, thisWeek, nextWeek, dayOrder } = await buildTwoWeekPreview(user.id, now, timezone);
  const { config, plansRows } = context;

  let bannerMessage: string | null = null;
  if (params.added === "1") bannerMessage = "Đã nạp thêm lịch vào bộ lịch xoay vòng của bạn.";
  if (params.saved === "applied") bannerMessage = "Đã lưu cấu hình và áp dụng phương án mới cho tuần này.";
  if (params.saved === "1") bannerMessage = "Đã lưu cấu hình xoay vòng.";
  if (params.rerolled === "1") bannerMessage = "Đã xáo phương án mới cho tuần này (các buổi đã tập xong giữ nguyên).";
  if (params.duplicated === "1") bannerMessage = "Đã nhân bản lịch tập.";
  if (params.deleted === "1") bannerMessage = "Đã xóa lịch khỏi bộ sưu tập.";

  return (
    <AppShell>
      <div className="space-y-5">
        <header className="space-y-2">
          <Link href="/schedule" className="inline-flex min-h-[36px] items-center text-[13px] font-black text-[#C8F31D]">
            ← Lịch tập
          </Link>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[28px] font-black leading-none tracking-[-0.04em] text-[#F4F5F7]">Bộ lịch & Xoay vòng</h1>
              <p className="mt-2 text-[14px] leading-5 text-[#B6BBC4]">
                Nạp nhiều lịch vào cùng 1 tài khoản, tự luân phiên theo tuần và xáo biến thể chuẩn sinh cơ học.
              </p>
            </div>
            <Link
              href="/schedule/templates"
              className="shrink-0 rounded-[14px] bg-[#C8F31D] px-3.5 py-2.5 text-[12px] font-black text-[#0A0B0D] active:scale-[0.98]"
            >
              + Nạp mẫu
            </Link>
          </div>
        </header>

        {bannerMessage ? (
          <p className="rounded-[16px] border border-[#C8F31D]/40 bg-[#183421] px-4 py-3 text-[13px] font-bold leading-5 text-[#D1FAE5]">
            {bannerMessage}
          </p>
        ) : null}

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[18px] font-black text-[#F4F5F7]">Kho lịch của tôi ({plansRows.length})</h2>
              <p className="text-[12px] text-[#8B919B]">Bật các lịch muốn tham gia xoay vòng, hoặc vào sửa để Ghim bài cố định.</p>
            </div>
          </div>

          {plansRows.length === 0 ? (
            <AppCard className="space-y-3 border-dashed border-[#2A2F36]">
              <p className="text-[14px] font-bold text-[#F4F5F7]">Bạn chưa nạp lịch nào vào bộ xoay vòng.</p>
              <p className="text-[13px] text-[#8B919B]">Hãy nạp ít nhất 1-2 mẫu từ kho mẫu hoặc tạo lịch mới bên dưới.</p>
              <Link
                href="/schedule/templates"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[14px] bg-[#C8F31D] px-4 text-[14px] font-black text-[#0A0B0D]"
              >
                Mở kho mẫu lịch
              </Link>
            </AppCard>
          ) : (
            <div className="space-y-3">
              {plansRows.map((plan, idx) => {
                const daysByWeek = new Map(plan.days.map((day) => [day.dayOfWeek, day]));
                const trainingCount = plan.days.filter((d) => !d.isRestDay && d.exercises.length > 0).length;
                const exerciseCount = plan.days.reduce((sum, d) => sum + d.exercises.length, 0);
                const pinnedCount = plan.days.reduce((sum, d) => sum + d.exercises.filter((e) => e.isPinned).length, 0);
                const isCurrentPlan = config.currentPlanId === plan.id;

                return (
                  <AppCard
                    key={plan.id}
                    className={`space-y-3 ${isCurrentPlan ? "border-[#C8F31D]/55 bg-[#0E1722]" : "border-[#1F2329] bg-[#14161A]"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="break-words text-[17px] font-black text-[#F4F5F7]">{plan.name}</h3>
                          {isCurrentPlan ? (
                            <span className="rounded-full bg-[#C8F31D]/15 px-2.5 py-0.5 text-[11px] font-black text-[#C8F31D]">
                              Đang chạy
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[12px] font-bold text-[#8B919B]">
                          {trainingCount} buổi/tuần · {exerciseCount} bài
                          {pinnedCount > 0 ? ` · ${pinnedCount} bài ghim` : ""}
                        </p>
                      </div>

                      <form action={toggleUserPlanActiveAction}>
                        <input type="hidden" name="planId" value={plan.id} />
                        <PendingButton
                          className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-black ${
                            plan.isActiveInRotation
                              ? "border-[#C8F31D]/40 bg-[#183421] text-[#C8F31D]"
                              : "border-[#2A2F36] bg-[#0A0B0D] text-[#8B919B]"
                          }`}
                          pendingLabel="..."
                        >
                          {plan.isActiveInRotation ? "Đang bật xoay" : "Đang tắt"}
                        </PendingButton>
                      </form>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {dayOrder.map((dow) => {
                        const d = daysByWeek.get(dow);
                        const trains = Boolean(d && !d.isRestDay && d.exercises.length > 0);
                        return (
                          <div
                            key={dow}
                            className={`min-w-0 rounded-[10px] border px-0.5 py-1 text-center ${
                              trains ? "border-[#C8F31D]/35 bg-[#183421]" : "border-[#1F2329] bg-[#0A0B0D] opacity-60"
                            }`}
                          >
                            <b className="block text-[10px] text-[#F4F5F7]">{SHORT_DAY_NAMES[dow]}</b>
                            <span className="block truncate text-[10px] text-[#B6BBC4]">
                              {trains && d ? getFriendlyWorkoutTitle(d.title) : "Nghỉ"}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/schedule/plans/${plan.id}`}
                        className="flex min-h-[42px] items-center justify-center rounded-[12px] bg-[#182433] px-3 text-[13px] font-black text-[#DBEAFE]"
                      >
                        Sửa bài & Ghim
                      </Link>
                      <form action={duplicateUserPlanAction}>
                        <input type="hidden" name="planId" value={plan.id} />
                        <PendingButton
                          className="min-h-[42px] w-full rounded-[12px] border border-[#2A2F36] bg-[#0A0B0D] px-3 text-[13px] font-bold text-[#B6BBC4]"
                          pendingLabel="Đang sao..."
                        >
                          Nhân bản
                        </PendingButton>
                      </form>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <form action={moveUserPlanOrderAction}>
                        <input type="hidden" name="planId" value={plan.id} />
                        <input type="hidden" name="direction" value="up" />
                        <PendingButton
                          disabled={idx === 0}
                          className="min-h-[38px] w-full rounded-[12px] border border-[#1F2329] bg-[#0A0B0D] text-[12px] font-bold text-[#B6BBC4] disabled:opacity-40"
                          pendingLabel="..."
                        >
                          ↑ Lên
                        </PendingButton>
                      </form>
                      <form action={moveUserPlanOrderAction}>
                        <input type="hidden" name="planId" value={plan.id} />
                        <input type="hidden" name="direction" value="down" />
                        <PendingButton
                          disabled={idx === plansRows.length - 1}
                          className="min-h-[38px] w-full rounded-[12px] border border-[#1F2329] bg-[#0A0B0D] text-[12px] font-bold text-[#B6BBC4] disabled:opacity-40"
                          pendingLabel="..."
                        >
                          ↓ Xuống
                        </PendingButton>
                      </form>
                      <form action={deleteUserPlanAction}>
                        <input type="hidden" name="planId" value={plan.id} />
                        <PendingButton
                          className="min-h-[38px] w-full rounded-[12px] border border-[#7F1D1D] bg-[#3B0C0C] text-[12px] font-bold text-[#FCA5A5]"
                          pendingLabel="Xóa..."
                        >
                          Xóa
                        </PendingButton>
                      </form>
                    </div>
                  </AppCard>
                );
              })}
            </div>
          )}

          <details className="rounded-[18px] border border-[#1F2329] bg-[#14161A] p-4">
            <summary className="cursor-pointer list-none text-[14px] font-black text-[#C8F31D] [&::-webkit-details-marker]:hidden">
              + Tạo lịch trống mới tự chọn bài
            </summary>
            <form action={createBlankUserPlanAction} className="mt-3 space-y-3">
              <AppInput name="name" placeholder="Ví dụ: Lịch Chân 2 buổi A/B" required />
              <AppTextarea name="description" rows={2} placeholder="Mô tả ngắn (không bắt buộc)" />
              <AppButton className="w-full" pendingLabel="Đang tạo...">
                Tạo & chọn bài
              </AppButton>
            </form>
          </details>
        </section>

        <section className="space-y-3 rounded-[22px] border border-[#1F2329] bg-[#14161A] p-4">
          <div>
            <h2 className="text-[18px] font-black text-[#F4F5F7]">Cấu hình Xoay vòng & Xáo trộn</h2>
            <p className="mt-1 text-[12px] leading-5 text-[#8B919B]">
              Hệ thống chỉ đổi bài cùng kiểu chuyển động & hạng độ nặng (Compound chính không bị tụt xuống Isolation).
            </p>
          </div>

          <form action={saveRotationConfigAction} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-[#B6BBC4]">Chế độ hoạt động</span>
              <AppSelect name="mode" defaultValue={config.mode}>
                {MODE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </AppSelect>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[12px] font-bold text-[#B6BBC4]">Thứ tự luân phiên lịch</span>
                <AppSelect name="planOrderMode" defaultValue={config.planOrderMode}>
                  <option value="SEQUENTIAL">Tuần tự (A → B → C)</option>
                  <option value="SHUFFLED">Xáo ngẫu nhiên (không lặp liền kề)</option>
                </AppSelect>
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-bold text-[#B6BBC4]">Đổi lịch mỗi</span>
                <AppSelect name="weeksPerPlan" defaultValue={String(config.weeksPerPlan)}>
                  <option value="1">1 tuần</option>
                  <option value="2">2 tuần</option>
                  <option value="3">3 tuần</option>
                  <option value="4">4 tuần</option>
                </AppSelect>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-[#B6BBC4]">Mức độ xoay bài (Progressive Overload)</span>
              <AppSelect name="variationIntensity" defaultValue={config.variationIntensity}>
                {INTENSITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </AppSelect>
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-bold text-[#B6BBC4]">Nguồn lấy bài khi xoay</span>
              <AppSelect name="exerciseSource" defaultValue={config.exerciseSource}>
                {SOURCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </AppSelect>
            </label>

            <div className="space-y-2 pt-1">
              <label className="flex min-h-[44px] items-center gap-3 rounded-[14px] border border-[#1F2329] bg-[#0A0B0D] px-3 py-2 text-[13px] font-bold text-[#F4F5F7]">
                <input type="checkbox" name="avoidSameWeekDuplicates" defaultChecked={config.avoidSameWeekDuplicates} className="h-5 w-5 accent-[#C8F31D]" />
                Khử trùng trong cùng tuần (VD: Chân T4 khác Chân T7)
              </label>

              <label className="flex min-h-[44px] items-center gap-3 rounded-[14px] border border-[#1F2329] bg-[#0A0B0D] px-3 py-2 text-[13px] font-bold text-[#F4F5F7]">
                <input type="checkbox" name="avoidLastWeekSameDay" defaultChecked={config.avoidLastWeekSameDay} className="h-5 w-5 accent-[#C8F31D]" />
                Tránh lặp lại đúng bài của thứ đó tuần trước
              </label>

              <label className="flex min-h-[44px] items-center gap-3 rounded-[14px] border border-[#1F2329] bg-[#0A0B0D] px-3 py-2 text-[13px] font-bold text-[#F4F5F7]">
                <input type="checkbox" name="allowDayShuffle" defaultChecked={config.allowDayShuffle} className="h-5 w-5 accent-[#C8F31D]" />
                Xáo thứ tự buổi giữa các tuần (tự giữ nghỉ ≥48h giữa 2 buổi cùng nhóm cơ)
              </label>

              <label className="flex min-h-[44px] items-center gap-3 rounded-[14px] border border-[#1F2329] bg-[#0A0B0D] px-3 py-2 text-[13px] font-bold text-[#F4F5F7]">
                <input type="checkbox" name="autoRotateWeekly" defaultChecked={config.autoRotateWeekly} className="h-5 w-5 accent-[#C8F31D]" />
                Tự động sinh & cập nhật lịch khi sang Thứ 2 tuần mới
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-2">
              <PendingButton
                name="applyNow"
                value="1"
                className="min-h-[48px] w-full rounded-[16px] bg-[#C8F31D] px-4 text-[15px] font-black text-[#0A0B0D] active:scale-[0.99]"
                pendingLabel="Đang áp dụng..."
              >
                Lưu & áp dụng ngay cho tuần này
              </PendingButton>
              <PendingButton
                name="applyNow"
                value="0"
                className="min-h-[44px] w-full rounded-[14px] border border-[#2A2F36] bg-[#0A0B0D] px-4 text-[13px] font-bold text-[#B6BBC4]"
                pendingLabel="Đang lưu..."
              >
                Chỉ lưu cấu hình (áp dụng từ tuần sau)
              </PendingButton>
            </div>
          </form>
        </section>

        <section className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[18px] font-black text-[#F4F5F7]">Xem trước 2 tuần</h2>
              <p className="text-[12px] text-[#8B919B]">So sánh trực tiếp các buổi trong tuần và giữa tuần này với tuần sau.</p>
            </div>
            <form action={rerollCurrentWeekScheduleAction}>
              <input type="hidden" name="returnTo" value="/schedule/plans" />
              <PendingButton
                className="shrink-0 rounded-[12px] border border-[#C8F31D]/40 bg-[#183421] px-3 py-2 text-[12px] font-black text-[#C8F31D] active:scale-[0.98]"
                pendingLabel="Đang xáo..."
              >
                Xáo phương án khác
              </PendingButton>
            </form>
          </div>

          {[
            { label: `Tuần này (${formatIsoWeekLabel(thisWeek.weekKey)})`, data: thisWeek },
            { label: `Dự kiến tuần sau (${formatIsoWeekLabel(nextWeek.weekKey)})`, data: nextWeek },
          ].map(({ label, data }) => (
            <AppCard key={data.weekKey} className="space-y-3 border-[#1F2329] bg-[#14161A]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2">
                <div>
                  <p className="text-[14px] font-black text-[#C8F31D]">{label}</p>
                  <p className="text-[12px] font-bold text-[#F4F5F7]">Lịch gốc: {data.sourcePlanName}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  <span className="rounded-full bg-[#0A0B0D] px-2.5 py-1 text-[#B6BBC4]">
                    {data.stats.swappedCount} bài xoay mới
                  </span>
                  <span className="rounded-full bg-[#183421] px-2.5 py-1 text-[#C8F31D]">
                    {data.stats.sameWeekDuplicateCount} trùng trong tuần
                  </span>
                  <span className="rounded-full bg-[#182433] px-2.5 py-1 text-[#BFDBFE]">
                    {data.stats.sameDayLastWeekRepeatCount} lặp tuần trước
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {data.days
                  .filter((d) => !d.isRestDay && d.exercises.length > 0)
                  .map((day) => (
                    <details key={day.dayOfWeek} open className="rounded-[14px] border border-[#1F2329] bg-[#0A0B0D] p-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[13px] font-black text-[#F4F5F7] [&::-webkit-details-marker]:hidden">
                        <span>
                          {FULL_DAY_NAMES[day.dayOfWeek]} · {getFriendlyWorkoutTitle(day.title)}
                        </span>
                        <span className="text-[11px] font-bold text-[#8B919B]">{day.exercises.length} bài</span>
                      </summary>
                      <ul className="mt-2 space-y-1.5">
                        {day.exercises.map((ex, i) => (
                          <li key={`${day.dayOfWeek}-${ex.catalogItemId}-${i}`} className="flex items-start justify-between gap-2 text-[12px]">
                            <div className="min-w-0">
                              <span className="font-bold text-[#F4F5F7]">
                                {i + 1}. {ex.name}
                              </span>
                              <span className="block text-[11px] text-[#8B919B]">
                                {getMovementPatternLabel(ex.movementPattern)} · {getEquipmentLabel(ex.equipment)} · {getExerciseTierLabel(ex.exerciseTier)}
                              </span>
                            </div>
                            {ex.isPinned ? (
                              <span className="shrink-0 rounded-full bg-[#182433] px-2 py-0.5 text-[10px] font-black text-[#BFDBFE]">
                                Ghim
                              </span>
                            ) : ex.wasSwapped ? (
                              <span className="shrink-0 rounded-full bg-[#C8F31D]/15 px-2 py-0.5 text-[10px] font-black text-[#C8F31D]">
                                Đã xoay
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ))}
              </div>
            </AppCard>
          ))}
        </section>
      </div>
    </AppShell>
  );
}
