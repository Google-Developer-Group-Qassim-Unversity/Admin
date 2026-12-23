import type { components } from "@/lib/api/schema.generated";

type Schema<K extends keyof components["schemas"]> = components["schemas"][K];

/** A role's key, from `club_roles`: "leader", "vp" and "member" today. */
export type ClubRoleKey = string;
export const MEMBER_ROLE: ClubRoleKey = "member";

export type ClubRole = Schema<"ClubRoleResponse">;
export type ClubSemester = Schema<"ClubSemesterResponse">;
export type ClubMember = Schema<"ClubMemberResponse">;
export type ClubDepartment = Schema<"ClubDepartmentResponse">;
/** Who holds one officer role (leader, VP) in a department, and how many seats it has there. */
export type RoleSeats = Schema<"RoleSeatsResponse">;
export type ClubDepartmentCard = Schema<"DepartmentCardResponse">;
export type ClubOverview = Schema<"ClubOverviewResponse">;
/** One person on a roster, with every role they hold in that department. */
export type RosterEntry = Schema<"RosterEntryResponse">;
export type ClubMembership = Schema<"MembershipResponse">;
export type DepartmentSettings = Schema<"DepartmentSettings">;
