"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type SortingState,
  type VisibilityState,
  type ColumnDef,
} from "@tanstack/react-table";
import { AlertCircle, UserPlus, Upload, Columns3 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowTitle,
  TableSort,
} from "@/components/ui/table";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { ListPager } from "@/components/list-pager";
import { MemberStatePill } from "@/components/manage-members/member-state-pill";
import { CreateMemberDialog } from "@/components/manage-members/create-member-dialog";
import { BatchImportDialog } from "@/components/manage-members/batch-import-dialog";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberDetailsDialog } from "@/components/member-details";
import { LIST_ROW } from "@/components/list-card";
import { Stats } from "@/components/stats";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

import { useAccess } from "@/hooks/use-access";
import { useMembersPaginated, useMemberStats, memberKeys } from "@/hooks/use-members";
import type { Member } from "@/lib/api-types";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/lib/format";

const PAGE_SIZE_OPTIONS = [10, 50, 100] as const;

// Phones get a sort Select in place of the table's clickable headers. Each
// option is just a SortingState the server already understands.
const PHONE_SORTS = {
  default: [],
  name: [{ id: "name", desc: false }],
  recent: [{ id: "last_activity", desc: true }],
} satisfies Record<string, SortingState>;
type PhoneSort = keyof typeof PHONE_SORTS;

function phoneSortOf(sorting: SortingState): PhoneSort {
  const s = sorting[0];
  if (s?.id === "name" && !s.desc) return "name";
  if (s?.id === "last_activity" && s.desc) return "recent";
  return "default";
}

