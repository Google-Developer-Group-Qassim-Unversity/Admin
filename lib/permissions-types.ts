import type { Perm } from "@/lib/access";
import type { components } from "@/lib/api/schema.generated";

type Schema<K extends keyof components["schemas"]> = components["schemas"][K];

export type CataloguePermission = Omit<Schema<"CataloguePermission">, "key" | "scope"> & {
  key: Perm;
  scope: "club" | "dept";
};

export type PersonRef = Schema<"PersonRef">;

export type DepartmentAssignment = Omit<Schema<"DepartmentAssignment">, "permissions"> & {
  permissions: Perm[];
};

export type Assignments = Omit<Schema<"AssignmentsResponse">, "shared" | "departments"> & {
  shared: Perm[];
  departments: DepartmentAssignment[];
};

export type SuperAdminEntry = Schema<"SuperAdminEntry">;

export type GrantEntry = Omit<Schema<"GrantEntry">, "permission"> & {
  permission: Perm;
};

export type DepartmentGrants = Omit<Schema<"DepartmentGrantsResponse">, "grantable" | "grants"> & {
  grantable: Perm[];
  grants: GrantEntry[];
};

/** Why a member holds a permission in a department (see the backend's `explain_access`). */
export type PermissionSource = "shared" | "department" | "team" | "grant";

export type HeldPermission = Omit<Schema<"HeldPermission">, "permission" | "sources"> & {
  permission: Perm;
  sources: PermissionSource[];
};

export type MemberDepartmentAccess = Omit<Schema<"MemberDepartmentAccess">, "permissions"> & {
  permissions: HeldPermission[];
};

export type MemberAccess = Omit<Schema<"MemberAccessResponse">, "basics" | "departments" | "permissions"> & {
  basics: Perm[];
  departments: MemberDepartmentAccess[];
  permissions: Perm[];
};
