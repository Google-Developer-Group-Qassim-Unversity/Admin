"use client";

import * as React from "react";
import { AlertCircle, Plus, Send, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Chip } from "@/components/ui/chip";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { Event, ManualCertificateRequest, Submission } from "@/lib/api-types";

import type { CsvRow } from "./types";
import { AttendanceVerifyDialog } from "./attendance-verify-dialog";
import { SheetFooter } from "@/components/ui/sheet";
import { FOCUS_INSIDE } from "@/components/ui/styles";
import { useTranslations } from "next-intl";
import { focusNext } from "@/lib/focus-window";
import { isolate, useFormatters } from "@/lib/format";
import { SectionHead } from "@/components/gdg";
import { Combobox } from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";

interface CsvBatchPanelProps {
  events: Event[];
  /** A batch was queued. `close` is false when some groups failed to queue, so the panel stays on what failed. */
  onSent: (result: { close: boolean }) => void;
}

/** Ticked, and complete enough to send to: a row still being typed isn't counted or sent. */
const willGet = (row: CsvRow) => row.included && Boolean(row.name.trim() && row.email.trim());

export function CsvBatchPanel({ events, onSent }: CsvBatchPanelProps) {
  const t = useTranslations("manageEmails.csvBatch");
  const fmt = useFormatters();
  const tSend = useTranslations("manageEmails.sendCertificates");
  const tRows = useTranslations("recipientRows");
  const tDirect = useTranslations("manageEmails.directEmail");
  const tc = useTranslations("common.actions");
  const api = useApi();

  const [csvRows, setCsvRows] = React.useState<CsvRow[]>([]);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [useCustomColumns, setUseCustomColumns] = React.useState(false);
  const [customNameCol, setCustomNameCol] = React.useState("name");
  const [customEmailCol, setCustomEmailCol] = React.useState("email");

  const [hasEventColumn, setHasEventColumn] = React.useState(true);
  const [batchSelectedEventId, setBatchSelectedEventId] = React.useState<number | null>(null);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isCheckingAttendance, setIsCheckingAttendance] = React.useState(false);
  const [failedCount, setFailedCount] = React.useState(0);

  const [unverifiedRows, setUnverifiedRows] = React.useState<CsvRow[]>([]);
  const [showVerifyDialog, setShowVerifyDialog] = React.useState(false);

  const verifyAttendance = React.useCallback(
    async (rows: CsvRow[]) => {
      const rowsWithEvent = rows.filter((r) => r.matchedEvent);
      if (rowsWithEvent.length === 0) {
        setCsvRows(rows);
        return;
      }

      setIsCheckingAttendance(true);
      try {
        const eventIds = Array.from(new Set(rowsWithEvent.map((r) => r.matchedEvent!.id)));
        const allSubmissions: Record<number, Submission[]> = {};

        for (const eventId of eventIds) {
          allSubmissions[eventId] = await api.submissions.list(eventId);
        }

        const verified: CsvRow[] = [];
        const needsVerification: CsvRow[] = [];

        rows.forEach((row) => {
          if (!row.matchedEvent) {
            verified.push(row);
            return;
          }

          const submissions = allSubmissions[row.matchedEvent.id] || [];
          const isFound = submissions.some((s) => {
            const sUniId = s.member.uni_id?.toString().trim().toLowerCase();
            const rUniId = row.uniId?.toString().trim().toLowerCase();

            if (sUniId && rUniId) return sUniId === rUniId;

            return (
              s.member.name.toLowerCase().trim() === row.name.toLowerCase().trim() ||
              s.member.email.toLowerCase().trim() === row.email.toLowerCase().trim()
            );
          });

          if (isFound) {
            verified.push(row);
          } else {
            needsVerification.push(row);
          }
        });

        setCsvRows(verified);
        if (needsVerification.length > 0) {
          setUnverifiedRows(needsVerification);
          setShowVerifyDialog(true);
        }
      } catch (err) {
        console.error("Verification failed:", err);
        toast.error(t("verificationFailed"));
        setCsvRows(rows);
      } finally {
        setIsCheckingAttendance(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api],
  );

  const parseCSV = React.useCallback(
    (text: string, customCols: boolean, customName: string, customEmail: string) => {
      try {
        const lines = text.split(/\r?\n/);
        if (lines.length < 2) {
          toast.error(t("csvEmpty"));
          return;
        }

        const headers = lines[0]
          .toLowerCase()
          .split(",")
          .map((h) => h.trim().replace(/^"|"$/g, ""));

        let eventIdx = -1;
        let nameIdx = -1;
        let emailIdx = -1;
        let uniIdIdx = -1;

        if (customCols) {
          nameIdx = headers.findIndex((h) => h.includes(customName.toLowerCase().trim()));
          emailIdx = headers.findIndex((h) => h.includes(customEmail.toLowerCase().trim()));
          eventIdx = headers.findIndex((h) =>
            h.includes("event") ||
            h.includes("activity") ||
            h.includes("اسم الفاعلية") ||
            h.includes("الفعالية") ||
            h.includes("اسم النشاط") ||
            h === "النشاط" ||
            h === "المناسبة",
          );
        } else {
          eventIdx = headers.findIndex((h) =>
            h.includes("event") ||
            h.includes("activity") ||
            h.includes("اسم الفاعلية") ||
            h.includes("الفعالية") ||
            h.includes("اسم النشاط") ||
            h === "النشاط" ||
            h === "المناسبة",
          );
          nameIdx = headers.findIndex(
            (h, idx) =>
              idx !== eventIdx &&
              (h.includes("full name") ||
                h.includes("name") ||
                h.includes("الاسم كاملا") ||
                h.includes("الاسم الثلاثي") ||
                (h.includes("الاسم") && !h.includes("فعالية") && !h.includes("نشاط"))),
          );
          emailIdx = headers.findIndex((h) =>
            h.includes("email") ||
            h.includes("mail") ||
            h.includes("الايميل") ||
            h.includes("البريد") ||
            h.includes("البريد الإلكتروني"),
          );
          uniIdIdx = headers.findIndex((h) =>
            h.includes("uni id") ||
            h.includes("university id") ||
            h.includes("student id") ||
            h.includes("الرقم الجامعي") ||
            h.includes("رقم الطالب"),
          );
        }

        const genderIdx = headers.findIndex(
          (h) => h.includes("gender") || h.includes("النوع") || h.includes("الجنس"),
        );

        setHasEventColumn(eventIdx !== -1);

        if (nameIdx === -1 || emailIdx === -1) {
          toast.error(t("missingColumns"));
          return;
        }

        const parsedRows: CsvRow[] = [];
        for (let i = 1; i < lines.length; i++) {
          const row = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
          if (!row || row.length < Math.max(nameIdx, emailIdx) + 1) continue;

          const cleanRow = row.map((cell) => cell.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));

          const eventName = eventIdx !== -1 ? cleanRow[eventIdx] || "" : "";
          const name = cleanRow[nameIdx] || "";
          const email = cleanRow[emailIdx] || "";
          const uniId = uniIdIdx !== -1 ? cleanRow[uniIdIdx] : undefined;
          let gender: "Male" | "Female" = (cleanRow[genderIdx] || "Male") as "Male" | "Female";

          const genderLower = gender.toLowerCase();
          if (genderLower.includes("f") || genderLower.includes("أنثى") || genderLower.includes("انثى")) {
            gender = "Female";
          } else {
            gender = "Male";
          }

          if (name && email) {
            const cleanedEventName = eventName.includes("|")
              ? eventName.split("|")[0].trim()
              : eventName.trim();

            const matchedEvent = cleanedEventName
              ? events.find((e) => e.name.toLowerCase().trim() === cleanedEventName.toLowerCase().trim())
              : undefined;

            parsedRows.push({ eventName: cleanedEventName, name, email, uniId, gender, matchedEvent, included: true });
          }
        }

        setCsvRows(parsedRows);
        if (eventIdx !== -1 && parsedRows.length > 0) {
          verifyAttendance(parsedRows);
        }
        toast.success(t("parsed", { count: parsedRows.length }));
      } catch (err) {
        toast.error(t("parseFailed"));
        console.error(err);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, verifyAttendance],
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseCSV(text, useCustomColumns, customNameCol, customEmailCol);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleAllowUnverified = (index: number) => {
    const row = unverifiedRows[index];
    setCsvRows((prev) => [row, ...prev]);
    setUnverifiedRows((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      if (updated.length === 0) setShowVerifyDialog(false);
      return updated;
    });
  };

  const handleDenyUnverified = (index: number) => {
    const rowName = unverifiedRows[index].name;
    setUnverifiedRows((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      if (updated.length === 0) setShowVerifyDialog(false);
      return updated;
    });
    toast.info(t("discarded", { name: isolate(rowName) }));
  };

  const clearCsvRows = () => {
    setCsvRows([]);
    setFileName(null);
    setBatchSelectedEventId(null);
    setHasEventColumn(true);
    setUnverifiedRows([]);
    setShowVerifyDialog(false);
  };

  const clearCsv = () => {
    clearCsvRows();
    setFailedCount(0);
  };

  const handleSubmit = async () => {
    const includedRows = csvRows.filter(willGet);
    if (includedRows.length === 0) {
      toast.error(t("noRecipientsSelected"));
      return;
    }

    if (!hasEventColumn && !batchSelectedEventId) {
      toast.error(t("selectEventForBatch"));
      return;
    }

    if (hasEventColumn) {
      const unmappedRows = includedRows.filter((r) => !r.matchedEvent);
      if (unmappedRows.length > 0) {
        toast.error(t("unmappedRows", { count: unmappedRows.length }));
        return;
      }
    }

    setIsSubmitting(true);
    setFailedCount(0);
    let ok = 0;
    let fail = 0;
    const queued = new Set<CsvRow>();

    const groups = new Map<number, typeof includedRows>();
    for (const row of includedRows) {
      const eid = hasEventColumn && row.matchedEvent ? row.matchedEvent.id : batchSelectedEventId!;
      if (!groups.has(eid)) groups.set(eid, []);
      groups.get(eid)!.push(row);
    }

    for (const [eventId, rows] of groups) {
      const payload: ManualCertificateRequest = {
        language: "en",
        event_id: eventId,
        members: rows.map((r) => ({ member: { name: r.name, email: r.email, gender: r.gender } })),
      };

      try {
        await api.certificates.sendManual(payload);
        ok += rows.length;
        rows.forEach((row) => queued.add(row));
      } catch (err) {
        fail += rows.length;
        toast.error(errorMessage(err, "An unexpected error occurred"));
      }
    }

    setFailedCount(fail);

    if (ok > 0 && fail === 0) {
      toast.success(t("sentAll", { count: ok }));
      clearCsvRows();
      onSent({ close: true });
    } else if (ok > 0) {
      // Keep only unsent rows selected, so retrying cannot duplicate queued certificates.
      setCsvRows((previous) => previous.filter((row) => !queued.has(row)));
      toast.warning(t("sentPartial", { ok, fail }));
      onSent({ close: false });
    }
    setIsSubmitting(false);
  };

  const chosenCount = csvRows.filter(willGet).length;

  return (
    <>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {isCheckingAttendance && (
          <div role="status" className="bg-card/90 absolute inset-0 z-50 flex flex-col items-center justify-center gap-2">
            <Spinner className="size-8" />
            <p className="text-sm font-medium">{t("verifyingAttendance")}</p>
          </div>
        )}
      <div inert={isCheckingAttendance} className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <section aria-labelledby="batch-event">
          <SectionHead id="batch-event" as="h3" title={tSend("event")} />
          <Combobox
            label={tSend("event")}
            options={events.map((event) => ({ value: String(event.id), label: event.name, hint: fmt.eventDays(event) }))}
            value={batchSelectedEventId ? String(batchSelectedEventId) : ""}
            onChange={(id) => setBatchSelectedEventId(Number(id))}
            placeholder={tSend("searchAndSelect")}
            searchPlaceholder={tSend("searchEvents")}
            emptyMessage={tSend("noEventsFound")}
            disabled={hasEventColumn && csvRows.length > 0}
          />
          {/* A file with its own events column wins over this choice. */}
          <p className="text-ink-2 pt-2 text-[14px]">{t(hasEventColumn && csvRows.length > 0 ? "eventsAutoAssigned" : "eventHint")}</p>
        </section>

        <section aria-labelledby="batch-people">
          <SectionHead
            id="batch-people"
            as="h3"
            title={fileName ? tRows("title") : t("file")}
            count={fileName ? t("selectedOfTotal", { count: chosenCount, total: csvRows.length }) : undefined}
            action={
              fileName ? (
                <>
                  <Button variant="outline" size="sm" onClick={() => setCsvRows([{ name: "", email: "", eventName: "", gender: "Male", included: true }, ...csvRows])}>
                    <Plus /> {t("addRow")}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => {
                    clearCsv();
                    focusNext(() => document.getElementById("cert-csv-drop"));
                  }} className="text-ink-2 hover:bg-red-soft hover:text-red-ink">
                    <Trash2 /> {t("clear")}
                  </Button>
                </>
              ) : undefined
            }
          />
          <div className="border-line overflow-hidden rounded-xl border">
            {!fileName ? (
              <div
                id="cert-csv-drop"
                role="button"
                tabIndex={0}
                className={cn(FOCUS_INSIDE, "bg-surface-2 hover:bg-surface-3 flex cursor-pointer flex-col items-center justify-center rounded-xl px-6 py-10 text-center transition-colors")}
                onClick={() => document.getElementById("cert-csv-upload")?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    document.getElementById("cert-csv-upload")?.click();
                  }
                }}
              >
                <input
                  id="cert-csv-upload"
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Upload className="text-ink-2 size-7" aria-hidden="true" />
                <span className="mt-3 text-[16px] font-bold">{t("uploadCsvFile")}</span>
              </div>
            ) : (
              <>
              {/* Phone: one editable card per row - a four-column table of
                  inputs can't fit 360px. The table returns from md. */}
              <ul className="divide-y md:hidden">
                <li className="bg-muted/40 flex items-center gap-3 px-4 py-2">
                  <Checkbox
                    id="csv-select-all-phone"
                    className="size-5"
                    checked={csvRows.length > 0 && csvRows.every((r) => r.included)}
                    onCheckedChange={(checked) => {
                      setCsvRows((rows) => rows.map((r) => ({ ...r, included: !!checked })));
                    }}
                  />
                  <Label htmlFor="csv-select-all-phone" className="flex-1 py-2 text-sm">
                    {t("selectAll")}
                  </Label>
                </li>
                {csvRows.map((row, i) => (
                  <li key={i} className={cn("space-y-2 px-4 py-3", !row.included && "bg-surface-2")}>
                    <div className="flex items-center gap-3">
                      <Checkbox
                        className="size-5"
                        checked={row.included}
                        aria-label={row.name || t("columnName")}
                        onCheckedChange={(checked) => {
                          setCsvRows((rows) => {
                            const newRows = [...rows];
                            newRows[i].included = !!checked;
                            return newRows;
                          });
                        }}
                      />
                      <div className={cn("min-w-0 flex-1", !row.included && "opacity-50")}>
                        {hasEventColumn ? (
                          <div className="flex min-w-0 items-center gap-2">
                            <span dir="auto" className="truncate text-[13px] font-medium">
                              {row.eventName || "\u2014"}
                            </span>
                            {row.matchedEvent ? (
                              <Chip size="sm" tone="green">
                                {t("matched")}
                              </Chip>
                            ) : row.eventName ? (
                              <Chip size="sm" tone="yellow">
                                {t("unmatched")}
                              </Chip>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-muted-foreground tabular text-xs">#{i + 1}</span>
                        )}
                      </div>
                      <IconButton
                        label={tc("remove")}
                        onClick={() => setCsvRows((rows) => rows.filter((_, idx) => idx !== i))}
                        className="text-muted-foreground hover:text-red-ink"
                      >
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                    <div className={cn("grid gap-2", !row.included && "opacity-50")}>
                      <Input
                        value={row.name}
                        dir="auto"
                        autoComplete="off"
                        aria-label={t("columnName")}
                        placeholder={tSend("fullNamePlaceholder")}
                        className="bg-background"
                        onChange={(e) =>
                          setCsvRows((rows) => {
                            const newRows = [...rows];
                            newRows[i].name = e.target.value;
                            return newRows;
                          })
                        }
                      />
                      <Input
                        type="email"
                        inputMode="email"
                        autoComplete="off"
                        value={row.email}
                        aria-label={t("columnEmail")}
                        placeholder={tDirect("emailPlaceholder")}
                        className="bg-background"
                        onChange={(e) =>
                          setCsvRows((rows) => {
                            const newRows = [...rows];
                            newRows[i].email = e.target.value;
                            return newRows;
                          })
                        }
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader className="bg-surface-2 sticky top-0 z-10">
                    <TableRow className="h-10 hover:bg-transparent">
                      <TableHead className="w-12 text-center py-0">
                        <Checkbox
                          checked={csvRows.length > 0 && csvRows.every((r) => r.included)}
                          onCheckedChange={(checked) => {
                            setCsvRows((rows) => rows.map((r) => ({ ...r, included: !!checked })));
                          }}
                          aria-label={t("selectAll")}
                        />
                      </TableHead>
                      <TableHead className="text-xs font-semibold py-0">{t("columnName")}</TableHead>
                      <TableHead className="text-xs font-semibold py-0">{t("columnEmail")}</TableHead>
                      {hasEventColumn && (
                        <TableHead className="text-xs font-semibold py-0">{t("columnEvent")}</TableHead>
                      )}
                      <TableHead className="w-12 py-0 text-center" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {csvRows.map((row, i) => (
                      <TableRow key={i} className={cn("h-12", !row.included && "opacity-50 bg-surface-2")}>
                        <TableCell className="w-12 text-center py-2">
                          <Checkbox
                            checked={row.included}
                            onCheckedChange={(checked) => {
                              setCsvRows((rows) => {
                                const newRows = [...rows];
                                newRows[i].included = !!checked;
                                return newRows;
                              });
                            }}
                          />
                        </TableCell>
                        <TableCell className="py-2">
                          <Input
                            value={row.name}
                            placeholder={tSend("fullNamePlaceholder")}
                            className="bg-background md:max-w-[200px]"
                            onChange={(e) =>
                              setCsvRows((rows) => {
                                const newRows = [...rows];
                                newRows[i].name = e.target.value;
                                return newRows;
                              })
                            }
                          />
                        </TableCell>
                        <TableCell className="py-2">
                          <Input
                            value={row.email}
                            placeholder={tDirect("emailPlaceholder")}
                            className="bg-background md:max-w-[250px]"
                            onChange={(e) =>
                              setCsvRows((rows) => {
                                const newRows = [...rows];
                                newRows[i].email = e.target.value;
                                return newRows;
                              })
                            }
                          />
                        </TableCell>
                        {hasEventColumn && (
                          <TableCell className="py-2">
                            <div className="flex flex-col gap-0.5">
                              <div
                                className={cn(
                                  "text-xs font-medium truncate max-w-[150px]",
                                  row.matchedEvent
                                    ? "text-foreground"
                                    : "text-yellow-ink flex items-center gap-1",
                                )}
                              >
                                {!row.matchedEvent && <AlertCircle className="h-3 w-3" />}
                                {row.eventName || "\u2014"}
                              </div>
                              {row.matchedEvent ? (
                                <Chip size="sm" tone="green">
                                  {t("matched")}
                                </Chip>
                              ) : row.eventName ? (
                                <Chip size="sm" tone="yellow">
                                  {t("unmatched")}
                                </Chip>
                              ) : null}
                            </div>
                          </TableCell>
                        )}
                        <TableCell className="w-12 text-center py-2">
                          <IconButton
                            label={tc("remove")}
                            size="xs"
                            onClick={() => setCsvRows((rows) => rows.filter((_, idx) => idx !== i))}
                            className="text-ink-3 hover:text-red-ink"
                          >
                            <Trash2 />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              </>
            )}
          </div>
          {!fileName ? (
            <div className="pt-4">
              <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-[15px] font-medium">
                <Switch checked={useCustomColumns} onCheckedChange={setUseCustomColumns} />
                {t("customColumns")}
              </label>
              {useCustomColumns ? (
                <div className="grid gap-4 pt-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="batch-name-column">{t("nameColumnHeader")}</Label>
                    <Input id="batch-name-column" value={customNameCol} onChange={(e) => setCustomNameCol(e.target.value)} autoComplete="off" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="batch-email-column">{t("emailColumnHeader")}</Label>
                    <Input id="batch-email-column" value={customEmailCol} onChange={(e) => setCustomEmailCol(e.target.value)} autoComplete="off" />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {failedCount > 0 && !isSubmitting && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>{t("failedToQueue", { count: failedCount })}</AlertTitle>
          </Alert>
        )}
      </div>
      </div>
      <SheetFooter>
        <Button loading={isSubmitting} onClick={handleSubmit} disabled={chosenCount === 0 || isCheckingAttendance}>
          <Send className="rtl:-scale-x-100" />
          {tSend("send", { count: chosenCount })}
        </Button>
      </SheetFooter>

      <AttendanceVerifyDialog
        open={showVerifyDialog}
        onOpenChange={setShowVerifyDialog}
        unverifiedRows={unverifiedRows}
        onAllow={handleAllowUnverified}
        onDeny={handleDenyUnverified}
      />
    </>
  );
}
