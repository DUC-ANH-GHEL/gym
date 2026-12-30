import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/admin";
import {
  addCatalogItemToTemplateDayAction,
  addWorkoutTemplateSetAction,
  deleteWorkoutTemplateAction,
  moveWorkoutTemplateExerciseAction,
  removeWorkoutTemplateExerciseAction,
  removeWorkoutTemplateSetAction,
  replaceWorkoutTemplateExerciseAction,
  saveWorkoutTemplateAction,
  updateWorkoutTemplateDayAction,
  updateWorkoutTemplateSetAction,
} from "@/lib/admin-template-actions";
import { importWorkoutTemplatesAction } from "@/lib/admin-template-import";
import { AdminRouteLinks } from "@/components/admin-route-links";
import { AdminTemplatesToolbar } from "@/components/admin-templates-toolbar";
import { AppShell } from "@/components/app-shell";
import { AppButton, AppCard, AppInput, AppTextarea, PendingButton } from "@/components/ui";
import { TemplateDayCard } from "@/components/template-day-card";

type SearchParams = {
  added?: string;
  day?: string;
  error?: string;
  imported?: string;
  importError?: string;
  created?: string;
  skipped?: string;
  replaced?: string;
  template?: string;
};

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

const DAY_LABELS: Record<number, string> = {
  0: "CN",
  1: "T2",
  2: "T3",
  3: "T4",
  4: "T5",
  5: "T6",
  6: "T7",
};

const DAY_FULL_LABELS: Record<number, string> = {
  0: "Chủ nhật",
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
};

function getTemplateStats(template: {
  days: {
    isRestDay: boolean;
    exercises: { sets: unknown[] }[];
  }[];
}) {
  const activeDays = template.days.filter((day) => !day.isRestDay).length;
  const exerciseCount = template.days.reduce((sum, day) => sum + day.exercises.length, 0);
  const setCount = template.days.reduce(
    (sum, day) => sum + day.exercises.reduce((daySum, exercise) => daySum + exercise.sets.length, 0),
    0,
  );

  return { activeDays, exerciseCount, setCount };
}

function getSortedDays<TDay extends { dayOfWeek: number }>(days: TDay[]) {
  return [...days].sort(
    (a, b) => DAY_ORDER.indexOf(a.dayOfWeek as (typeof DAY_ORDER)[number]) - DAY_ORDER.indexOf(b.dayOfWeek as (typeof DAY_ORDER)[number]),
  );
}

function parseSelectedDay(value: string | undefined) {
  const parsed = Number(value);
  return DAY_ORDER.includes(parsed as (typeof DAY_ORDER)[number]) ? parsed : 1;
}

function parseAddedCount(value: string | undefined) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

function buildTemplateHref(templateId: string, dayOfWeek: number) {
  return `/admin/templates?template=${encodeURIComponent(templateId)}&day=${dayOfWeek}`;
}

