import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin";
import { normalizeExerciseMediaSearch, parseMissingAnimationFilter } from "@/lib/exercise-media-admin";

type SearchParams = {
  search?: string;
  missingAnimation?: string;
};

export default async function AdminExerciseMediaPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  await requireAdminUser();
  const params = await searchParams;
  const query = new URLSearchParams();
  const search = normalizeExerciseMediaSearch(params?.search);
  const missingAnimation = parseMissingAnimationFilter(params?.missingAnimation);

  if (search) {
    query.set("search", search);
  }
  if (missingAnimation === true) {
    query.set("status", "missing-gif");
  }

  const suffix = query.toString();
  redirect(suffix ? `/admin/exercises?${suffix}` : "/admin/exercises");
}
