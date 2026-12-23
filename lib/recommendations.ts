import type { ApplicantDepartment, SubmissionRecommendation } from "@/lib/api-types";

export function isRecommendedByMember(
  recommendations: readonly Pick<SubmissionRecommendation, "recommended_by_id">[] | undefined,
  memberId: number | null | undefined,
): boolean {
  if (memberId == null || !recommendations?.length) return false;
  return recommendations.some((rec) => rec.recommended_by_id === memberId);
}

/**
 * Formats an applicant's admin department assignments for tooltips and badges.
 * Uses officer roles (`leader` / `vp`) when present, matching `member-access-panel`,
 * and translates role keys through `formatRole`.
 */
export function formatAdminDepartments(
  departments: readonly ApplicantDepartment[] | undefined,
  locale: string,
  formatRole: (role: string) => string = (role) => role,
): string[] {
  if (!departments?.length) return [];
  return departments.map((dept) => {
    const name =
      locale === "ar"
        ? dept.ar_department_name || dept.department_name
        : dept.department_name || dept.ar_department_name;
    const rawRoles = dept.roles?.filter(Boolean) ?? [];
    const officer = rawRoles.filter((r) => r === "leader" || r === "vp");
    const visible = (officer.length > 0 ? officer : rawRoles).map(formatRole);
    return visible.length > 0 ? `${name} (${visible.join(", ")})` : name;
  });
}

export function normalizeRecommendationNote(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}
