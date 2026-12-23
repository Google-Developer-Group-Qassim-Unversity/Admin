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
 * Returns localized department names (with roles when present).
 */
export function formatAdminDepartments(
  departments: readonly ApplicantDepartment[] | undefined,
  locale: string,
): string[] {
  if (!departments?.length) return [];
  return departments.map((dept) => {
    const name =
      locale === "ar"
        ? dept.ar_department_name || dept.department_name
        : dept.department_name || dept.ar_department_name;
    const roles = dept.roles?.filter(Boolean) ?? [];
    return roles.length > 0 ? `${name} (${roles.join(", ")})` : name;
  });
}

export function normalizeRecommendationNote(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}