// Messages come from a translator, so column defs are built per render
// rather than at module scope where `useTranslations` is unavailable.
function buildColumns(
  t: ReturnType<typeof useTranslations<"manageMembersPage">>,
  tf: ReturnType<typeof useTranslations<"common.fields">>,
  fmt: ReturnType<typeof useFormatters>,
  open: (member: Member) => void,
): ColumnDef<Member>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <TableSort sorted={column.getIsSorted()} onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          {t("columns.name")}
        </TableSort>
      ),
      cell: ({ row }) => (
        <span className="flex items-center gap-3">
          <MemberAvatar name={row.original.name} />
          <TableRowTitle aria-haspopup="dialog" onClick={() => open(row.original)}>
            <bdi>{row.original.name}</bdi>
          </TableRowTitle>
        </span>
      ),
    },
    {
      accessorKey: "email",
      header: ({ column }) => (
        <TableSort sorted={column.getIsSorted()} onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          {t("columns.email")}
        </TableSort>
      ),
    },
    {
      accessorKey: "uni_id",
      header: ({ column }) => (
        <TableSort sorted={column.getIsSorted()} onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          {t("columns.universityId")}
        </TableSort>
      ),
      cell: ({ row }) => <span className="tabular">{row.getValue<string | null>("uni_id") ?? "—"}</span>,
    },
    {
      accessorKey: "gender",
      header: t("columns.gender"),
      cell: ({ row }) => {
        const gender = row.getValue<string>("gender");
        return gender === "Male" ? tf("male") : gender === "Female" ? tf("female") : gender || "—";
      },
    },
    {
      accessorKey: "phone_number",
      header: t("columns.phone"),
      cell: ({ row }) => <span className="tabular" dir="ltr">{row.getValue<string | null>("phone_number") || "—"}</span>,
    },
    {
      accessorKey: "is_authenticated",
      header: t("columns.status"),
      cell: ({ row }) => <MemberStatePill authenticated={!!row.getValue("is_authenticated")} />,
    },
    {
      accessorKey: "last_activity",
      header: ({ column }) => (
        <TableSort sorted={column.getIsSorted()} onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          {t("columns.lastActivity")}
        </TableSort>
      ),
      cell: ({ row }) => {
        const lastActivity = row.getValue<string | null | undefined>("last_activity");
        return lastActivity ? (
          <span className="tabular text-sm">{fmt.date(lastActivity)}</span>
        ) : (
          <span className="text-ink-2 text-sm">{t("noActivity")}</span>
        );
      },
      sortingFn: (rowA, rowB) => {
        const a = rowA.getValue<string | null | undefined>("last_activity");
        const b = rowB.getValue<string | null | undefined>("last_activity");
        return (a ? new Date(a).getTime() : 0) - (b ? new Date(b).getTime() : 0);
      },
    },
  ];
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export function ManageMembersContent() {
  const t = useTranslations("manageMembersPage");
  const tc = useTranslations("common.errors");
  const createMemberT = useTranslations("createMember");
  const queryClient = useQueryClient();
  const tf = useTranslations("common.fields");
  const fmt = useFormatters();
  const [opened, setOpened] = React.useState<Member | null>(null);
  const columns = React.useMemo(() => buildColumns(t, tf, fmt, setOpened), [t, tf, fmt]);

  const { can } = useAccess();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [isBatchDialogOpen, setIsBatchDialogOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({ phone_number: false });
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: 50 });

  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const sort = sorting[0];

  // The database does the searching, sorting and paging now, so any change to
  // the query means a fresh request. Snap back to the first page whenever that
  // query shape changes - otherwise a new search could strand you on a page 7
  // that no longer exists.
  React.useEffect(() => {
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }, [debouncedSearch, sorting, pagination.pageSize]);

  const { data, isPending, isError, error, isPlaceholderData } = useMembersPaginated({
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
    search: debouncedSearch || undefined,
    sortBy: sort?.id,
    order: sort ? (sort.desc ? "desc" : "asc") : undefined,
  });
  const { data: stats } = useMemberStats();

  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = data?.total_pages ?? 0;

  const table = useReactTable({
    data: rows,
    columns,
    pageCount,
    state: { sorting, columnVisibility, pagination },
    manualPagination: true,
    manualSorting: true,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleRefetch = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: memberKeys.all });
  }, [queryClient]);

  const from = total === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const to = Math.min((pagination.pageIndex + 1) * pagination.pageSize, total);

  const columnLabel = (id: string) =>
    id === "is_authenticated"
      ? t("columns.status")
      : id === "uni_id"
        ? t("columns.universityId")
        : id === "phone_number"
          ? t("columns.phone")
          : id === "name"
            ? t("columns.name")
            : id === "email"
              ? t("columns.email")
              : id === "gender"
                ? t("columns.gender")
                : id === "last_activity"
                  ? t("columns.lastActivity")
                  : id.replace(/_/g, " ");


  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[1400px] flex-col gap-6">
      <PageHeader title={t("title")}>
        {can("members.create") ? (
          <>
            <Button variant="outline" onClick={() => setIsBatchDialogOpen(true)}>
              <Upload />
              {t("batchImport")}
            </Button>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <UserPlus />
              {createMemberT("createMember")}
            </Button>
          </>
        ) : null}
      </PageHeader>

      {stats ? (
        <Stats
          items={[
            { key: "total", tone: "blue", label: t("stats.total"), value: fmt.number(stats.total) },
            { key: "manual", tone: "yellow", label: t("stats.manual"), value: fmt.number(stats.manual) },
            { key: "male", tone: "green", label: t("stats.male"), value: fmt.number(stats.male) },
            { key: "female", tone: "red", label: t("stats.female"), value: fmt.number(stats.female) },
          ]}
        />
      ) : null}

      <Card as="div" flush>
        <FilterBar
          inCard
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={t("searchPlaceholder")}
          searching={isPlaceholderData && debouncedSearch.length > 0}
          trailing={
            <>
              {debouncedSearch.length > 0 && data ? <span className="tabular">{t("memberCount", { count: total })}</span> : null}
              {/* Columns only exist on the table; phones sort with a Select instead. */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="hidden md:inline-flex">
                    <Columns3 />
                    {t("columnsMenu")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {table
                    .getAllColumns()
                    .filter((column) => column.getCanHide())
                    .map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      >
                        {columnLabel(column.id)}
                      </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Select
                value={phoneSortOf(sorting)}
                onValueChange={(value) => setSorting([...PHONE_SORTS[value as PhoneSort]])}
              >
                <SelectTrigger size="sm" className="w-auto md:hidden" aria-label={t("sort.label")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="default">{t("sort.default")}</SelectItem>
                  <SelectItem value="name">{t("sort.name")}</SelectItem>
                  <SelectItem value="recent">{t("sort.recent")}</SelectItem>
                </SelectContent>
              </Select>
            </>
          }
        />
        {isError ? (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t("loadFailed")}</AlertTitle>
              <AlertDescription>
                {error?.message}
                {error?.message?.includes("403") && <span className="block mt-1">{tc("noPermission")}</span>}
              </AlertDescription>
            </Alert>
          </div>
        ) : (
          <>
            {/* Phones: one row per member. */}
            <div className={`transition-opacity md:hidden ${isPlaceholderData ? "opacity-60" : ""}`}>
              {isPending ? (
                <ul className="flex flex-col">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <li key={i} className="border-line flex items-center gap-3 border-b px-4 py-3.5">
                      <Skeleton className="size-10 rounded-full" />
                      <div className="flex flex-1 flex-col gap-2">
                        <Skeleton className="h-4 w-2/5" />
                        <Skeleton className="h-3.5 w-4/5" />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : rows.length ? (
                <ul className="flex flex-col">
                  {rows.map((member) => (
                    <MemberRow key={member.id} member={member} onOpen={() => setOpened(member)} />
                  ))}
                </ul>
              ) : (
                <Nobody searching={debouncedSearch.length > 0} />
              )}
            </div>

            <div
              className={`hidden transition-opacity md:block ${isPlaceholderData ? "opacity-60" : ""}`}
            >
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id} aria-sort={{ asc: "ascending", desc: "descending", none: undefined }[header.column.getIsSorted() || "none"] as React.AriaAttributes["aria-sort"]}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {isPending ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={columns.length}>
                          <Skeleton className="h-6 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : rows.length ? (
                    table.getRowModel().rows.map((row) => (
                      <TableRow key={row.id} onOpen={() => setOpened(row.original)}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={columns.length} className="p-0 whitespace-normal">
                        <Nobody searching={debouncedSearch.length > 0} />
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </Card>

      {isError ? null : (
        <ListPager
          page={pagination.pageIndex + 1}
          pageCount={pageCount}
          onPageChange={(page) => setPagination((p) => ({ ...p, pageIndex: page - 1 }))}
          pageSize={pagination.pageSize}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageSizeChange={(size) => setPagination((p) => ({ ...p, pageSize: size, pageIndex: 0 }))}
          summary={t("showingRange", { from, to, count: total })}
        />
      )}

      {opened ? <MemberDetailsDialog member={opened} onClose={() => setOpened(null)} /> : null}

      <CreateMemberDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onSuccess={handleRefetch}
      />

      <BatchImportDialog
        open={isBatchDialogOpen}
        onOpenChange={setIsBatchDialogOpen}
        onSuccess={handleRefetch}
      />
    </div>
  );
}

function Nobody({ searching }: { searching: boolean }) {
  const t = useTranslations("manageMembersPage");
  return <EmptyState size={searching ? "line" : "page"} title={searching ? undefined : t("noneFound")}>{searching ? t("noneMatchSearch") : undefined}</EmptyState>;
}

/** A member as a phone row: who, their number, whether they have an account. The whole row opens the rest. */
function MemberRow({ member, onOpen }: { member: Member; onOpen: () => void }) {
  return (
    <li>
      <button type="button" aria-haspopup="dialog" onClick={onOpen} className={cn(LIST_ROW, "w-full text-start")}>
        <MemberAvatar name={member.name} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="cut-name truncate text-[16px] leading-snug font-bold"><bdi>{member.name}</bdi></span>
          <span className="text-ink-2 tabular truncate text-[14px]"><bdi>{member.uni_id ?? member.email}</bdi></span>
        </span>
        <MemberStatePill authenticated={!!member.is_authenticated} />
      </button>
    </li>
  );
}
