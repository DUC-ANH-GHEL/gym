import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { CatalogPickerPanel } from "@/components/catalog-picker-panel";
import { AppButton, AppCard, AppInput, AppTextarea, PendingButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import {
  getEquipmentLabel,
  getExerciseTierLabel,
  getMovementPatternLabel,
  resolveExerciseClassification,
} from "@/lib/exercise-classification";
import { prisma } from "@/lib/prisma";
import { getFriendlyWorkoutTitle } from "@/lib/schedule-summary";
import {
  addCatalogItemToUserPlanDayAction,
  moveUserPlanExerciseAction,
  removeUserPlanExerciseAction,
  toggleUserPlanExercisePinAction,
  updateUserPlanDayAction,
  updateUserPlanMetaAction,
} from "@/lib/user-plan-actions";

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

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

export default async function UserPlanEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string }>;
  searchParams?: Promise<{ day?: string }>;
}) {
  const { planId } = await params;
  const resolvedSearch = (await searchParams) ?? {};
  const user = await requireUser();

  const [plan, catalogItems] = await Promise.all([
    prisma.userWorkoutPlan.findFirst({
      where: { id: planId, userId: user.id },
      include: {
        days: {
          orderBy: { dayOfWeek: "asc" },
          include: {
            exercises: {
              orderBy: { orderIndex: "asc" },
              include: {
                catalogItem: true,
                sets: { orderBy: { setIndex: "asc" } },
              },
            },
          },
        },
      },
    }),
    prisma.exerciseCatalogItem.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  if (!plan) {
    notFound();
  }

  const parsedDay = Number(resolvedSearch.day);
  const selectedDayOfWeek =
    Number.isInteger(parsedDay) && parsedDay >= 0 && parsedDay <= 6
      ? parsedDay
      : (plan.days.find((d) => !d.isRestDay)?.dayOfWeek ?? 1);

  const dayByWeek = new Map(plan.days.map((d) => [d.dayOfWeek, d]));
  const selectedDay = dayByWeek.get(selectedDayOfWeek);

  return (
    <AppShell>
      <div className="space-y-5">
        <header className="space-y-2">
          <Link href="/schedule/plans" className="inline-flex min-h-[36px] items-center text-[13px] font-black text-[#C8F31D]">
            ← Bộ lịch & Xoay vòng
          </Link>
          <h1 className="text-[26px] font-black leading-tight tracking-[-0.03em] text-[#F4F5F7]">{plan.name}</h1>
          <p className="text-[13px] leading-5 text-[#B6BBC4]">
            Chỉnh bài từng ngày và bấm <b>Ghim</b> cho bài bạn muốn giữ cố định (không bị xoay sang bài khác).
          </p>
        </header>

        <details className="rounded-[18px] border border-[#1F2329] bg-[#14161A] p-4">
          <summary className="cursor-pointer list-none text-[14px] font-black text-[#DBEAFE] [&::-webkit-details-marker]:hidden">
            Đổi tên & mô tả lịch
          </summary>
          <form action={updateUserPlanMetaAction} className="mt-3 space-y-3">
            <input type="hidden" name="planId" value={plan.id} />
            <AppInput name="name" defaultValue={plan.name} required />
            <AppTextarea name="description" rows={2} defaultValue={plan.description ?? ""} placeholder="Mô tả" />
            <AppButton className="w-full" pendingLabel="Đang lưu...">
              Lưu tên lịch
            </AppButton>
          </form>
        </details>

        <div className="grid grid-cols-7 gap-1.5">
          {DAY_ORDER.map((dow) => {
            const d = dayByWeek.get(dow);
            const isSelected = dow === selectedDayOfWeek;
            const isRest = !d || d.isRestDay;
            return (
              <Link
                key={dow}
                href={`/schedule/plans/${plan.id}?day=${dow}`}
                className={`min-w-0 rounded-[14px] border px-1 py-2 text-center ${
                  isSelected
                    ? "border-[#C8F31D] bg-[#183421] outline outline-2 outline-offset-1 outline-[#C8F31D]"
                    : isRest
                      ? "border-[#1F2329] bg-[#14161A]/70 opacity-65"
                      : "border-[#C8F31D]/45 bg-[#183421]"
                }`}
              >
                <b className="block text-[12px] text-[#F4F5F7]">{SHORT_DAY_NAMES[dow]}</b>
                <span className="block truncate text-[10px] text-[#B6BBC4]">
                  {isRest ? "Nghỉ" : getFriendlyWorkoutTitle(d.title)}
                </span>
              </Link>
            );
          })}
        </div>

        {selectedDay ? (
          <>
            <AppCard className="space-y-3 border-[#1F2329] bg-[#14161A]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[18px] font-black text-[#F4F5F7]">
                  {FULL_DAY_NAMES[selectedDay.dayOfWeek]} · {getFriendlyWorkoutTitle(selectedDay.title)}
                </h2>
                <span className="rounded-full bg-[#183421] px-2.5 py-1 text-[11px] font-black text-[#C8F31D]">
                  {selectedDay.exercises.length} bài
                </span>
              </div>

              <form action={updateUserPlanDayAction} className="space-y-2 rounded-[16px] border border-[#1F2329] bg-[#0A0B0D] p-3">
                <input type="hidden" name="planId" value={plan.id} />
                <input type="hidden" name="dayOfWeek" value={selectedDay.dayOfWeek} />
                <AppInput name="title" defaultValue={selectedDay.title} placeholder="Tên buổi tập" />
                <label className="flex min-h-[42px] items-center gap-2.5 rounded-[12px] bg-[#14161A] px-3 text-[13px] font-bold text-[#F4F5F7]">
                  <input type="checkbox" name="isRestDay" defaultChecked={selectedDay.isRestDay} className="h-5 w-5 accent-[#C8F31D]" />
                  Đánh dấu là ngày nghỉ
                </label>
                <AppButton className="w-full min-h-[42px] text-[14px]" pendingLabel="Đang lưu...">
                  Lưu buổi này
                </AppButton>
              </form>

              {selectedDay.exercises.length > 0 ? (
                <div className="space-y-2.5">
                  {selectedDay.exercises.map((entry, idx) => {
                    const cls = resolveExerciseClassification(entry.catalogItem);
                    return (
                      <div key={entry.id} className="space-y-2 rounded-[16px] border border-[#1F2329] bg-[#0A0B0D] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[14px] font-black text-[#F4F5F7]">
                              {idx + 1}. {entry.catalogItem.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#8B919B]">
                              {getMovementPatternLabel(cls.movementPattern)} · {getExerciseTierLabel(cls.exerciseTier)} · {getEquipmentLabel(cls.equipment)}
                            </p>
                          </div>

                          <form action={toggleUserPlanExercisePinAction}>
                            <input type="hidden" name="planExerciseId" value={entry.id} />
                            <PendingButton
                              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-black ${
                                entry.isPinned
                                  ? "border-[#C8F31D] bg-[#C8F31D] text-[#0A0B0D]"
                                  : "border-[#2A2F36] bg-[#14161A] text-[#B6BBC4]"
                              }`}
                              pendingLabel="..."
                            >
                              {entry.isPinned ? "Đã ghim" : "Ghim bài"}
                            </PendingButton>
                          </form>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <form action={moveUserPlanExerciseAction}>
                            <input type="hidden" name="planExerciseId" value={entry.id} />
                            <input type="hidden" name="direction" value="up" />
                            <PendingButton
                              disabled={idx === 0}
                              className="min-h-[38px] w-full rounded-[12px] border border-[#1F2329] bg-[#14161A] text-[12px] font-bold text-[#B6BBC4] disabled:opacity-40"
                              pendingLabel="..."
                            >
                              ↑ Lên
                            </PendingButton>
                          </form>
                          <form action={moveUserPlanExerciseAction}>
                            <input type="hidden" name="planExerciseId" value={entry.id} />
                            <input type="hidden" name="direction" value="down" />
                            <PendingButton
                              disabled={idx === selectedDay.exercises.length - 1}
                              className="min-h-[38px] w-full rounded-[12px] border border-[#1F2329] bg-[#14161A] text-[12px] font-bold text-[#B6BBC4] disabled:opacity-40"
                              pendingLabel="..."
                            >
                              ↓ Xuống
                            </PendingButton>
                          </form>
                          <form action={removeUserPlanExerciseAction}>
                            <input type="hidden" name="planExerciseId" value={entry.id} />
                            <PendingButton
                              className="min-h-[38px] w-full rounded-[12px] border border-[#7F1D1D] bg-[#3B0C0C] text-[12px] font-bold text-[#FCA5A5]"
                              pendingLabel="..."
                            >
                              Xóa
                            </PendingButton>
                          </form>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[13px] text-[#8B919B]">Buổi này chưa có bài tập. Thêm bài bên dưới.</p>
              )}
            </AppCard>

            <form action={addCatalogItemToUserPlanDayAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <input type="hidden" name="dayOfWeek" value={selectedDay.dayOfWeek} />
              <CatalogPickerPanel
                items={catalogItems}
                existingIds={selectedDay.exercises.map((e) => e.catalogItemId)}
                title={`Thêm bài vào ${FULL_DAY_NAMES[selectedDay.dayOfWeek]}`}
                description="Chọn bài để nạp vào lịch này."
                submitLabel="Thêm vào lịch"
                emptyLabel="Không tìm thấy bài phù hợp."
              />
            </form>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
