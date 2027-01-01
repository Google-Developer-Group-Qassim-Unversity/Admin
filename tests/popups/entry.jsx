// One of each popup, on a long page with a sticky and a fixed bar.
import { NextIntlClientProvider } from "next-intl";
import { createRoot } from "react-dom/client";

import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Combobox } from "@/components/ui/combobox";
import { DateField } from "@/components/ui/date-field";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DirectionProvider } from "@/components/direction-provider";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

const options = Array.from({ length: 60 }, (_, i) => `option ${i}`);

function Popups({ at, style }) {
  return (
    <div style={{ position: "absolute", insetInline: 300, display: "flex", gap: 24, ...style }}>
      {["start", "center", "end"].map((align) => (
        <Popover key={align}>
          <PopoverTrigger id={`popover-${align}-${at}`}>{align}</PopoverTrigger>
          <PopoverContent align={align} style={{ height: 160 }}>A popover</PopoverContent>
        </Popover>
      ))}
      {["start", "end"].map((align) => (
        <DropdownMenu key={align}>
          <DropdownMenuTrigger id={`menu-${align}-${at}`}>{align}</DropdownMenuTrigger>
          <DropdownMenuContent align={align} style={{ width: 240, height: 160 }}>
            <DropdownMenuItem>First</DropdownMenuItem>
            <DropdownMenuItem>Second</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
      <Select defaultValue="option 1">
        <SelectTrigger id={`select-${at}`}><SelectValue /></SelectTrigger>
        <SelectContent style={{ width: 260, maxHeight: 240 }}>
          {options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
        </SelectContent>
      </Select>
      <div style={{ width: 120 }}>
        <Combobox id={`combobox-${at}`} label="Combobox" options={options.slice(0, 5).map((option) => ({ value: option, label: option }))} value="" onChange={() => {}} placeholder="Pick" searchPlaceholder="Search" emptyMessage="None" />
      </div>
      <div style={{ width: 120 }}><DateField id={`date-${at}`} value="2026-12-26" onValueChange={() => {}} /></div>
    </div>
  );
}

function Page() {
  return (
    <>
      <div id="sticky" style={{ position: "sticky", top: 0, height: 40 }}>Sticky bar</div>
      <div id="content" style={{ height: 3000, maxWidth: 1000, marginInline: "auto" }}>
        <Dialog>
          <DialogTrigger id="dialog" style={{ position: "absolute", top: 600 }}>Dialog</DialogTrigger>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>A dialog</DialogTitle>
            <Select defaultValue="option 1">
              <SelectTrigger id="select-in-dialog"><SelectValue /></SelectTrigger>
              <SelectContent>{options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
            </Select>
          </DialogContent>
        </Dialog>
        <AlertDialog>
          <AlertDialogTrigger id="alert-dialog" style={{ position: "absolute", top: 640 }}>Alert</AlertDialogTrigger>
          <AlertDialogContent aria-describedby={undefined}><AlertDialogTitle>An alert</AlertDialogTitle></AlertDialogContent>
        </AlertDialog>
        <Sheet>
          <SheetTrigger id="sheet" style={{ position: "absolute", top: 680 }}>Sheet</SheetTrigger>
          <SheetContent aria-describedby={undefined}><SheetTitle>A sheet</SheetTitle></SheetContent>
        </Sheet>
        <Popups at="top" style={{ top: 420 }} />
        <Popups at="bottom" style={{ top: 940 }} />
      </div>
      <div id="fixed" style={{ position: "fixed", insetInline: 0, bottom: 0, height: 40 }}>Fixed bar</div>
    </>
  );
}

const locale = document.documentElement.lang;
createRoot(document.getElementById("root")).render(
  <NextIntlClientProvider locale={locale} messages={locale === "ar" ? ar : en} timeZone="Asia/Riyadh">
    <DirectionProvider dir={document.documentElement.dir}>
      <Page />
    </DirectionProvider>
  </NextIntlClientProvider>,
);