export default async function AdminTemplatesPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const params = await searchParams;
  await requireAdminUser();

  const [templates, catalogItems] = await Promise.all([
    prisma.workoutTemplate.findMany({
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      include: {
        days: {
          orderBy: { dayOfWeek: "asc" },
          include: {
            exercises: {
              orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }, { id: "asc" }],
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

  const selectedDayOfWeek = parseSelectedDay(params?.day);
  const selectedTemplate = templates.find((template) => template.id === params?.template) ?? templates[0] ?? null;
  const selectedDays = selectedTemplate ? getSortedDays(selectedTemplate.days) : [];
  const selectedDay =
    selectedDays.find((day) => day.dayOfWeek === selectedDayOfWeek) ?? selectedDays.find((day) => day.dayOfWeek === 1) ?? selectedDays[0] ?? null;
  const selectedStats = selectedTemplate ? getTemplateStats(selectedTemplate) : null;
  const addedCount = parseAddedCount(params?.added);

  return (
    <AppShell>
      <div className="space-y-4">
        <AdminRouteLinks current="templates" />

        <AdminTemplatesToolbar
          selectedTemplateId={selectedTemplate?.id ?? null}
          createAction={saveWorkoutTemplateAction}
          importAction={importWorkoutTemplatesAction}
        />

        {params?.error ? (
          <p className="rounded-[14px] border border-[#7F1D1D] bg-[#3B0C0C] px-4 py-3 text-[13px] font-semibold leading-5 text-[#FCA5A5]">
            {params.error === "duplicate"
              ? "Ngày này đã có bài đó rồi. Chọn bài khác để thay."
              : "Dữ liệu mẫu lịch chưa hợp lệ. Kiểm tra lại tên mẫu, ngày tập và thông số set."}
          </p>
        ) : null}

        {params?.importError ? (
          <p className="rounded-[14px] border border-[#7F1D1D] bg-[#3B0C0C] px-4 py-3 text-[13px] font-semibold leading-5 text-[#FCA5A5]">
            {params.importError === "file"
              ? "Chưa chọn file hoặc file quá lớn (tối đa 2MB)."
              : params.importError === "json"
                ? "File không phải JSON hợp lệ."
                : "File JSON sai định dạng. Hãy dùng file xuất từ nút Xuất tất cả."}
          </p>
        ) : null}

        {params?.imported ? (
          <p className="rounded-[14px] border border-[#C8F31D]/35 bg-[#123522] px-4 py-3 text-[13px] font-black leading-5 text-[#C8F31D]">
            Đã nhập {params.imported} mẫu mới
            {Number(params.created) > 0 ? `, tự tạo ${params.created} bài mới trong kho bài tập` : ""}
            {Number(params.skipped) > 0 ? `, bỏ qua ${params.skipped} bài thiếu tên` : ""}.
          </p>
        ) : null}

        {addedCount > 0 && selectedDay ? (
          <p className="rounded-[14px] border border-[#C8F31D]/35 bg-[#123522] px-4 py-3 text-[13px] font-black leading-5 text-[#C8F31D]">
            Đã thêm {addedCount} bài vào {DAY_FULL_LABELS[selectedDay.dayOfWeek]}.
          </p>
        ) : null}

        {params?.replaced === "1" && selectedDay ? (
          <p className="rounded-[14px] border border-[#C8F31D]/35 bg-[#123522] px-4 py-3 text-[13px] font-black leading-5 text-[#C8F31D]">
            Đã thay bài trong {DAY_FULL_LABELS[selectedDay.dayOfWeek]}. Lịch đang dùng mẫu này cũng đã được cập nhật.
          </p>
        ) : null}

        {/* Clean 2-column layout on desktop */}
        <section className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
          {/* Left: Template List */}
          <aside className="space-y-2 lg:sticky lg:top-4" data-qa="template-list">
            <p className="px-1 text-[11px] font-black uppercase tracking-wider text-[#8B919B]">
              Danh sách mẫu ({templates.length})
            </p>
            {templates.length > 0 ? (
              <div className="space-y-2">
                {templates.map((template) => {
                  const stats = getTemplateStats(template);
                  const isSelected = template.id === selectedTemplate?.id;

                  return (
                    <Link
                      key={template.id}
                      href={buildTemplateHref(template.id, selectedDay?.dayOfWeek ?? 1)}
                      className={`block rounded-[16px] border p-3 transition ${
                        isSelected
                          ? "border-[#C8F31D] bg-[#16200E]"
                          : "border-[#1F2329] bg-[#131519] hover:border-[#2A2F36]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="min-w-0 break-words text-[14px] font-black leading-5 text-[#F4F5F7]">
                          {template.name}
                        </h2>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                            template.isActive ? "bg-[#C8F31D]/15 text-[#C8F31D]" : "bg-[#1B1E23] text-[#8B919B]"
                          }`}
                        >
                          {template.isActive ? "Hiện" : "Ẩn"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-[#8B919B]">
                        {stats.activeDays} buổi · {stats.exerciseCount} bài · {stats.setCount} set
                      </p>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-[16px] border border-dashed border-[#2A2F36] bg-[#131519] px-4 py-5 text-[13px] text-[#8B919B]">
                Chưa có mẫu lịch nào. Bấm <strong>+ Tạo mẫu</strong> để bắt đầu.
              </p>
            )}
          </aside>

          {/* Right: Active Template Editor + 7-Day Strip + Selected Day Card */}
          <div className="min-w-0 space-y-4">
            {selectedTemplate && selectedStats ? (
              <div data-qa="template-active" className="space-y-3 rounded-[20px] border border-[#1F2329] bg-[#131519] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/5 pb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="break-words text-[20px] font-black leading-tight text-[#F9FAFB]">
                        {selectedTemplate.name}
                      </h2>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                          selectedTemplate.isActive ? "bg-[#C8F31D]/15 text-[#C8F31D]" : "bg-[#1B1E23] text-[#8B919B]"
                        }`}
                      >
                        {selectedTemplate.isActive ? "Đang hiện" : "Đang ẩn"}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] font-semibold text-[#8B919B]">
                      {selectedStats.activeDays} buổi/tuần · {selectedStats.exerciseCount} bài · {selectedStats.setCount} set
                      {selectedTemplate.description ? ` — ${selectedTemplate.description}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <form action={saveWorkoutTemplateAction}>
                      <input type="hidden" name="templateId" value={selectedTemplate.id} />
                      <input type="hidden" name="name" value={selectedTemplate.name} />
                      <input type="hidden" name="description" value={selectedTemplate.description ?? ""} />
                      <input type="hidden" name="sessionsPerWeek" value={selectedTemplate.sessionsPerWeek} />
                      <input type="hidden" name="sortOrder" value={selectedTemplate.sortOrder} />
                      {!selectedTemplate.isActive ? <input type="hidden" name="isActive" value="on" /> : null}
                      <PendingButton
                        className="min-h-[36px] rounded-[10px] border border-[#2A2F36] bg-[#181C23] px-3 text-[12px] font-bold text-[#D1D5DB]"
                        pendingLabel="..."
                      >
                        {selectedTemplate.isActive ? "Ẩn mẫu" : "Hiện mẫu"}
                      </PendingButton>
                    </form>
                    <form action={deleteWorkoutTemplateAction}>
                      <input type="hidden" name="templateId" value={selectedTemplate.id} />
                      <PendingButton
                        className="min-h-[36px] rounded-[10px] border border-[#7F1D1D]/70 bg-[#3B0C0C] px-3 text-[12px] font-bold text-[#FCA5A5]"
                        pendingLabel="..."
                      >
                        Xóa
                      </PendingButton>
                    </form>
                  </div>
                </div>

                {/* Collapsible Edit Info */}
                <details className="rounded-[14px] border border-[#1F2329] bg-[#0D0F12] px-3.5 py-2.5">
                  <summary className="cursor-pointer list-none text-[12px] font-black text-[#D1D5DB]">
                    Chỉnh tên, mô tả &amp; thứ tự mẫu
                  </summary>
                  <form action={saveWorkoutTemplateAction} className="mt-3 space-y-2.5">
                    <input type="hidden" name="templateId" value={selectedTemplate.id} />
                    <AppInput name="name" defaultValue={selectedTemplate.name} placeholder="Tên mẫu" required className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[14px]" />
                    <AppTextarea name="description" rows={2} defaultValue={selectedTemplate.description ?? ""} placeholder="Mô tả ngắn" className="border-[#252A33] bg-[#14171D] text-[13px]" />
                    <div className="grid grid-cols-2 gap-2">
                      <AppInput name="sessionsPerWeek" type="number" defaultValue={selectedTemplate.sessionsPerWeek} placeholder="Số buổi" className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[14px]" />
                      <AppInput name="sortOrder" type="number" defaultValue={selectedTemplate.sortOrder} placeholder="Thứ tự" className="min-h-[40px] border-[#252A33] bg-[#14171D] text-[14px]" />
                    </div>
                    <label className="flex min-h-[42px] items-center gap-2.5 rounded-[12px] border border-[#1F2329] bg-[#14171D] px-3 text-[13px] font-semibold text-[#F4F5F7]">
                      <input type="checkbox" name="isActive" defaultChecked={selectedTemplate.isActive} className="h-4 w-4 accent-[#C8F31D]" />
                      Hiện trong danh sách chọn mẫu
                    </label>
                    <AppButton className="min-h-[42px] w-full text-[13px]" pendingLabel="Đang lưu...">
                      Lưu thông tin mẫu
                    </AppButton>
                  </form>
                </details>

                {/* 7-day strip */}
                <div data-qa="template-week" className="grid grid-cols-7 gap-1.5">
                  {selectedDays.map((day) => {
                    const isSelected = day.id === selectedDay?.id;
                    const hasExercises = day.exercises.length > 0;

                    return (
                      <Link
                        key={day.id}
                        href={buildTemplateHref(selectedTemplate.id, day.dayOfWeek)}
                        className={`min-w-0 rounded-[13px] border px-1 py-2 text-center transition ${
                          isSelected
                            ? "border-[#C8F31D] bg-[#C8F31D] text-[#0A0B0D]"
                            : day.isRestDay
                              ? "border-[#1D2026] bg-[#0D0F12] text-[#6B7280]"
                              : "border-[#252A33] bg-[#16191F] text-[#E5E7EB]"
                        }`}
                      >
                        <span className="block text-[12px] font-black leading-none">{DAY_LABELS[day.dayOfWeek] ?? "?"}</span>
                        <span className={`mt-1 block truncate text-[10px] font-bold ${isSelected ? "text-[#0A0B0D]/80" : "text-[#8B919B]"}`}>
                          {day.isRestDay ? "nghỉ" : hasExercises ? `${day.exercises.length} bài` : "trống"}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {selectedDay ? (
              <TemplateDayCard
                day={selectedDay}
                catalogItems={catalogItems}
                updateAction={updateWorkoutTemplateDayAction}
                addAction={addCatalogItemToTemplateDayAction}
                moveExerciseAction={moveWorkoutTemplateExerciseAction}
                removeExerciseAction={removeWorkoutTemplateExerciseAction}
                replaceExerciseAction={replaceWorkoutTemplateExerciseAction}
                updateSetAction={updateWorkoutTemplateSetAction}
                addSetAction={addWorkoutTemplateSetAction}
                removeSetAction={removeWorkoutTemplateSetAction}
              />
            ) : (
              <AppCard className="border-[#1F2329] bg-[#131519]">
                <h2 className="text-[16px] font-black text-[#F4F5F7]">Chưa có ngày tập</h2>
                <p className="mt-1 text-[13px] text-[#8B919B]">Bấm <strong>+ Tạo mẫu</strong> để hệ thống tự tạo 7 ngày trong tuần.</p>
              </AppCard>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
