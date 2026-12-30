"use client";

import * as React from "react";
import {
  Building2, CalendarDays, CalendarPlus, Copy, ExternalLink, Globe, Inbox, LayoutGrid, Mail, MoreHorizontal, Pencil, Plus, QrCode, RotateCcw, ScrollText, Send, Trash2, Trophy, UserPlus, Users,
} from "lucide-react";

import { ConfirmChange } from "@/components/confirm-change";
import { CopyLink } from "@/components/copy-link";
import { DirectionProvider } from "@/components/direction-provider";
import { EventLine, RowLine } from "@/components/event-line";
import { Faces, FloodCard, LoopArt, type FloodTone } from "@/components/flood-card";
import { Count, IconTile, SectionHead } from "@/components/gdg";
import { LIST_ROW, RowChevron } from "@/components/list-card";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberPicker } from "@/components/member-picker";
import { PageHeader } from "@/components/page-header";
import { RecipientRows } from "@/components/recipient-rows";
import { Stats } from "@/components/stats";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PickerField } from "@/components/ui/picker-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SearchField } from "@/components/ui/search-field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowTitle, TableSort } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import type { RecipientRow } from "@/app/manage-emails/types";
import type { JourneyTone, Line } from "@/lib/journey";
import { cn } from "@/lib/utils";

import { ShowStates } from "./show-states";

/*
 * The words here are the page's own, always in Arabic: it never ships to
 * production, and the parts have to hold real Arabic. A new shared part gets a
 * section; a part that isn't here isn't shared.
 */

const LONG = "ورشة بناء تطبيقات الذكاء الاصطناعي التوليدي باستخدام Gemini وFirebase للمبتدئين والمتقدمين";
const DEPARTMENTS = [
  { value: "ai", label: "الذكاء الاصطناعي", hint: "31 عضو" },
  { value: "apps", label: "تطوير التطبيقات", hint: "24 عضو" },
  { value: "web", label: "تطوير الويب", hint: "28 عضو" },
  { value: "cyber", label: "الأمن السيبراني", hint: "19 عضو" },
  { value: "cloud", label: "الحوسبة السحابية", hint: "15 عضو" },
  { value: "games", label: "تطوير الألعاب", hint: "12 عضو" },
  { value: "design", label: "التصميم", hint: "12 عضو" },
  { value: "media", label: "الإعلام", hint: "17 عضو" },
  { value: "logistics", label: "اللوجستيات", hint: "18 عضو" },
  { value: "hr", label: "الموارد البشرية وشؤون الأعضاء والتطوير الداخلي", hint: "9 أعضاء" },
];
const PEOPLE = [
  { id: 1, name: "نورة العتيبي", number: "441103571", department: "تطوير التطبيقات", account: true, last: "2 أكتوبر" },
  { id: 2, name: "عبدالرحمن بن عبدالعزيز بن محمد الشمري", number: "441110713", department: "الذكاء الاصطناعي", account: false, last: "ما فيه نشاط" },
  { id: 3, name: "Omar Haddad", number: "441135710", department: "التصميم", account: true, last: "أمس" },
];

/** One part: its name in code, when to use it, and its specimens. */
function Part({ id, title, code, use, children, className }: { id: string; title: string; code: string; use: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-10">
      <SectionHead id={`${id}-title`} title={title} action={<code dir="ltr" className="text-ink-3 font-sans text-[13px] font-medium">{code}</code>} className="pb-0" />
      <p className="text-ink-2 max-w-[70ch] pb-3 text-[15px]">{use}</p>
      <Card as="div" className={cn("flex flex-col gap-6", className)}>
        {children}
      </Card>
    </section>
  );
}

/** Specimens with the name of their state under each. */
function Row({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      {label ? <h3 className="text-ink-3 text-[13px] font-bold">{label}</h3> : null}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-4">{children}</div>
    </div>
  );
}

function Is({ state, show, children, className }: { state: string; show?: "hover" | "press" | "focus"; children: React.ReactNode; className?: string }) {
  return (
    <div data-show={show} className={cn("flex max-w-full min-w-0 flex-col items-start gap-2", className)}>
      {children}
      <span className="text-ink-3 text-[12px]">{state}</span>
    </div>
  );
}

const PARTS = [
  ["buttons", "الأزرار"], ["tabs", "التبويبات"], ["toggle", "المبدّل"], ["select", "القائمة"], ["fields", "الحقول"], ["chips", "الشارات"], ["cards", "البطاقات"], ["line", "خط الفعالية"], ["table", "الجدول"], ["windows", "النوافذ"], ["people", "الناس"], ["empty", "الفاضي"], ["link", "الرابط"], ["motion", "الحركة"],
] as const;

