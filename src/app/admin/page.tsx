import Link from "next/link";
import { requireAdminUser } from "@/lib/admin";
import { EXERCISE_PLACEHOLDER_SRC } from "@/lib/exercise-media";
import { prisma } from "@/lib/prisma";
import { AdminRouteLinks } from "@/components/admin-route-links";
import { AppShell } from "@/components/app-shell";

export default async function AdminPage() {
  const adminUser = await requireAdminUser();

  const missingImageWhere = { OR: [{ imageUrl: null }, { imageUrl: "" }, { imageUrl: EXERCISE_PLACEHOLDER_SRC }] };
  const missingGifWhere = { OR: [{ animationUrl: null }, { animationUrl: "" }] };

  const [totalExercises, hiddenExercises, missingImageCount, missingGifCount, templates, workoutLogCount] = await Promise.all([
    prisma.exerciseCatalogItem.count(),
    prisma.exerciseCatalogItem.count({ where: { isActive: false } }),
    prisma.exerciseCatalogItem.count({ where: missingImageWhere }),
    prisma.exerciseCatalogItem.count({ where: missingGifWhere }),
    prisma.workoutTemplate.findMany({
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      include: {
        days: {
          select: {
            isRestDay: true,
            _count: { select: { exercises: true } },
          },
        },
      },
    }),
    prisma.workoutLog.count({ where: { userId: adminUser.id } }),
  ]);

  const activeExercises = totalExercises - hiddenExercises;
  const activeTemplates = templates.filter((t) => t.isActive).length;
  const gifReadyPct = totalExercises > 0 ? Math.round(((totalExercises - missingGifCount) / totalExercises) * 100) : 0;

  return (
    <AppShell>
      <div className="space-y-5">
        <AdminRouteLinks current="overview" />

        {/* 4 KPI Cards */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-[18px] border border-[#1F2329] bg-[#131519] p-4">
            <p className="text-[11px] font-bold text-[#8B919B]">Kho bài tập</p>
            <p className="mt-1.5 text-[26px] font-black leading-none tabular-nums text-[#F9FAFB]">{totalExercises}</p>
            <p className="mt-1.5 text-[11px] font-semibold text-[#C8F31D]">
              {activeExercises} đang hiện · {hiddenExercises} ẩn
            </p>
          </div>
          <div className="rounded-[18px] border border-[#1F2329] bg-[#131519] p-4">
            <p className="text-[11px] font-bold text-[#8B919B]">Thiếu GIF động</p>
            <p className="mt-1.5 text-[26px] font-black leading-none tabular-nums text-[#FCD34D]">{missingGifCount}</p>
            <p className="mt-1.5 text-[11px] font-semibold text-[#9CA3AF]">{missingImageCount} bài thiếu ảnh tĩnh</p>
          </div>
          <div className="rounded-[18px] border border-[#1F2329] bg-[#131519] p-4">
            <p className="text-[11px] font-bold text-[#8B919B]">Template lịch</p>
            <p className="mt-1.5 text-[26px] font-black leading-none tabular-nums text-[#F9FAFB]">{templates.length}</p>
            <p className="mt-1.5 text-[11px] font-semibold text-[#C8F31D]">{activeTemplates} mẫu đang bật</p>
          </div>
          <div className="rounded-[18px] border border-[#1F2329] bg-[#131519] p-4">
            <p className="text-[11px] font-bold text-[#8B919B]">Buổi đã tập</p>
            <p className="mt-1.5 text-[26px] font-black leading-none tabular-nums text-[#F9FAFB]">{workoutLogCount}</p>
            <p className="mt-1.5 text-[11px] font-semibold text-[#9CA3AF]">Đã lưu trong lịch sử</p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Media & Catalog Health */}
          <div className="space-y-3.5 rounded-[20px] border border-[#1F2329] bg-[#131519] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-black text-[#F9FAFB]">Chất lượng kho bài tập</h2>
              <Link href="/admin/exercises?status=missing-gif" className="text-[12px] font-black text-[#C8F31D] hover:underline">
                Bổ sung GIF →
              </Link>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-[12px]">
                <span className="font-semibold text-[#9CA3AF]">Tỉ lệ bài đã có GIF động</span>
                <span className="font-black tabular-nums text-[#F9FAFB]">{gifReadyPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#1E222A]">
                <div className="h-full rounded-full bg-[#C8F31D]" style={{ width: `${gifReadyPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/admin/exercises?status=missing-image"
                className="rounded-[14px] border border-[#F59E0B]/35 bg-[#2A1F08]/70 p-3 transition hover:border-[#F59E0B]"
              >
                <p className="text-[17px] font-black tabular-nums text-[#FCD34D]">{missingImageCount} bài</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#FDE68A]">Đang thiếu ảnh thumbnail</p>
              </Link>
              <Link
                href="/admin/exercises?status=missing-gif"
                className="rounded-[14px] border border-[#F59E0B]/35 bg-[#2A1F08]/70 p-3 transition hover:border-[#F59E0B]"
              >
                <p className="text-[17px] font-black tabular-nums text-[#FCD34D]">{missingGifCount} bài</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#FDE68A]">Đang thiếu GIF động</p>
              </Link>
            </div>
          </div>

          {/* Quick Template Access */}
          <div className="space-y-3 rounded-[20px] border border-[#1F2329] bg-[#131519] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-black text-[#F9FAFB]">Template lịch đang có</h2>
              <Link href="/admin/templates" className="text-[12px] font-black text-[#C8F31D] hover:underline">
                Quản lý →
              </Link>
            </div>

            {templates.length === 0 ? (
              <p className="rounded-[14px] border border-dashed border-[#2A2F36] bg-[#0D0F12] p-4 text-[13px] text-[#8B919B]">
                Chưa có template nào. Vào tab Template để tạo mẫu đầu tiên.
              </p>
            ) : (
              <div className="space-y-2">
                {templates.slice(0, 6).map((template) => {
                  const activeDays = template.days.filter((d) => !d.isRestDay).length;
                  const exerciseCount = template.days.reduce((sum, d) => sum + d._count.exercises, 0);

                  return (
                    <Link
                      key={template.id}
                      href={`/admin/templates?template=${encodeURIComponent(template.id)}`}
                      className="flex items-center justify-between gap-2 rounded-[14px] border border-[#1F2329] bg-[#0D0F12] px-3.5 py-2.5 transition hover:border-[#C8F31D]/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-black text-[#F9FAFB]">{template.name}</p>
                        <p className="mt-0.5 text-[11px] font-semibold text-[#8B919B]">
                          {activeDays} buổi/tuần · {exerciseCount} bài
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                          template.isActive ? "bg-[#C8F31D]/15 text-[#C8F31D]" : "bg-[#1F2329] text-[#8B919B]"
                        }`}
                      >
                        {template.isActive ? "Hiện" : "Ẩn"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
