import { requireAdminUser } from "@/lib/admin";
import {
  getAdminExerciseMediaStatus,
  normalizeAdminExerciseSearch,
  parseAdminExerciseStatusFilter,
} from "@/lib/admin-exercises";
import {
  backfillExerciseClassificationAction,
  saveCatalogItemAction,
  toggleCatalogItemActiveAction,
  updateCatalogItemAction,
} from "@/lib/catalog-admin-actions";
import {
  getEquipmentLabel,
  getExerciseTierLabel,
  getMovementPatternLabel,
  resolveExerciseClassification,
} from "@/lib/exercise-classification";
import { prisma } from "@/lib/prisma";
import { AdminRouteLinks } from "@/components/admin-route-links";
import { AdminExercisesManager, type AdminExerciseRow } from "@/components/admin-exercises-manager";
import { AppShell } from "@/components/app-shell";

type SearchParams = {
  error?: string;
  created?: string;
  updated?: string;
  backfilled?: string;
  search?: string;
  status?: string;
};

export default async function AdminExercisesPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const params = await searchParams;
  await requireAdminUser();

  const initialSearch = normalizeAdminExerciseSearch(params?.search);
  const initialStatus = parseAdminExerciseStatusFilter(params?.status);

  const catalogItems = await prisma.exerciseCatalogItem.findMany({
    orderBy: [{ name: "asc" }, { sortOrder: "asc" }],
  });

  const rows: AdminExerciseRow[] = catalogItems.map((item) => {
    const mediaStatus = getAdminExerciseMediaStatus(item);
    const classification = resolveExerciseClassification(item);

    return {
      id: item.id,
      slug: item.slug,
      name: item.name,
      muscleGroup: item.muscleGroup,
      imageUrl: item.imageUrl,
      animationUrl: item.animationUrl,
      defaultWeightKg: item.defaultWeightKg,
      sortOrder: item.sortOrder,
      note: item.note,
      isActive: item.isActive,
      movementPattern: item.movementPattern || classification.movementPattern,
      movementPatternLabel: getMovementPatternLabel(classification.movementPattern),
      exerciseTier: item.exerciseTier || classification.exerciseTier,
      exerciseTierLabel: getExerciseTierLabel(classification.exerciseTier),
      equipment: item.equipment || classification.equipment,
      equipmentLabel: getEquipmentLabel(classification.equipment),
      hasImage: mediaStatus.hasImage,
      hasGif: mediaStatus.hasGif,
    };
  });

  return (
    <AppShell>
      <div className="space-y-4">
        <AdminRouteLinks current="exercises" />

        {params?.error ? (
          <p className="rounded-[14px] border border-[#EF4444]/50 bg-[#EF4444]/10 px-3.5 py-2.5 text-[13px] font-semibold text-[#FCA5A5]">
            {params.error === "animation"
              ? "GIF chỉ nhận đường dẫn nội bộ bắt đầu bằng / hoặc link Cloudinary https://res.cloudinary.com/..."
              : params.error === "image"
                ? "Ảnh chỉ nhận đường dẫn nội bộ bắt đầu bằng / hoặc link Cloudinary https://res.cloudinary.com/..."
                : "Metadata chưa hợp lệ. Kiểm tra tên, ảnh URL, GIF URL, mức tạ và thứ tự."}
          </p>
        ) : null}

        {params?.created || params?.updated || params?.backfilled ? (
          <p className="rounded-[14px] border border-[#C8F31D]/50 bg-[#C8F31D]/10 px-3.5 py-2.5 text-[13px] font-semibold text-[#C8F31D]">
            {params.backfilled
              ? `Đã tự động phân loại sinh cơ học cho ${params.backfilled} bài tập.`
              : params.created
                ? "Đã thêm bài mới vào kho."
                : "Đã lưu thay đổi bài tập."}
          </p>
        ) : null}

        <AdminExercisesManager
          key={`${rows.length}-${params?.updated ?? ""}-${params?.created ?? ""}-${params?.backfilled ?? ""}`}
          initialItems={rows}
          initialSearch={initialSearch}
          initialStatus={initialStatus}
          saveAction={saveCatalogItemAction}
          updateAction={updateCatalogItemAction}
          toggleActiveAction={toggleCatalogItemActiveAction}
          backfillAction={backfillExerciseClassificationAction}
        />
      </div>
    </AppShell>
  );
}