export function ComponentsPage() {
  return (
    // Arabic whatever the reader's language: the page is about how the parts hold it.
    <DirectionProvider dir="rtl">
      <div dir="rtl" lang="ar" className="flex w-full max-w-[1100px] flex-col gap-10">
        <ShowStates />
        <div className="flex flex-col gap-4">
          <PageHeader title="المكونات" description="كل جزء مشترك في اللوحة، بكل حالاته. مرّر عليها، اضغطها، وتنقل بينها بزر Tab." />
          <nav aria-label="المكونات" className="flex flex-wrap gap-1.5">
            {PARTS.map(([id, name]) => (
              <Button key={id} asChild variant="secondary" size="sm">
                <a href={`#${id}`}>{name}</a>
              </Button>
            ))}
          </nav>
        </div>
        <Buttons />
        <TabsPart />
        <TogglePart />
        <SelectPart />
        <Fields />
        <Chips />
        <Cards />
        <LinePart />
        <TablePart />
        <Windows />
          <People />
        <Empty />
        <LinkPart />
        <Motion />
      </div>
    </DirectionProvider>
  );
}

function Buttons() {
  const [sending, setSending] = React.useState(false);
  React.useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => setSending(false), 1600);
    return () => clearTimeout(timer);
  }, [sending]);
  return (
    <Part id="buttons" title="الزر" code="Button, IconButton" use="زر أساسي واحد في كل مكان، والباقي خفيف جنبه. الأيقونة لحالها دايم يطلع اسمها إذا مررت عليها.">
      <Row label="الأنواع">
        <Is state="أساسي"><Button><Plus />أعط نقاط</Button></Is>
        <Is state="ثانوي"><Button variant="outline"><Pencil />عدل البيانات</Button></Is>
        <Is state="هادي"><Button variant="secondary">اعرض الكل</Button></Is>
        <Is state="بدون إطار"><Button variant="ghost">إلغاء</Button></Is>
        <Is state="يفتح حذف"><Button variant="destructive"><Trash2 />حذف</Button></Is>
        <Is state="يأكد الحذف"><Button variant="danger">احذفها</Button></Is>
        <Is state="رابط"><Button variant="link">شف التفاصيل</Button></Is>
      </Row>
      <Row label="الحالات">
        <Is state="عادي"><Button><Send />أرسل</Button></Is>
        <Is state="عليه المؤشر" show="hover"><Button><Send />أرسل</Button></Is>
        <Is state="مضغوط" show="press"><Button><Send />أرسل</Button></Is>
        <Is state="بالكيبورد" show="focus"><Button><Send />أرسل</Button></Is>
        <Is state="مقفل"><Button disabled><Send />أرسل</Button></Is>
        <Is state="يشتغل"><Button loading><Send />أرسل</Button></Is>
        <Is state="جربه"><Button loading={sending} onClick={() => setSending(true)}><Send />أرسل</Button></Is>
      </Row>
      <Row>
        <Is state="عادي"><Button variant="outline">من ملف</Button></Is>
        <Is state="عليه المؤشر" show="hover"><Button variant="outline">من ملف</Button></Is>
        <Is state="مضغوط" show="press"><Button variant="outline">من ملف</Button></Is>
        <Is state="بالكيبورد" show="focus"><Button variant="outline">من ملف</Button></Is>
        <Is state="مقفل"><Button variant="outline" disabled>من ملف</Button></Is>
        <Is state="يشتغل"><Button variant="outline" loading>من ملف</Button></Is>
      </Row>
      <Row label="المقاسات">
        <Is state="كبير، لبطاقة ملونة"><Button size="xl"><CalendarPlus />احجز فعالية</Button></Is>
        <Is state="عادي"><Button><CalendarPlus />احجز فعالية</Button></Is>
        <Is state="صغير، داخل صف"><Button size="sm"><CalendarPlus />احجز فعالية</Button></Is>
      </Row>
      <Row label="أيقونة لحالها">
        <Is state="عادي"><IconButton label="نسخ"><Copy /></IconButton></Is>
        <Is state="عليه المؤشر" show="hover"><IconButton label="نسخ"><Copy /></IconButton></Is>
        <Is state="بالكيبورد" show="focus"><IconButton label="نسخ"><Copy /></IconButton></Is>
        <Is state="مقفل"><IconButton label="نسخ" disabled><Copy /></IconButton></Is>
        <Is state="يشتغل"><IconButton label="نسخ" loading><Copy /></IconButton></Is>
        <Is state="بإطار"><IconButton label="تحديث" variant="outline"><RotateCcw /></IconButton></Is>
        <Is state="صغير"><IconButton label="تعديل" size="sm"><Pencil /></IconButton></Is>
      </Row>
    </Part>
  );
}

