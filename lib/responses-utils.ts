import { formatLocalDateTime, parseUtcDateTime } from "@/lib/utils";
import type { ApplicantDepartment, Submission, SubmissionRecommendation } from "@/lib/api-types";

// Type for transformed table row data
// Using Record<string, unknown> to allow dynamic question keys
export type TableRowData = Record<string, unknown> & {
  // Submission metadata
  submission_id: number;
  submitted_at: string;
  is_accepted: boolean;
  is_invited: boolean;
  submission_type: string;
  is_admin: boolean;
  admin_departments: ApplicantDepartment[];
  recommendations: SubmissionRecommendation[];
  // Member data (flattened)
  member_id: number;
  name: string;
  email: string;
  phone_number: string;
  uni_id: string | null;
  gender: string;
  uni_level: number | null;
  uni_college: string | null;
};

// Transform submissions to table rows
export function transformSubmissionsToRows(
  submissions: Submission[],
  parsedGoogleSubmissions: Array<{
    submission: Submission;
    parsedAnswers: Record<string, string | string[] | null> | null;
    error?: string;
  }>
): TableRowData[] {
  // Create a map for quick lookup of parsed answers
  const parsedMap = new Map(
    parsedGoogleSubmissions.map((p) => [p.submission.submission_id, p])
  );

  return submissions.map((submission) => {
    const parsed = parsedMap.get(submission.submission_id);

    // Base row with member data
    const row: TableRowData = {
      submission_id: submission.submission_id,
      // The server's UTC, as the wall clock here: it is shown, sorted and copied as it is.
      submitted_at: formatLocalDateTime(parseUtcDateTime(submission.submitted_at)),
      is_accepted: submission.is_accepted,
      is_invited: submission.is_invited,
      submission_type: submission.submission_type,
      is_admin: submission.is_admin ?? false,
      admin_departments: submission.admin_departments ?? [],
      recommendations: submission.recommendations ?? [],
      member_id: submission.member.id,
      name: submission.member.name,
      email: submission.member.email,
      phone_number: submission.member.phone_number,
      uni_id: submission.member.uni_id,
      gender: submission.member.gender,
      uni_level: submission.member.uni_level,
      uni_college: submission.member.uni_college,
    };

    // Add parsed answers if available
    if (parsed?.parsedAnswers) {
      Object.entries(parsed.parsedAnswers).forEach(([title, answer]) => {
        // Convert arrays to comma-separated strings
        if (Array.isArray(answer)) {
          row[title] = answer.join(", ");
        } else {
          row[title] = answer;
        }
      });
    }

    return row;
  });
}

// Get dynamic question column keys from parsed submissions
export function getQuestionKeys(
  parsedGoogleSubmissions: Array<{
    submission: Submission;
    parsedAnswers: Record<string, string | string[] | null> | null;
  }>
): string[] {
  // Get keys from first valid parsed submission
  const firstValid = parsedGoogleSubmissions.find((p) => p.parsedAnswers);
  if (!firstValid?.parsedAnswers) return [];
  return Object.keys(firstValid.parsedAnswers);
}

// Member fields a Google Form question column commonly re-asks
const DUPLICATE_CANDIDATE_FIELDS = ["name", "email", "uni_id", "gender", "uni_college"] as const;

function normalizeForComparison(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim().toLowerCase().replace(/\s+/g, " ");
  return normalized === "" ? null : normalized;
}

// Keyword shortcut for the club's own template, which always asks the same
// handful of questions re-stating member fields we already show (full name,
// personal email, uni id, department). The value-based check below needs a
// few submissions before it can tell two columns apart statistically, which
// leaves an early event's very first responses showing redundant columns -
// this catches the known wording immediately regardless of sample size.
function titleIndicatesField(
  title: string,
  field: (typeof DUPLICATE_CANDIDATE_FIELDS)[number]
): boolean {
  switch (field) {
    case "name":
      return title.includes("اسم") && title.includes("كامل");
    case "uni_id":
      return title.includes("رقم") && title.includes("جامعي");
    case "email":
      return (title.includes("ايميل") || title.includes("بريد")) && title.includes("شخصي");
    case "gender":
      return title.includes("جنس");
    case "uni_college":
      return title.includes("قسم");
    default:
      return false;
  }
}

// Detect Google question columns whose answers just repeat a member field
// (e.g. a "what's your name" question when we already have submission.member.name),
// so the responses table can hide them by default without hardcoding per-form
// question text - titles are the form's own (often Arabic) wording and vary per form.
export function getDuplicateQuestionKeys(
  rows: TableRowData[],
  questionKeys: string[]
): string[] {
  const MIN_SAMPLES = 3;
  const MATCH_THRESHOLD = 0.8;

  return questionKeys.filter((key) =>
    DUPLICATE_CANDIDATE_FIELDS.some((field) => {
      if (titleIndicatesField(key, field)) return true;

      let compared = 0;
      let matched = 0;

      for (const row of rows) {
        const fieldValue = normalizeForComparison(row[field]);
        const questionValue = normalizeForComparison(row[key]);
        if (fieldValue === null || questionValue === null) continue;
        compared += 1;
        if (fieldValue === questionValue) matched += 1;
      }

      return compared >= MIN_SAMPLES && matched / compared >= MATCH_THRESHOLD;
    })
  );
}

/** The rows as tab-separated text, ready to paste into a sheet. */
export function generateTSV(rows: TableRowData[], columns: { key: string; label: string }[]): string {
  const cell = (value: unknown) => (value == null ? "" : String(value).replace(/[\t\r\n]+/g, " "));
  return [columns.map((c) => cell(c.label)), ...rows.map((row) => columns.map((c) => cell(row[c.key])))]
    .map((line) => line.join("\t"))
    .join("\n");
}

/** Accepts every row given. */
export function getAcceptAllPayload(rows: TableRowData[]): Array<{ submission_id: number; is_accepted: boolean }> {
  return rows.map((row) => ({ submission_id: row.submission_id, is_accepted: true }));
}

/**
 * Get API payload for "Accept Bulk" action
 * Accepts all submissions matching the provided emails
 * Returns the payload array and count of matched submissions
 */
export function getBulkAcceptPayload(
  allRows: TableRowData[],
  emails: string[]
): { payload: Array<{ submission_id: number; is_accepted: boolean }>; acceptedCount: number } {
  const emailSet = new Set(emails.map((email) => email.trim().toLowerCase()));
  const payload: Array<{ submission_id: number; is_accepted: boolean }> = [];

  for (const row of allRows) {
    const rowEmail = String(row.email || "").trim().toLowerCase();
    if (emailSet.has(rowEmail)) {
      payload.push({
        submission_id: row.submission_id,
        is_accepted: true,
      });
    }
  }

  return { payload, acceptedCount: payload.length };
}
