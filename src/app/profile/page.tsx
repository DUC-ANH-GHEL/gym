import { AppShell } from "@/components/app-shell";
import { ProfileView, type MembershipCountdown } from "@/components/profile-view";
import { isAdminIdentifier } from "@/lib/admin-config";
import { requireUser } from "@/lib/auth";
import { getDateKeyInTimeZone } from "@/lib/date";
import { logoutAction, saveProfileAction } from "@/lib/profile-actions";

function computeBmi(heightCm: number | null | undefined, weightKg: number | null | undefined) {
  if (!heightCm || !weightKg || heightCm < 50 || weightKg < 20) {
    return { bmi: null, bmiLabel: null };
  }
  const heightM = heightCm / 100;
  const value = weightKg / (heightM * heightM);
  const bmi = value.toFixed(1);
  const bmiLabel = value < 18.5 ? "Thiếu cân" : value < 25 ? "Cân đối" : value < 30 ? "Thừa cân" : "Béo phì";
  return { bmi, bmiLabel };
}

function computeMembershipCountdown(startDate: Date | null | undefined, todayKey: string): MembershipCountdown | null {
  if (!startDate) return null;
  const billingDay = startDate.getUTCDate();
  const [y, m, d] = todayKey.split("-").map(Number);
  const todayUtc = Date.UTC(y, m - 1, d);

  const daysInThisMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let targetYear = y;
  let targetMonth = m;
  let targetDay = Math.min(billingDay, daysInThisMonth);

  if (Date.UTC(targetYear, targetMonth - 1, targetDay) < todayUtc) {
    targetMonth += 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
    const daysInNextMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
    targetDay = Math.min(billingDay, daysInNextMonth);
  }

  const targetUtc = Date.UTC(targetYear, targetMonth - 1, targetDay);
  const daysLeft = Math.max(0, Math.round((targetUtc - todayUtc) / 86400000));
  const nextDueLabel = `${String(targetDay).padStart(2, "0")}/${String(targetMonth).padStart(2, "0")}/${targetYear}`;
  const progressPct = Math.min(100, Math.max(6, Math.round(((30 - Math.min(30, daysLeft)) / 30) * 100)));

  return { daysLeft, nextDueLabel, progressPct };
}

export default async function ProfilePage({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const error = (await searchParams)?.error;
  const user = await requireUser();
  const profile = user.gymProfile;
  const isAdmin = isAdminIdentifier(user.email);
  const timezone = profile?.timezone || "Asia/Bangkok";
  const todayKey = getDateKeyInTimeZone(new Date(), timezone);
  const { bmi, bmiLabel } = computeBmi(profile?.heightCm, profile?.weightKg);
  const membershipCountdown = computeMembershipCountdown(profile?.membershipStartDate, todayKey);

  return (
    <AppShell>
      <ProfileView
        email={user.email}
        displayName={profile?.displayName || user.name || ""}
        goal={profile?.goal || ""}
        heightCm={profile?.heightCm ?? null}
        weightKg={profile?.weightKg ?? null}
        bmi={bmi}
        bmiLabel={bmiLabel}
        timezone={timezone}
        membershipStartDate={profile?.membershipStartDate?.toISOString().slice(0, 10) ?? ""}
        membershipCountdown={membershipCountdown}
        restTimerEnabled={user.restTimerEnabled}
        isAdmin={isAdmin}
        error={error}
        saveProfileAction={saveProfileAction}
        logoutAction={logoutAction}
      />
    </AppShell>
  );
}