function TabsPart() {
  return (
    <Part id="tabs" title="التبويبات" code="Tabs, LinkTabs" use="نفس النظام من أكثر من زاوية. الخط يمشي للتبويب اللي تفتحه، والرقم الأصفر شغل ينتظرك.">
      <Tabs defaultValue="requests">
        <TabsList aria-label="النقاط">
          <TabsTrigger value="mine" icon={Trophy}>قسمي</TabsTrigger>
          <TabsTrigger value="requests" icon={Inbox} count={2} mine>الطلبات</TabsTrigger>
          <TabsTrigger value="all" icon={ScrollText} count={148}>كل النقاط</TabsTrigger>
          <TabsTrigger value="values">قيم النقاط</TabsTrigger>
          <TabsTrigger value="off" disabled>مقفل</TabsTrigger>
        </TabsList>
        <TabsContent value="mine">نقاط قسمك هالفصل.</TabsContent>
        <TabsContent value="requests">طلبين ينتظرون ردك.</TabsContent>
        <TabsContent value="all">كل نقطة انعطت.</TabsContent>
        <TabsContent value="values">كم تسوى كل مشاركة.</TabsContent>
      </Tabs>
    </Part>
  );
}

function TogglePart() {
  const [scope, setScope] = React.useState("mine");
  const [place, setPlace] = React.useState("onsite");
  const [state, setState] = React.useState("waiting");
  return (
    <Part id="toggle" title="المبدّل" code="Toggle" use="يفلتر نفس البيانات، أو يختار بين كم خيار قصير. ما يغير وش تسوي الضغطة في مكان ثاني.">
      <Row>
        <Is state="فلتر"><Toggle fit label="فعاليات مين" value={scope} onValueChange={setScope} options={[{ value: "mine", label: "فعاليات قسمي" }, { value: "club", label: "كل النادي" }]} /></Is>
        <Is state="بأيقونات"><Toggle fit label="المكان" value={place} onValueChange={setPlace} options={[{ value: "onsite", label: "حضوري", icon: Building2 }, { value: "remote", label: "عن بعد", icon: Globe }]} /></Is>
        <Is state="بأرقام"><Toggle fit label="المتقدمين" value={state} onValueChange={setState} options={[{ value: "waiting", label: "ينتظرون", count: 3, mine: true }, { value: "accepted", label: "انقبلوا", count: 41 }, { value: "rejected", label: "انرفضوا" }]} /></Is>
      </Row>
      <Row label="الحالات">
        <Is state="عليه المؤشر" show="hover"><Toggle fit label="مثال" value="a" onValueChange={() => {}} options={[{ value: "a", label: "المختار" }, { value: "b", label: "الثاني" }]} /></Is>
        <Is state="خيار ما ينفع"><Toggle fit label="مثال" value="a" onValueChange={() => {}} options={[{ value: "a", label: "المختار" }, { value: "b", label: "الثاني", disabled: true }]} /></Is>
        <Is state="مقفل"><Toggle fit label="مثال" value="a" disabled onValueChange={() => {}} options={[{ value: "a", label: "المختار" }, { value: "b", label: "الثاني" }]} /></Is>
        <Is state="صغير"><Toggle fit size="sm" label="مثال" value="a" onValueChange={() => {}} options={[{ value: "a", label: "المختار" }, { value: "b", label: "الثاني" }]} /></Is>
      </Row>
    </Part>
  );
}

function Pick({ value, className, ...props }: { value?: string } & Partial<React.ComponentProps<typeof SelectTrigger>>) {
  return (
    <Select defaultValue={value}>
      <SelectTrigger className={cn("w-56", className)} aria-label="القسم" {...props}>
        <SelectValue placeholder="اختر القسم" />
      </SelectTrigger>
      <SelectContent>
        {DEPARTMENTS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function SelectPart() {
  const [department, setDepartment] = React.useState("");
  const [place, setPlace] = React.useState("");
  return (
    <Part id="select" title="القائمة والبحث فيها" code="Select, Combobox" use="خيار واحد من قائمة معروفة. إذا القائمة طويلة أو الواحد يعرف وش يبي، تقدر تكتب فيها. إذا الخيارات قليلة وقصيرة، المبدّل أحسن.">
      <Row label="جربها">
        <Is state="قائمة"><Pick value="apps" /></Is>
        <Is state="باسم الفلتر">
          <Select defaultValue="now">
            <SelectTrigger label="الحالة"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="now">الحالية</SelectItem>
              <SelectItem value="done">المنتهية</SelectItem>
              <SelectItem value="cancelled">الملغية</SelectItem>
            </SelectContent>
          </Select>
        </Is>
        <Is state="بمجموعات وسطر ثاني">
          <Select>
            <SelectTrigger className="w-60" aria-label="مين يستلمها"><SelectValue placeholder="مين يستلمها؟" /></SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>الأقسام التخصصية</SelectLabel>
                {DEPARTMENTS.slice(0, 3).map((d) => <SelectItem key={d.value} value={d.value} hint={d.hint}>{d.label}</SelectItem>)}
              </SelectGroup>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel>الأقسام الإدارية</SelectLabel>
                {DEPARTMENTS.slice(6).map((d) => <SelectItem key={d.value} value={d.value} hint={d.hint} disabled={d.value === "media"}>{d.label}</SelectItem>)}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Is>
        <Is state="تكتب فيها" className="w-64"><Combobox label="القسم" options={DEPARTMENTS} value={department} onChange={setDepartment} placeholder="اختر القسم" searchPlaceholder="ابحث عن قسم" emptyMessage="ما فيه قسم بهذا الاسم" /></Is>
        <Is state="وتقدر تضيف جديد" className="w-64"><Combobox label="القاعة" options={[{ value: "104", label: "قاعة 104" }, { value: "theatre", label: "مسرح كلية الحاسب" }]} value={place} onChange={setPlace} placeholder="وين المكان؟" searchPlaceholder="ابحث أو اكتب قاعة" emptyMessage="ما فيه قاعة بهذا الاسم" createLabel={(typed) => `استخدم "${typed}"`} /></Is>
      </Row>
      <Row label="الحالات">
        <Is state="فاضية"><Pick /></Is>
        <Is state="عليها المؤشر" show="hover"><Pick value="apps" /></Is>
        <Is state="بالكيبورد" show="focus"><Pick value="apps" /></Is>
        <Is state="فيها خطأ"><Pick aria-invalid /></Is>
        <Is state="مقفلة"><Pick value="apps" disabled /></Is>
        <Is state="القائمة في الطريق"><Pick loading /></Is>
        <Is state="اسم طويل"><Pick value="hr" /></Is>
        <Is state="صغيرة"><Pick value="ai" size="sm" className="w-44" /></Is>
      </Row>
    </Part>
  );
}

function Fields() {
  const [search, setSearch] = React.useState("");
  const [day, setDay] = React.useState<Date | undefined>();
  const [open, setOpen] = React.useState(false);
  return (
    <Part id="fields" title="الحقول" code="Input, Textarea, SearchField, PickerField, Calendar, Checkbox, Switch" use="كلها بنفس الطول والإطار، وتتلون بالأزرق إذا كنت فيها. العنوان فوق الحقل والخطأ تحته.">
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="c-name">اسم الفعالية</Label><Input id="c-name" placeholder="مثلا: مقدمة في Flutter" /></div>
        <div className="flex flex-col gap-1.5" data-show="hover"><Label htmlFor="c-hover">عليه المؤشر</Label><Input id="c-hover" defaultValue="ورشة Git و GitHub" /></div>
        <div className="flex flex-col gap-1.5" data-show="focus"><Label htmlFor="c-focus">تكتب فيه</Label><Input id="c-focus" defaultValue="ورشة Git و GitHub" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="c-bad">فيه خطأ</Label><Input id="c-bad" aria-invalid aria-describedby="c-bad-why" defaultValue="0" /><p id="c-bad-why" className="text-red-ink text-[14px]">أقل عدد مقاعد هو 1.</p></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="c-off">مقفل</Label><Input id="c-off" disabled defaultValue="تطوير التطبيقات" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="c-long">نص طويل</Label><Input id="c-long" defaultValue={LONG} /></div>
        <div className="flex flex-col gap-1.5"><Label>بحث</Label><SearchField value={search} onValueChange={setSearch} placeholder="ابحث بالاسم أو الرقم الجامعي" /></div>
        <div className="flex flex-col gap-1.5"><Label>بحث يدوّر</Label><SearchField value="نورة" onValueChange={() => {}} placeholder="ابحث" loading /></div>
        <div className="flex flex-col gap-1.5">
          <Label>يوم</Label>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <PickerField icon={CalendarDays} placeholder="اختر اليوم">{day?.toLocaleDateString("ar-u-nu-latn-ca-gregory", { weekday: "long", day: "numeric", month: "long" })}</PickerField>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar mode="single" selected={day} onSelect={(next) => { setDay(next); setOpen(false); }} disabled={{ dayOfWeek: [5] }} />
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2"><Label htmlFor="c-text">وصف</Label><Textarea id="c-text" rows={3} placeholder="وش بيتعلمون؟" /></div>
        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-3 font-medium"><Checkbox defaultChecked />ضيافة</label>
          <label className="flex min-h-11 items-center gap-3 font-medium"><Checkbox />باص</label>
          <label className="text-ink-3 flex min-h-11 items-center gap-3 font-medium"><Checkbox disabled checked />مقفل</label>
          <label className="flex min-h-11 items-center gap-3 font-medium"><Switch defaultChecked />التسجيل مفتوح</label>
          <label className="flex min-h-11 items-center gap-3 font-medium"><Switch />ذكّرهم قبلها بيوم</label>
        </div>
      </div>
    </Part>
  );
}

function Chips() {
  return (
    <Part id="chips" title="الشارة" code="Chip, Count, MemberAvatar, IconTile" use="كلمة أو كلمتين عن حالة الشيء. الأخضر تم أو شغال، الأصفر دورك، الأحمر رجع أو تأخر، الأزرق عند غيرك. تنقرا وما تنضغط.">
      <Row label="الحالات">
        <Chip tone="green" dot>منشورة</Chip>
        <Chip tone="yellow" dot>تنتظر ردك</Chip>
        <Chip tone="red" dot>رجعت</Chip>
        <Chip tone="blue" dot>عند التصميم</Chip>
        <Chip dot>مسودة</Chip>
        <Chip tone="outline">نائب</Chip>
        <Chip tone="ink">قائد</Chip>
        <Chip tone="green" size="sm">+12</Chip>
        <Chip size="sm">خاص</Chip>
      </Row>
      <Row label="عدد">
        <Count>14</Count>
        <Count tone="yellow">3</Count>
        <Count tone="red">2</Count>
      </Row>
      <Row label="أشخاص وأيقونات">
        <MemberAvatar name="نورة العتيبي" size="lg" />
        <MemberAvatar name="نورة العتيبي" />
        <MemberAvatar name="Omar Haddad" tone="green" />
        <MemberAvatar name="نورة العتيبي" size="sm" />
        <IconTile tone="blue" icon={CalendarDays} />
        <IconTile tone="green" icon={Trophy} />
        <IconTile tone="yellow" icon={Inbox} />
        <IconTile tone="red" icon={Mail} />
        <IconTile tone="neutral" icon={LayoutGrid} />
      </Row>
    </Part>
  );
}

function Cards() {
  const tones: { tone: FloodTone; title: string; body: string; action: string }[] = [
    { tone: "yellow", title: "مسابقة البرمجة التنافسية", body: "ما نزلت للأعضاء للحين", action: "كمّلها وانشرها" },
    { tone: "red", title: "مقدمة في Flutter", body: "محجوزة لك لين بكرة 5:00 م", action: "كمّل البيانات" },
    { tone: "blue", title: "أيام الاختبارات مقفلة", body: "قسم الويب يبي يوم 7 فبراير", action: "رد عليه" },
    { tone: "green", title: "الفعالية شغالة الحين", body: "حضر 86 من 120", action: "افتح الحضور" },
  ];
  return (
    <section id="cards" aria-labelledby="cards-title" className="scroll-mt-10">
      <SectionHead id="cards-title" title="البطاقات" action={<code dir="ltr" className="text-ink-3 font-sans text-[13px] font-medium">Card, FloodCard, Stats</code>} className="pb-0" />
      <p className="text-ink-2 max-w-[70ch] pb-3 text-[15px]">الأبيض للمحتوى، والمضاءة تقول وين أنت، والملونة للشيء الواحد اللي يطلب منك شيء في الصفحة.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><h3 className="text-[17px] font-extrabold">بطاقة عادية</h3><p className="text-ink-2 mt-1">يجلس عليها المحتوى.</p></Card>
        <Card lit><h3 className="text-[17px] font-extrabold">بطاقة مضاءة</h3><p className="text-ink-2 mt-1">راس الصفحة: فعالية أو قسمك.</p></Card>
        <Card as="div" link className="group flex items-center gap-3">
          <IconTile tone="blue" icon={Inbox} />
          <a href="#cards" className="flex-1 font-extrabold outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2">بطاقة كلها رابط</a>
          <RowChevron />
        </Card>
        <Card as="div" flush>
          {["صف ينفتح", LONG].map((name) => (
            <a key={name} href="#cards" className={cn(LIST_ROW, "last:border-b-0")}>
              <IconTile tone="neutral" icon={CalendarDays} />
              <span className="min-w-0 flex-1 truncate font-bold">{name}</span>
              <RowChevron />
            </a>
          ))}
        </Card>
        {tones.map((c) => (
          <FloodCard key={c.tone} tone={c.tone} className="flex flex-col items-start gap-1 p-6">
            <h3 className="text-[21px] leading-snug font-black">{c.title}</h3>
            <p className="text-ink-2 font-medium">{c.body}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button>{c.action}</Button>
              <Button variant="outline">بعدين</Button>
            </div>
          </FloodCard>
        ))}
      </div>
      <div className="pt-8">
        <Stats items={[
          { key: "a", tone: "blue", label: "كل الأعضاء", value: "1,284" },
          { key: "b", tone: "yellow", label: "بدون حساب", value: "182" },
          { key: "c", tone: "green", label: "فعالية هالفصل", value: "37", note: "5 منها الشهر هذا" },
        ]} />
      </div>
    </section>
  );
}

const WRITTEN = { event: "done", design_brief: "done", logistics_brief: "done", send: "done" } as const;
const AHEAD = { applicants: "later", attendance: "later", points: "later", wrap: "later" } as const;
const LINES: { state: string; tone: JourneyTone; line: Line }[] = [
  { state: "دورك: البيانات", tone: "yellow", line: { event: "mine", design_brief: "later", logistics_brief: "later", send: "later", design: "later", logistics: "later", media: "later", publish: "later", ...AHEAD } },
  { state: "البوستر والمكان مع بعض", tone: "blue", line: { ...WRITTEN, design: "theirs", logistics: "theirs", media: "later", publish: "later", ...AHEAD } },
  { state: "رجعها التصميم", tone: "red", line: { ...WRITTEN, design: "back", logistics: "done", media: "later", publish: "later", ...AHEAD } },
  { state: "الإعلان", tone: "blue", line: { ...WRITTEN, design: "done", logistics: "done", media: "theirs", publish: "later", ...AHEAD } },
  { state: "شغالة الحين", tone: "green", line: { ...WRITTEN, design: "done", logistics: "done", media: "done", publish: "done", applicants: "done", attendance: "live", points: "later", wrap: "later" } },
  { state: "بدون حجز", tone: "yellow", line: { event: "done", publish: "mine", ...AHEAD } },
];

function LinePart() {
  return (
    <Part id="line" title="خط الفعالية" code="EventLine, RowLine" use="ثلاث حلقات: الحجز والتجهيز والفعالية. اللي تفتحها تنفرد على الخط وتطلع خطواتها. الكبير فوق صفحة الفعالية، والصغير في القوائم. لون الخطوة يقول دور مين.">
      {LINES.map(({ state, tone, line }) => (
        <div key={state} className="flex flex-col gap-2">
          <p className="text-ink-3 text-[13px] font-medium">{state}</p>
          <EventLine line={line} tone={tone} steps={{}} />
          <div className="border-line border-t pt-3"><RowLine line={line} tone={tone} className="max-w-100" /></div>
        </div>
      ))}
    </Part>
  );
}

function TablePart() {
  const [opened, setOpened] = React.useState<(typeof PEOPLE)[number] | null>(null);
  const [sorted, setSorted] = React.useState<false | "asc" | "desc">(false);
  const rows = sorted ? [...PEOPLE].sort((a, b) => a.name.localeCompare(b.name, "ar") * (sorted === "asc" ? 1 : -1)) : PEOPLE;
  return (
    <section id="table" aria-labelledby="table-title" className="scroll-mt-10">
      <SectionHead id="table-title" title="الجدول" action={<code dir="ltr" className="text-ink-3 font-sans text-[13px] font-medium">Table, TableRow onOpen</code>} className="pb-0" />
      <p className="text-ink-2 max-w-[70ch] pb-3 text-[15px]">اضغط أي مكان في الصف وينفتح. الأزرار اللي داخله لها ضغطتها، وتحديد النص ما يفتحه.</p>
      <Card as="div" flush>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}>
                <TableSort sorted={sorted} onClick={() => setSorted(sorted === "asc" ? "desc" : "asc")}>الاسم</TableSort>
              </TableHead>
              <TableHead>الرقم الجامعي</TableHead>
              <TableHead>القسم</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead><span className="sr-only">خيارات</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((person) => (
              <TableRow key={person.id} onOpen={() => setOpened(person)}>
                <TableCell>
                  <span className="flex items-center gap-3">
                    <MemberAvatar name={person.name} />
                    <TableRowTitle onClick={() => setOpened(person)}><bdi>{person.name}</bdi></TableRowTitle>
                  </span>
                </TableCell>
                <TableCell className="tabular">{person.number}</TableCell>
                <TableCell>{person.department}</TableCell>
                <TableCell><Chip dot tone={person.account ? "green" : "neutral"}>{person.account ? "عنده حساب" : "بدون حساب"}</Chip></TableCell>
                <TableCell className="text-end"><IconButton size="sm" label={`راسل ${person.name}`}><Mail /></IconButton></TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell colSpan={5}><Skeleton className="h-6 w-full" /></TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>
      <PersonSheet person={opened} onClose={() => setOpened(null)} />
    </section>
  );
}

function PersonSheet({ person, onClose }: { person: (typeof PEOPLE)[number] | null; onClose: () => void }) {
  return (
    <Sheet open={person !== null} onOpenChange={(next) => !next && onClose()}>
      <SheetContent>
        <SheetHeader className="p-6 pe-16 pb-0">
          <SheetTitle><bdi>{person?.name}</bdi></SheetTitle>
          <SheetDescription>{person?.department}</SheetDescription>
        </SheetHeader>
        <dl className="px-6">
          {[["الرقم الجامعي", person?.number], ["آخر نشاط", person?.last]].map(([term, value]) => (
            <div key={term} className="border-line flex min-h-12 items-center gap-4 border-b last:border-b-0">
              <dt className="text-ink-2 w-32">{term}</dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <SheetFooter>
          <Button className="flex-1"><Mail />راسله</Button>
          <Button variant="outline" className="flex-1" onClick={onClose}>إغلاق</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function Windows() {
  const [revoking, setRevoking] = React.useState(false);
  return (
    <Part id="windows" title="النوافذ" code="Sheet, Dialog, AlertDialog, ConfirmChange, DropdownMenu" use="الجانبية لصفحة ثانية جنب صفحتك، ودايم من اليمين. اللي في النص لسؤال أو نموذج قصير. والحذف، وأي شيء يتغير على طول، يسألك أول.">
      <Row>
        <Sheet>
          <SheetTrigger asChild><Button variant="outline">نافذة جانبية</Button></SheetTrigger>
          <SheetContent>
            <SheetHeader className="p-6 pe-16"><SheetTitle>تطوير التطبيقات</SheetTitle><SheetDescription>24 عضو هالفصل</SheetDescription></SheetHeader>
            <SheetFooter><SheetClose asChild><Button variant="outline">إلغاء</Button></SheetClose><SheetClose asChild><Button>احفظ</Button></SheetClose></SheetFooter>
          </SheetContent>
        </Sheet>
        <Dialog>
          <DialogTrigger asChild><Button variant="outline">نافذة قصيرة</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>أضف عضو</DialogTitle><DialogDescription>توصله رسالة يفتح فيها حسابه.</DialogDescription></DialogHeader>
            <div className="flex flex-col gap-1.5"><Label htmlFor="c-new">الاسم</Label><Input id="c-new" /></div>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">إلغاء</Button></DialogClose>
              <DialogClose asChild><Button><UserPlus />أضفه</Button></DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button variant="destructive"><Trash2 />حذف</Button></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>تحذف الفعالية؟</AlertDialogTitle><AlertDialogDescription>يروح معها 41 متقدم وما ترجع.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>خلها</AlertDialogCancel><AlertDialogAction variant="danger">احذفها</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button variant="outline" onClick={() => setRevoking(true)}>تغيير على طول</Button>
        {revoking ? (
          <ConfirmChange
            title="تسحب صلاحية النقاط من نورة؟"
            action="اسحبها"
            danger
            pending={false}
            onConfirm={() => setRevoking(false)}
            onClose={() => setRevoking(false)}
          />
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><IconButton label="خيارات" variant="outline"><MoreHorizontal /></IconButton></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-52">
            <DropdownMenuItem><Pencil />عدل البيانات</DropdownMenuItem>
            <DropdownMenuItem><Users />شف المتقدمين</DropdownMenuItem>
            <DropdownMenuItem disabled><Send />أرسل الشهادات</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive"><Trash2 />احذفها</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Row>
    </Part>
  );
}

function People() {
  const [open, setOpen] = React.useState(false);
  const [rows, setRows] = React.useState<RecipientRow[]>([]);
  return (
    <Part id="people" title="اختيار الناس" code="MemberPicker, RecipientRows" use="قائمة وحدة تختار منها عضو أو أكثر، في أي مكان تحتاج فيه عضو. والثانية للي ترسل لهم وبعضهم مو أعضاء: اكتب اسمه وبريده.">
      <Row>
        <Button variant="outline" onClick={() => setOpen(true)}><UserPlus />اختر عضو</Button>
        <MemberPicker open={open} onOpenChange={setOpen} title="اختر عضو" onPick={() => setOpen(false)} />
      </Row>
      <RecipientRows value={rows} onChange={setRows} />
    </Part>
  );
}

function Empty() {
  return (
    <section id="empty" aria-labelledby="empty-title" className="scroll-mt-10">
      <SectionHead id="empty-title" title="ما فيه شيء" action={<code dir="ltr" className="text-ink-3 font-sans text-[13px] font-medium">EmptyState, Skeleton, Spinner</code>} className="pb-0" />
      <p className="text-ink-2 max-w-[70ch] pb-3 text-[15px]">وجوه النادي، وش اللي بيكون هنا، وكيف تعبيه. سطر واحد يكفي إذا الصفحة فيها وجوه أصلا أو البحث ما طلع شيء.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card as="div" flush><EmptyState size="page" title="ما فيه فعاليات للحين" action={<Button><CalendarPlus />احجز فعالية</Button>}>أول ما تحجز، تطلع هنا بخطواتها.</EmptyState></Card>
        <Card as="div" flush><EmptyState size="page" mood="lost" title="ما لقينا هالصفحة" action={<Button variant="outline">ارجع للرئيسية</Button>}>يمكن انحذفت أو الرابط ناقص.</EmptyState></Card>
        <Card as="div" flush><EmptyState mood="happy">ما فيه شيء ينتظرك.</EmptyState></Card>
        <Card as="div" flush className="flex flex-col justify-center"><EmptyState size="line" action={<Button variant="outline" size="sm">امسح البحث</Button>}>ما لقينا أحد بهذا البحث</EmptyState></Card>
        <Card as="div" className="flex flex-col gap-3 md:col-span-2"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-11 w-full" /><span className="text-ink-2 flex items-center gap-2"><Spinner />نجيب القائمة</span></Card>
      </div>
    </section>
  );
}

function LinkPart() {
  return (
    <Part id="link" title="الرابط اللي ينتسخ" code="CopyLink" use="عنوان الناس يودونه لمكان ثاني. تقدر تحدد نصه، والزر نفسه يقول لك انتسخ.">
      <CopyLink url="https://gdg-q.com/events/209" label="رابط الفعالية" copyLabel="انسخ الرابط">
        <IconButton size="sm" label="رمز QR"><QrCode /></IconButton>
        <IconButton size="sm" label="افتحها"><ExternalLink /></IconButton>
      </CopyLink>
      <div className="max-w-xs"><CopyLink url="https://docs.google.com/forms/d/e/1FAIpQLSf-a-very-long-form-address/viewform" label="نموذج التسجيل" /></div>
    </Part>
  );
}

function Motion() {
  const [run, setRun] = React.useState(0);
  return (
    <section id="motion" aria-labelledby="motion-title" className="scroll-mt-10">
      <SectionHead id="motion-title" title="الحركة" action={<Button variant="outline" size="sm" onClick={() => setRun(run + 1)}><RotateCcw />عيدها</Button>} className="pb-0" />
      <p className="text-ink-2 max-w-[70ch] pb-3 text-[15px]">حركتين بس: خط يرسم نفسه مرة، وعلامة تنزلق للمكان الجديد. وتوقف كلها إذا الجهاز طالب حركة أقل.</p>
      <div key={run} className="grid gap-4 md:grid-cols-2">
        <FloodCard tone="yellow" className="min-h-56 p-7">
          <LoopArt className="absolute inset-y-0 end-0 -z-10 h-full w-[260px]" />
          <h3 className="text-[21px] font-black">تطوير التطبيقات الثاني</h3>
          <p className="tabular text-[64px] leading-none font-black">241</p>
        </FloodCard>
        <Card as="div" className="flex flex-col justify-center gap-5">
          {[100, 82, 64].map((width, i) => (
            <span key={width} aria-hidden="true" className="bg-surface-2 h-2.5 overflow-hidden rounded-full">
              <span className={cn("animate-bar block h-full rounded-full", i === 1 ? "bg-(--pill)" : "bg-[var(--st-blue)]/45")} style={{ width: `${width}%` }} />
            </span>
          ))}
          <Faces mood="happy" className="h-24 self-center" />
        </Card>
      </div>
    </section>
  );
}
