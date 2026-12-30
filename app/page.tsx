"use client";
import { useEffect, useMemo, useState } from "react";

/* ---------- الأنواع ---------- */
type Doctor = {
  id: string; name: string; spec: string; city: string; clinic: string;
  price: number; rating: number; reviews: number; exp: number; img: string;
  about: string; days: number[]; times: string[]; code: string;
};
type BookingStatus = "new" | "confirmed" | "cancelled" | "done" | "noshow";
type Booking = {
  id: string; doctorId: string; date: string; time: string;
  patient: string; phone: string; age: string; reason: string;
  status: BookingStatus; createdAt: number;
  bookedBy?: string; // "المريض" أو اسم الأسيستنت — يظهر للدكتور فقط
};
/* أسيستنت بصلاحية يمنحها الدكتور نفسه؛ بدون تفعيله لا تستطيع الدخول */
type Assistant = {
  id: string; doctorId: string; name: string; code: string;
  active: boolean; createdAt: number;
};
/* طلب إلغاء من الأسيستنت — لا يتنفذ إلا بموافقة الدكتور */
type CancelRequest = {
  id: string; bookingId: string; doctorId: string;
  assistantId: string; assistantName: string; reason: string;
  status: "pending" | "approved" | "rejected";
  createdAt: number; decidedAt?: number;
};
type Patient = { name: string; phone: string };
/* إشعار داخل المنصة — كل دور يشوف إشعاراته هو بس */
type AppNotification = {
  id: string; audience: "doctor" | "assistant" | "patient";
  targetId: string; // doctorId أو assistantId أو رقم موبايل المريض
  title: string; body: string; createdAt: number; read: boolean;
};
/* قائمة انتظار: أول منتظر يوصله إشعار لما موعد يفضى، والموعد بيتحفظ له لحد ما يحجز أو يلغي انتظاره */
type WaitlistEntry = {
  id: string; doctorId: string; date: string; time: string | null; // null = أي موعد في اليوم
  patient: string; phone: string; age: string; reason: string;
  status: "waiting" | "notified" | "booked" | "cancelled";
  createdAt: number; notifiedAt?: number; offeredTime?: string; bookingId?: string;
};
/* تقييم مريض بعد إتمام الكشف — مرة واحدة لكل حجز مكتمل */
type Review = {
  id: string; bookingId: string; doctorId: string;
  patient: string; phone: string; stars: number; comment: string; createdAt: number;
};

const SPECS = [
  { name: "باطنة", icon: "🩺" }, { name: "أسنان", icon: "🦷" }, { name: "جلدية", icon: "✨" },
  { name: "أطفال", icon: "🧸" }, { name: "عظام", icon: "🦴" }, { name: "قلب", icon: "❤️" },
  { name: "نسا وتوليد", icon: "🤱" }, { name: "عيون", icon: "👁️" }, { name: "أنف وأذن", icon: "👂" },
  { name: "مخ وأعصاب", icon: "🧠" }, { name: "تغذية", icon: "🥗" }, { name: "نفسية", icon: "💬" },
];
const CITIES = ["شبين الكوم", "القاهرة", "الجيزة", "الإسكندرية", "المنصورة", "طنطا"];
const DAY_NAMES = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

const SEED_DOCTORS: Doctor[] = [
  { id: "d1", name: "د. أحمد الشريف", spec: "باطنة", city: "شبين الكوم", clinic: "عيادات الشفاء التخصصية — شارع الجلاء", price: 300, rating: 4.9, reviews: 412, exp: 14, img: "/doctors/d1.jpg", about: "استشاري الباطنة العامة والسكر والضغط. متابعة دورية للأمراض المزمنة وخطط علاج واضحة من أول زيارة.", days: [0, 1, 2, 3, 4, 6], times: ["10:00 ص", "11:00 ص", "12:00 م", "6:00 م", "7:00 م", "8:00 م", "9:00 م"], code: "doc-d1" },
  { id: "d2", name: "د. كريم عادل", spec: "أسنان", city: "شبين الكوم", clinic: "مركز سمايل لطب الأسنان — حي الجامعة", price: 250, rating: 4.8, reviews: 356, exp: 10, img: "/doctors/d2.jpg", about: "أخصائي علاج الجذور والتركيبات الثابتة. حشو عصب في جلسة واحدة بأحدث الأجهزة.", days: [0, 1, 2, 3, 4, 6], times: ["12:00 م", "1:00 م", "2:00 م", "5:00 م", "6:00 م", "7:00 م", "8:00 م"], code: "doc-d2" },
  { id: "d3", name: "د. سامح نبيل", spec: "قلب", city: "القاهرة", clinic: "مركز القلب — مدينة نصر", price: 500, rating: 4.9, reviews: 628, exp: 18, img: "/doctors/d3.jpg", about: "استشاري أمراض القلب والقسطرة. رسم قلب وإيكو داخل العيادة ومتابعة بعد التركيبات والدعامات.", days: [0, 2, 4, 6], times: ["11:00 ص", "12:00 م", "1:00 م", "7:00 م", "8:00 م", "9:00 م"], code: "doc-d3" },
  { id: "d4", name: "د. مريم حسان", spec: "جلدية", city: "الجيزة", clinic: "عيادة ديرما كلينك — المهندسين", price: 400, rating: 4.7, reviews: 289, exp: 8, img: "/doctors/d4.jpg", about: "أخصائية الجلدية والتجميل والليزر. علاج حب الشباب والتصبغات وجلسات نضارة طبية.", days: [1, 2, 3, 4, 6], times: ["12:00 م", "1:00 م", "2:00 م", "3:00 م", "6:00 م", "7:00 م"], code: "doc-d4" },
  { id: "d5", name: "د. نورهان سامي", spec: "أطفال", city: "شبين الكوم", clinic: "عيادة الأطفال — برج الأطباء، شارع الاستاد", price: 200, rating: 5.0, reviews: 503, exp: 9, img: "/doctors/d5.jpg", about: "أخصائية طب الأطفال وحديثي الولادة. متابعة نمو وتطعيمات وعلاج حساسية الصدر عند الأطفال.", days: [0, 1, 2, 3, 4, 5, 6], times: ["10:00 ص", "11:00 ص", "12:00 م", "5:00 م", "6:00 م", "7:00 م", "8:00 م", "9:00 م"], code: "doc-d5" },
  { id: "d6", name: "د. هبة مصطفى", spec: "نسا وتوليد", city: "المنصورة", clinic: "مركز الأمومة — شارع الجمهورية", price: 350, rating: 4.8, reviews: 341, exp: 12, img: "/doctors/d6.jpg", about: "استشارية النسا والتوليد ومتابعة الحمل بالسونار رباعي الأبعاد. ولادة طبيعية وقيصرية.", days: [0, 1, 3, 4, 6], times: ["11:00 ص", "12:00 م", "1:00 م", "6:00 م", "7:00 م", "8:00 م"], code: "doc-d6" },
  { id: "d7", name: "د. سارة وليد", spec: "عيون", city: "الإسكندرية", clinic: "مركز النور للعيون — سموحة", price: 300, rating: 4.6, reviews: 198, exp: 7, img: "/doctors/d7.jpg", about: "أخصائية طب وجراحة العيون. كشف نظر وفحص قاع عين وعمليات ليزك ومياه بيضاء.", days: [0, 2, 3, 5], times: ["10:00 ص", "11:00 ص", "12:00 م", "4:00 م", "5:00 م", "6:00 م"], code: "doc-d7" },
  { id: "d8", name: "د. محمود رضا", spec: "عظام", city: "طنطا", clinic: "عيادة العظام والمفاصل — شارع البحر", price: 350, rating: 4.7, reviews: 264, exp: 15, img: "/doctors/d8.jpg", about: "استشاري جراحة العظام والمفاصل وإصابات الملاعب. علاج آلام الظهر والركبة بدون جراحة أولًا.", days: [1, 2, 4, 6], times: ["12:00 م", "1:00 م", "2:00 م", "7:00 م", "8:00 م", "9:00 م"], code: "doc-d8" },
  { id: "d9", name: "د. رنا خالد", spec: "تغذية", city: "القاهرة", clinic: "عيادة التغذية العلاجية — التجمع الخامس", price: 450, rating: 4.9, reviews: 431, exp: 6, img: "/doctors/d9.jpg", about: "أخصائية التغذية العلاجية والسمنة. أنظمة غذائية على حسب التحاليل ونمط حياتك، ومتابعة أسبوعية.", days: [0, 1, 2, 3, 4], times: ["11:00 ص", "12:00 م", "1:00 م", "2:00 م", "5:00 م", "6:00 م"], code: "doc-d9" },
  { id: "d10", name: "د. يوسف حاتم", spec: "أنف وأذن", city: "شبين الكوم", clinic: "عيادات الشفاء التخصصية — شارع الجلاء", price: 250, rating: 4.8, reviews: 176, exp: 11, img: "/doctors/d10.jpg", about: "أخصائي الأنف والأذن والحنجرة. علاج الجيوب الأنفية والحساسية وعمليات اللوز واللحمية.", days: [0, 1, 3, 4, 6], times: ["12:00 م", "1:00 م", "2:00 م", "6:00 م", "7:00 م", "8:00 م", "9:00 م"], code: "doc-d10" },
];

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function nextDays(n: number) {
  const out: Date[] = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 0; i < n; i++) { const d = new Date(today); d.setDate(today.getDate() + i); out.push(d); }
  return out;
}
function fmtDate(key: string) {
  const d = new Date(key + "T00:00:00");
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
function offsetKey(dayOff: number) {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + dayOff);
  return dateKey(d);
}
function seedBookings(): Booking[] {
  const mk = (i: number, doctorId: string, dayOff: number, time: string, patient: string, phone: string, age: string, reason: string, status: BookingStatus): Booking => ({
    id: `SH-${1000 + i}`, doctorId, date: offsetKey(dayOff), time, patient, phone, age, reason, status, createdAt: Date.now() - i * 3600_000,
  });
  return [
    mk(1, "d1", 0, "6:00 م", "محمد عبدالله حسن", "01012345678", "45", "متابعة ضغط وسكر", "confirmed"),
    mk(2, "d1", 0, "7:00 م", "فاطمة الزهراء علي", "01123456789", "32", "كشف أول مرة — إرهاق عام", "new"),
    mk(3, "d5", 1, "5:00 م", "يوسف أحمد (ابن أحمد سامي)", "01234567890", "6", "كحة وحساسية صدر", "confirmed"),
    mk(4, "d2", 1, "6:00 م", "خالد محمود إبراهيم", "01098765432", "29", "ألم في ضرس العقل", "new"),
    mk(5, "d3", 2, "7:00 م", "الحاج سعيد منصور", "01555512345", "61", "متابعة بعد دعامة", "confirmed"),
    /* تاريخ سابق عشان ملف المريض والتقارير والتقييمات تبقى حقيقية من أول فتح */
    mk(6, "d1", -2, "6:00 م", "محمد عبدالله حسن", "01012345678", "45", "متابعة ضغط — تعديل جرعة", "done"),
    mk(7, "d1", -5, "7:00 م", "محمد عبدالله حسن", "01012345678", "45", "تحاليل سكر تراكمي", "done"),
    mk(8, "d1", -3, "8:00 م", "منى السيد رجب", "01022223333", "38", "أنيميا وإرهاق", "done"),
    mk(9, "d1", -4, "6:00 م", "حسن علي الشاذلي", "01144445555", "52", "متابعة كوليسترول", "noshow"),
    mk(10, "d1", -6, "9:00 م", "رشا محمود حسن", "01266667777", "27", "كشف أول مرة", "cancelled"),
    mk(11, "d1", -1, "10:00 ص", "عمر فاروق سليم", "01088889999", "41", "آلام معدة", "done"),
    mk(12, "d2", -2, "6:00 م", "خالد محمود إبراهيم", "01098765432", "29", "تنظيف وتلميع", "done"),
    mk(13, "d5", -3, "5:00 م", "يوسف أحمد (ابن أحمد سامي)", "01234567890", "6", "متابعة حساسية", "done"),
  ];
}
function seedReviews(): Review[] {
  return [
    { id: "RV-1", bookingId: "SH-1006", doctorId: "d1", patient: "محمد عبدالله حسن", phone: "01012345678", stars: 5, comment: "دكتور محترم وبيسمع كويس، والموعد كان في معاده بالظبط.", createdAt: Date.now() - 2 * 86400_000 },
    { id: "RV-2", bookingId: "SH-1008", doctorId: "d1", patient: "منى السيد رجب", phone: "01022223333", stars: 5, comment: "شرحلي التحاليل بهدوء وكتب خطة واضحة. شكرًا يا دكتور.", createdAt: Date.now() - 3 * 86400_000 },
    { id: "RV-3", bookingId: "SH-1012", doctorId: "d2", patient: "خالد محمود إبراهيم", phone: "01098765432", stars: 4, comment: "شغل نضيف والعيادة منظمة، الانتظار كان بسيط.", createdAt: Date.now() - 2 * 86400_000 },
  ];
}
function seedNotifications(): AppNotification[] {
  return [
    { id: "NT-1", audience: "doctor", targetId: "d1", title: "حجز جديد بانتظار تأكيدك", body: "فاطمة الزهراء علي حجزت النهارده 7:00 م — كشف أول مرة — إرهاق عام", createdAt: Date.now() - 3600_000, read: false },
  ];
}
function seedWaitlist(): WaitlistEntry[] {
  return [
    { id: "WL-1", doctorId: "d1", date: offsetKey(0), time: "6:00 م", patient: "أسماء وليد حسن", phone: "01033334444", age: "30", reason: "متابعة سكر", status: "waiting", createdAt: Date.now() - 7200_000 },
  ];
}

const LS_KEY = "shifa-clinic-v2";
type Store = {
  doctors: Doctor[]; bookings: Booking[]; patient: Patient | null;
  assistants: Assistant[]; cancelRequests: CancelRequest[];
  notifications: AppNotification[]; waitlist: WaitlistEntry[]; reviews: Review[];
};
const emptyStore = (): Store => ({
  doctors: SEED_DOCTORS, bookings: seedBookings(), patient: null,
  assistants: [], cancelRequests: [],
  notifications: seedNotifications(), waitlist: seedWaitlist(), reviews: seedReviews(),
});

export default function Home() {
  const [store, setStore] = useState<Store>({ doctors: SEED_DOCTORS, bookings: [], patient: null, assistants: [], cancelRequests: [], notifications: [], waitlist: [], reviews: [] });
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState<"home" | "doctors" | "doctor" | "my" | "gate" | "inbox" | "assistant" | "admin">("home");
  // جلسات البوابة المخفية — لا تُحفظ، وكل دخول بكود صاحبه
  const [doctorAuth, setDoctorAuth] = useState("");
  const [assistantAuth, setAssistantAuth] = useState("");
  const [adminAuth, setAdminAuth] = useState(false);
  const [selDoctor, setSelDoctor] = useState<string>("");
  const [toast, setToast] = useState("");
  // filters
  const [q, setQ] = useState(""); const [fSpec, setFSpec] = useState(""); const [fCity, setFCity] = useState("");
  const [fPrice, setFPrice] = useState(""); const [fRate, setFRate] = useState("");
  // booking modal
  const [bookSlot, setBookSlot] = useState<{ doctorId: string; date: string; time: string } | null>(null);
  const [waitSlot, setWaitSlot] = useState<{ doctorId: string; date: string; time: string | null } | null>(null);
  const [doneBooking, setDoneBooking] = useState<Booking | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [gateDoctor, setGateDoctor] = useState<string>("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setStore({ ...emptyStore(), ...parsed, assistants: parsed.assistants || [], cancelRequests: parsed.cancelRequests || [],
          notifications: parsed.notifications || [], waitlist: parsed.waitlist || [], reviews: parsed.reviews || [] });
      } else setStore(emptyStore());
    } catch { setStore(emptyStore()); }
    setLoaded(true);
    if (new URLSearchParams(location.search).get("admin") === "1" || location.hash === "#admin") setView("gate");
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(LS_KEY, JSON.stringify(store)); }, [store, loaded]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3400); return () => clearTimeout(t); }, [toast]);

  const { doctors, bookings, patient } = store;
  const active = bookings.filter((b) => b.status === "new" || b.status === "confirmed");
  /* موعد محفوظ لأول منتظر بعد إشعاره — ما يظهرش متاح لغيره لحد ما يحجز أو يلغي انتظاره */
  const heldSlots = store.waitlist.filter((w) => w.status === "notified");
  const isHeld = (doctorId: string, date: string, time: string) =>
    heldSlots.some((w) => w.doctorId === doctorId && w.date === date && w.offeredTime === time);
  const isBooked = (doctorId: string, date: string, time: string) =>
    active.some((b) => b.doctorId === doctorId && b.date === date && b.time === time) || isHeld(doctorId, date, time);
  /* متوسط التقييم = التقييم الأساسي + تقييمات المرضى بعد الكشف */
  const doctorRating = (d: Doctor) => {
    const rs = store.reviews.filter((r) => r.doctorId === d.id);
    const total = d.reviews + rs.length;
    const avg = total ? (d.rating * d.reviews + rs.reduce((a, r) => a + r.stars, 0)) / total : d.rating;
    return { avg, count: total };
  };
  const slotsFor = (doc: Doctor, date: Date) =>
    doc.days.includes(date.getDay()) ? doc.times.filter((t) => !isBooked(doc.id, dateKey(date), t)) : [];
  const nextSlot = (doc: Doctor) => {
    for (const d of nextDays(7)) { const s = slotsFor(doc, d); if (s.length) return { date: d, time: s[0] }; }
    return null;
  };
  const doctorById = (id: string) => doctors.find((d) => d.id === id);

  const filtered = useMemo(() => doctors.filter((d) =>
    (!q || d.name.includes(q) || d.spec.includes(q) || d.clinic.includes(q)) &&
    (!fSpec || d.spec === fSpec) && (!fCity || d.city === fCity) &&
    (!fPrice || d.price <= Number(fPrice)) && (!fRate || doctorRating(d).avg >= Number(fRate))
  ), [doctors, q, fSpec, fCity, fPrice, fRate, store.reviews]);

  /* ---------- الإشعارات وقائمة الانتظار ---------- */
  const mkNotif = (audience: AppNotification["audience"], targetId: string, title: string, body: string): AppNotification => ({
    id: `NT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, audience, targetId, title, body, createdAt: Date.now(), read: false,
  });
  /* إشعار للدكتور وكل أسيستنتاته المفعّلات */
  const staffNotifs = (s: Store, doctorId: string, title: string, body: string, exceptAssistantId?: string): AppNotification[] => [
    mkNotif("doctor", doctorId, title, body),
    ...s.assistants.filter((a) => a.doctorId === doctorId && a.active && a.id !== exceptAssistantId)
      .map((a) => mkNotif("assistant", a.id, title, body)),
  ];
  /* بعد إلغاء حجز: أول منتظر على نفس الموعد/اليوم يوصله إشعار والموعد يتحفظ له */
  function promoteWaitlist(s: Store, freed: Booking): Store {
    const idx = s.waitlist.findIndex((w) =>
      w.status === "waiting" && w.doctorId === freed.doctorId && w.date === freed.date &&
      (w.time === null || w.time === freed.time) && w.phone !== freed.phone);
    if (idx < 0) return s;
    const w = s.waitlist[idx];
    const doc = s.doctors.find((d) => d.id === freed.doctorId);
    const waitlist = s.waitlist.map((x, i) =>
      i === idx ? { ...x, status: "notified" as const, notifiedAt: Date.now(), offeredTime: freed.time } : x);
    const notif = mkNotif("patient", w.phone, "موعد فضي من قائمة الانتظار 🎉",
      `${doc?.name || "الدكتور"} — ${fmtDate(freed.date)} · ${freed.time}. الموعد محفوظ لك، احجزه من «حجوزاتي» قبل ما يروح لغيرك.`);
    return { ...s, waitlist, notifications: [notif, ...s.notifications] };
  }
  function markRead(ids: string[]) {
    setStore((s) => ({ ...s, notifications: s.notifications.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)) }));
  }
  function joinWaitlist(form: { patient: string; phone: string; age: string; reason: string }) {
    if (!waitSlot) return;
    if (store.waitlist.some((w) => w.doctorId === waitSlot.doctorId && w.date === waitSlot.date &&
      w.time === waitSlot.time && w.phone === form.phone && (w.status === "waiting" || w.status === "notified"))) {
      setToast("انت في قائمة الانتظار للموعد ده أصلًا"); setWaitSlot(null); return;
    }
    const w: WaitlistEntry = {
      id: `WL-${Date.now().toString().slice(-6)}`, doctorId: waitSlot.doctorId,
      date: waitSlot.date, time: waitSlot.time, ...form, status: "waiting", createdAt: Date.now(),
    };
    const doc = doctorById(waitSlot.doctorId);
    setStore((s) => ({
      ...s, waitlist: [...s.waitlist, w],
      patient: s.patient || { name: form.patient, phone: form.phone },
      notifications: [mkNotif("patient", form.phone, "دخلت قائمة الانتظار",
        `${doc?.name || ""} — ${fmtDate(waitSlot.date)}${waitSlot.time ? ` · ${waitSlot.time}` : " (أي موعد في اليوم)"}. لو موعد فضي هنبعتلك إشعار هنا على طول.`),
        ...s.notifications],
    }));
    setWaitSlot(null);
    setToast("دخلت قائمة الانتظار — لو موعد فضي هيوصلك إشعار فورًا");
  }
  /* المنتظر اللي وصله الإشعار يحجز الموعد المحفوظ له */
  function bookFromWaitlist(w: WaitlistEntry) {
    const time = w.offeredTime || w.time;
    if (!time) return;
    const taken = active.some((b) => b.doctorId === w.doctorId && b.date === w.date && b.time === time);
    if (taken) { setToast("الموعد اتاخد خلاص، هتفضل في قائمة الانتظار لموعد تاني"); return; }
    const b: Booking = {
      id: `SH-${1000 + bookings.length + Math.floor(Math.random() * 90)}`,
      doctorId: w.doctorId, date: w.date, time,
      patient: w.patient, phone: w.phone, age: w.age, reason: w.reason,
      status: "new", createdAt: Date.now(), bookedBy: "المريض (قائمة انتظار)",
    };
    const doc = doctorById(w.doctorId);
    setStore((s) => ({
      ...s, bookings: [b, ...s.bookings],
      waitlist: s.waitlist.map((x) => (x.id === w.id ? { ...x, status: "booked" as const, bookingId: b.id } : x)),
      notifications: [
        ...staffNotifs(s, w.doctorId, "حجز جديد من قائمة الانتظار",
          `${w.patient} حجز الموعد اللي فضي — ${fmtDate(w.date)} · ${time} · ${w.reason}`),
        mkNotif("patient", w.phone, "تم حجز موعدك من قائمة الانتظار ✓",
          `${doc?.name || ""} — ${fmtDate(w.date)} · ${time}. رقم الحجز ${b.id}`),
        ...s.notifications,
      ],
    }));
    setToast(`تم حجز موعدك ${fmtDate(w.date)} · ${time}`);
  }
  function cancelWaitlist(w: WaitlistEntry) {
    setStore((s) => {
      const next: Store = { ...s, waitlist: s.waitlist.map((x) => (x.id === w.id ? { ...x, status: "cancelled" as const } : x)) };
      /* لو كان الموعد محفوظًا له، يروح لأول منتظر بعده */
      if (w.status === "notified" && w.offeredTime) {
        return promoteWaitlist(next, { doctorId: w.doctorId, date: w.date, time: w.offeredTime, phone: w.phone } as Booking);
      }
      return next;
    });
    setToast("طلعت من قائمة الانتظار");
  }
  function submitReview(booking: Booking, stars: number, comment: string) {
    if (store.reviews.some((r) => r.bookingId === booking.id)) { setToast("قيّمت الحجز ده قبل كده"); return; }
    const r: Review = {
      id: `RV-${Date.now().toString().slice(-6)}`, bookingId: booking.id, doctorId: booking.doctorId,
      patient: booking.patient, phone: booking.phone, stars, comment: comment.trim(), createdAt: Date.now(),
    };
    setStore((s) => ({
      ...s, reviews: [r, ...s.reviews],
      notifications: [...staffNotifs(s, booking.doctorId, "تقييم جديد من مريض ⭐",
        `${booking.patient} قيّم الكشف ${stars} من 5${comment.trim() ? ` — «${comment.trim()}»` : ""}`), ...s.notifications],
    }));
    setToast("شكرًا! تقييمك ظهر في صفحة الدكتور");
  }

  function confirmBooking(form: { patient: string; phone: string; age: string; reason: string }) {
    if (!bookSlot) return;
    if (isBooked(bookSlot.doctorId, bookSlot.date, bookSlot.time)) {
      setToast("الموعد ده اتحجز من حد تاني، اختار موعد غيره"); setBookSlot(null); return;
    }
    const b: Booking = {
      id: `SH-${1000 + bookings.length + Math.floor(Math.random() * 90)}`,
      doctorId: bookSlot.doctorId, date: bookSlot.date, time: bookSlot.time,
      ...form, status: "new", createdAt: Date.now(), bookedBy: "المريض",
    };
    const doc = doctorById(bookSlot.doctorId);
    setStore((s) => ({
      ...s, bookings: [b, ...s.bookings], patient: { name: form.patient, phone: form.phone },
      notifications: [
        ...staffNotifs(s, bookSlot.doctorId, "حجز جديد بانتظار التأكيد",
          `${form.patient} (${form.age} سنة) حجز ${fmtDate(bookSlot.date)} · ${bookSlot.time} — ${b.reason} · 📞 ${form.phone}`),
        mkNotif("patient", form.phone, "استلمنا حجزك ✓",
          `${doc?.name || ""} — ${fmtDate(bookSlot.date)} · ${bookSlot.time}. رقم الحجز ${b.id}، وهنبعتلك إشعار أول ما الدكتور يأكد.`),
        ...s.notifications,
      ],
    }));
    setBookSlot(null); setDoneBooking(b);
  }
  function setStatus(id: string, status: BookingStatus, actor: "patient" | "doctor" | "assistant" | "admin" = "doctor") {
    const booking = bookings.find((b) => b.id === id);
    setStore((s) => {
      let next: Store = { ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)) };
      if (!booking) return next;
      const doc = s.doctors.find((d) => d.id === booking.doctorId);
      const when = `${fmtDate(booking.date)} · ${booking.time}`;
      const notifs: AppNotification[] = [];
      if (status === "confirmed")
        notifs.push(mkNotif("patient", booking.phone, "الدكتور أكد موعدك ✓", `${doc?.name || ""} — ${when}. نشوفك على خير.`));
      if (status === "done")
        notifs.push(mkNotif("patient", booking.phone, "خلص كشفك — قيّم تجربتك ⭐", `${doc?.name || ""} — ${when}. تقييمك من «حجوزاتي» بيساعد مرضى تانيين.`));
      if (status === "cancelled") {
        if (actor !== "patient")
          notifs.push(mkNotif("patient", booking.phone, "اتلغى موعدك", `${doc?.name || ""} — ${when}. تقدر تحجز موعد تاني من المنصة.`));
        if (actor === "patient" || actor === "admin")
          notifs.push(...staffNotifs(s, booking.doctorId, actor === "patient" ? "المريض لغى حجزه" : "الإدارة لغت حجزًا",
            `${booking.patient} — ${when} · ${booking.reason}`));
      }
      if (status === "noshow")
        notifs.push(...s.assistants.filter((a) => a.doctorId === booking.doctorId && a.active)
          .map((a) => mkNotif("assistant", a.id, "مريض ما حضرش", `${booking.patient} — ${when}`)));
      next = { ...next, notifications: [...notifs, ...next.notifications] };
      /* الموعد اللي فضي يروح لأول منتظر */
      if (status === "cancelled") next = promoteWaitlist(next, booking);
      return next;
    });
    setToast(status === "cancelled" ? "اتلغى الحجز والموعد رجع متاح" : status === "confirmed" ? "تم تأكيد الموعد" :
      status === "noshow" ? "اتسجل عدم حضور" : "تم تسجيل إتمام الكشف");
  }
  /* حجز من الأسيستنت لمريض — الموعد يتشال من المتاح ويظهر عند الدكتور */
  function assistantBooking(assistant: Assistant, slot: { date: string; time: string },
    form: { patient: string; phone: string; age: string; reason: string }) {
    if (isBooked(assistant.doctorId, slot.date, slot.time)) {
      setToast("الموعد ده اتحجز خلاص، اختاري موعد غيره"); return false;
    }
    const b: Booking = {
      id: `SH-${1000 + bookings.length + Math.floor(Math.random() * 90)}`,
      doctorId: assistant.doctorId, date: slot.date, time: slot.time,
      ...form, status: "confirmed", createdAt: Date.now(),
      bookedBy: `الأسيستنت ${assistant.name}`,
    };
    const doc = doctorById(assistant.doctorId);
    setStore((s) => ({
      ...s, bookings: [b, ...s.bookings],
      notifications: [
        mkNotif("doctor", assistant.doctorId, "الأسيستنت حجزت موعدًا جديدًا",
          `${assistant.name} حجزت لـ ${form.patient} — ${fmtDate(slot.date)} · ${slot.time} · ${b.reason}`),
        mkNotif("patient", form.phone, "اتحجز موعدك ✓",
          `${doc?.name || ""} — ${fmtDate(slot.date)} · ${slot.time}. رقم الحجز ${b.id}`),
        ...s.notifications,
      ],
    }));
    setToast(`اتحجز موعد ${form.patient} — ${fmtDate(slot.date)} · ${slot.time}`);
    return true;
  }
  /* الأسيستنت تطلب الإلغاء فقط — التنفيذ بموافقة الدكتور */
  function requestCancel(assistant: Assistant, booking: Booking, reason: string) {
    if (store.cancelRequests.some((r) => r.bookingId === booking.id && r.status === "pending")) {
      setToast("فيه طلب إلغاء معلق للموعد ده أصلًا"); return;
    }
    const r: CancelRequest = {
      id: `CR-${Date.now().toString().slice(-6)}`, bookingId: booking.id,
      doctorId: assistant.doctorId, assistantId: assistant.id,
      assistantName: assistant.name, reason: reason.trim() || "بدون سبب مذكور",
      status: "pending", createdAt: Date.now(),
    };
    setStore((s) => ({
      ...s, cancelRequests: [r, ...s.cancelRequests],
      notifications: [mkNotif("doctor", assistant.doctorId, "طلب إلغاء من الأسيستنت — قرارك أنت",
        `${assistant.name} طلبت إلغاء موعد ${booking.patient} — ${fmtDate(booking.date)} · ${booking.time}. السبب: ${r.reason}`),
        ...s.notifications],
    }));
    setToast("اتبعت طلب الإلغاء للدكتور، والحجز لسه قائم لحد ما يوافق");
  }
  function decideCancel(req: CancelRequest, approve: boolean) {
    const booking = bookings.find((b) => b.id === req.bookingId);
    setStore((s) => {
      const doc = s.doctors.find((d) => d.id === req.doctorId);
      const when = booking ? `${fmtDate(booking.date)} · ${booking.time}` : "";
      const notifs: AppNotification[] = [
        mkNotif("assistant", req.assistantId,
          approve ? "الدكتور وافق على طلب الإلغاء" : "الدكتور رفض طلب الإلغاء",
          booking ? `موعد ${booking.patient} — ${when}${approve ? " اتلغى والموعد رجع متاح" : " والحجز لسه قائم"}` : ""),
      ];
      /* المريض يعرف بس إن موعده اتلغى — من غير أي تفاصيل عن الأسيستنت أو الطلب */
      if (approve && booking)
        notifs.push(mkNotif("patient", booking.phone, "اتلغى موعدك",
          `${doc?.name || ""} — ${when}. تقدر تحجز موعد تاني من المنصة.`));
      let next: Store = {
        ...s,
        cancelRequests: s.cancelRequests.map((r) =>
          r.id === req.id ? { ...r, status: approve ? "approved" as const : "rejected" as const, decidedAt: Date.now() } : r),
        bookings: approve
          ? s.bookings.map((b) => (b.id === req.bookingId ? { ...b, status: "cancelled" as const } : b))
          : s.bookings,
        notifications: [...notifs, ...s.notifications],
      };
      if (approve && booking) next = promoteWaitlist(next, booking);
      return next;
    });
    setToast(approve ? "وافقت على الإلغاء — الموعد رجع متاح للحجز" : "رفضت طلب الإلغاء — الحجز زي ما هو");
  }
  function logoutStaff() {
    setDoctorAuth(""); setAssistantAuth(""); setAdminAuth(false); setGateDoctor("");
    history.replaceState(null, "", location.pathname);
    go("home");
  }
  function openDoctor(id: string) { setSelDoctor(id); setView("doctor"); window.scrollTo(0, 0); }
  function go(v: typeof view) { setView(v); window.scrollTo(0, 0); }

  const statusBadge = (s: BookingStatus) => (
    <span className={`badge ${s}`}>{s === "new" ? "جديد — بانتظار تأكيد الدكتور" : s === "confirmed" ? "مؤكد" : s === "cancelled" ? "ملغي" : s === "noshow" ? "لم يحضر" : "تم الكشف"}</span>
  );

  const docCard = (d: Doctor) => {
    const ns = nextSlot(d);
    const rt = doctorRating(d);
    return (
      <div className="doc-card" key={d.id}>
        <img src={d.img} alt={d.name} />
        <h3>{d.name}</h3>
        <div className="spec">{d.spec} · خبرة {d.exp} سنة</div>
        <div className="stars">★★★★★ <b>{rt.avg.toFixed(1)}</b> <span style={{ color: "var(--muted)" }}>({rt.count} تقييم)</span></div>
        <div className="meta">📍 {d.city} — {d.clinic.split("—")[0]}</div>
        <div className="price">الكشف {d.price} ج.م</div>
        <div className="next">{ns ? `أقرب موعد: ${fmtDate(dateKey(ns.date))} · ${ns.time}` : "لا مواعيد متاحة هذا الأسبوع"}</div>
        <button className="btn" onClick={() => openDoctor(d.id)}>احجز موعد</button>
      </div>
    );
  };

  const staffView = view === "gate" || view === "inbox" || view === "assistant" || view === "admin";
  return (
    <div>
      {/* واجهة المريض فقط — شاشات الدكتور والأسيستنت والإدارة منفصلة تمامًا ولا تظهر هنا */}
      {!staffView && <>
      <div className="topbar"><div className="wrap">
        <span>📞 الخط الساخن: 19999 · خدمة العملاء من 9 صباحًا لـ 11 مساءً</span>
        <span>الدفع عند العيادة · إلغاء مجاني قبل الموعد بـ 3 ساعات</span>
      </div></div>
      <header className="site"><div className="wrap">
        <a className="logo" href="#" onClick={(e) => { e.preventDefault(); go("home"); }}>
          <span className="mark">✚</span> شفاء <small>SHIFA</small>
        </a>
        <nav className="main">
          <button className={view === "home" ? "on" : ""} onClick={() => go("home")}>الرئيسية</button>
          <button className={view === "doctors" ? "on" : ""} onClick={() => go("doctors")}>الدكاترة</button>
          <button onClick={() => { go("home"); setTimeout(() => document.getElementById("specs")?.scrollIntoView({ behavior: "smooth" }), 60); }}>التخصصات</button>
          <button className={view === "my" ? "on" : ""} onClick={() => go("my")}>حجوزاتي</button>
        </nav>
        <div className="head-actions">
          {patient && <Bell notifications={store.notifications.filter((n) => n.audience === "patient" && n.targetId === patient.phone)} onRead={markRead} />}
          {patient
            ? <><span style={{ fontWeight: 700 }}>أهلًا، {patient.name.split(" ")[0]}</span>
              <button className="btn ghost small" onClick={() => go("my")}>حجوزاتي</button></>
            : <button className="btn ghost small" onClick={() => setAuthOpen(true)}>تسجيل الدخول</button>}
          <button className="btn small" onClick={() => go("doctors")}>احجز دلوقتي</button>
        </div>
      </div></header>
      </>}

      {view === "home" && (<>
        <div className="hero"><div className="wrap hero-grid">
          <div>
            <h1>احجز موعدك مع الدكتور <span>في دقيقة</span>، من غير ما تستنى في العيادة</h1>
            <p className="sub">دور بالتخصص أو المدينة، شوف المواعيد المتاحة فعلًا، واختار اليوم والساعة اللي يناسبوك. الموعد بيتحجز باسمك وبيوصل للدكتور على طول.</p>
            <form className="searchbox" onSubmit={(e) => { e.preventDefault(); go("doctors"); }}>
              <input placeholder="اسم الدكتور أو التخصص…" value={q} onChange={(e) => setQ(e.target.value)} />
              <select value={fSpec} onChange={(e) => setFSpec(e.target.value)}>
                <option value="">كل التخصصات</option>{SPECS.map((s) => <option key={s.name}>{s.name}</option>)}
              </select>
              <select value={fCity} onChange={(e) => setFCity(e.target.value)}>
                <option value="">كل المدن</option>{CITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <button className="btn" type="submit">ابحث 🔍</button>
            </form>
            <div className="hero-stats">
              <div><b>{doctors.length}+</b><span>دكتور في المنصة</span></div>
              <div><b>{SPECS.length}</b><span>تخصص طبي</span></div>
              <div><b>{bookings.filter((b) => b.status !== "cancelled").length + 1240}</b><span>حجز تم بنجاح</span></div>
              <div><b>4.8 ★</b><span>متوسط تقييم المرضى</span></div>
            </div>
          </div>
          <div className="hero-img"><img src="/hero.webp" alt="استقبال عيادات شفاء" /></div>
        </div></div>

        <section className="block" id="specs"><div className="wrap">
          <div className="sec-head"><div><h2>التخصصات</h2><p>اختار التخصص وشوف الدكاترة المتاحين ومواعيدهم</p></div></div>
          <div className="spec-grid">
            {SPECS.map((s) => (
              <button className="spec-card" key={s.name} onClick={() => { setFSpec(s.name); go("doctors"); }}>
                <span className="ic">{s.icon}</span>{s.name}
                <small>{doctors.filter((d) => d.spec === s.name).length} دكتور</small>
              </button>
            ))}
          </div>
        </div></section>

        <section className="block"><div className="wrap">
          <div className="sec-head">
            <div><h2>دكاترة متاحين للحجز</h2><p>المواعيد اللي شايفها هي المتاحة فعلًا — اللي بيتحجز بيختفي</p></div>
            <button className="btn ghost small" onClick={() => go("doctors")}>كل الدكاترة ←</button>
          </div>
          <div className="doc-grid">{doctors.slice(0, 8).map(docCard)}</div>
        </div></section>

        <section className="block"><div className="wrap">
          <div className="sec-head"><div><h2>الحجز بيتم إزاي؟</h2></div></div>
          <div className="steps">
            <div className="step"><div className="n">1</div><h3>اختار الدكتور</h3><p>دور بالتخصص والمدينة والسعر والتقييم، وشوف أقرب موعد متاح عند كل دكتور.</p></div>
            <div className="step"><div className="n">2</div><h3>اختار اليوم والساعة</h3><p>المواعيد المعروضة متاحة فعلًا. أول ما تحجز، الموعد بيتشال من المنصة ومحدش تاني يقدر ياخده.</p></div>
            <div className="step"><div className="n">3</div><h3>الموعد يوصل للدكتور</h3><p>بياناتك وسبب الزيارة بيوصلوا للدكتور فورًا، وبيأكد الموعد، وانت بتتابع من «حجوزاتي».</p></div>
          </div>
        </div></section>
      </>)}

      {view === "doctors" && (
        <section className="block"><div className="wrap">
          <div className="sec-head"><div><h2>كل الدكاترة</h2><p>{filtered.length} دكتور مطابق لبحثك</p></div></div>
          <div className="filters">
            <div><label>بحث بالاسم أو العيادة</label><input placeholder="اكتب اسم الدكتور…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div><label>التخصص</label><select value={fSpec} onChange={(e) => setFSpec(e.target.value)}><option value="">الكل</option>{SPECS.map((s) => <option key={s.name}>{s.name}</option>)}</select></div>
            <div><label>المدينة</label><select value={fCity} onChange={(e) => setFCity(e.target.value)}><option value="">الكل</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></div>
            <div><label>أقصى سعر كشف</label><select value={fPrice} onChange={(e) => setFPrice(e.target.value)}><option value="">أي سعر</option><option value="250">حتى 250 ج.م</option><option value="350">حتى 350 ج.م</option><option value="500">حتى 500 ج.م</option></select></div>
            <div><label>التقييم</label><select value={fRate} onChange={(e) => setFRate(e.target.value)}><option value="">أي تقييم</option><option value="4.7">4.7 فأعلى</option><option value="4.9">4.9 فأعلى</option></select></div>
          </div>
          {filtered.length
            ? <div className="doc-grid">{filtered.map(docCard)}</div>
            : <div className="no-slots">مفيش دكاترة مطابقة للفلاتر دي. جرّب توسّع البحث شوية.</div>}
        </div></section>
      )}

      {view === "doctor" && doctorById(selDoctor) && (
        <DoctorPage doc={doctorById(selDoctor)!} slotsFor={slotsFor} rating={doctorRating(doctorById(selDoctor)!)}
          reviews={store.reviews.filter((r) => r.doctorId === selDoctor)}
          bookedTimes={(date: string) => doctorById(selDoctor)!.times.filter((t) => isBooked(selDoctor, date, t))}
          onBook={(date, time) => setBookSlot({ doctorId: selDoctor, date, time })}
          onWait={(date: string, time: string | null) => setWaitSlot({ doctorId: selDoctor, date, time })}
          onBack={() => go("doctors")} />
      )}

      {view === "my" && (
        <section className="block"><div className="wrap">
          <div className="sec-head"><div><h2>حجوزاتي</h2><p>{patient ? `حجوزات ${patient.name} (${patient.phone})` : "سجل دخولك برقم موبايلك عشان تشوف حجوزاتك"}</p></div></div>
          {!patient && <button className="btn" onClick={() => setAuthOpen(true)}>تسجيل الدخول برقم الموبايل</button>}
          {patient && (() => {
            const mine = bookings.filter((b) => b.phone === patient.phone);
            const myWait = store.waitlist.filter((w) => w.phone === patient.phone && (w.status === "waiting" || w.status === "notified"));
            if (!mine.length && !myWait.length) return <div className="no-slots">لسه معندكش حجوزات. <button className="btn small" onClick={() => go("doctors")}>احجز أول موعد</button></div>;
            const today = dateKey(new Date());
            const upcoming = mine.filter((b) => b.date >= today && (b.status === "new" || b.status === "confirmed"));
            const past = mine.filter((b) => !upcoming.includes(b));
            const row = (b: Booking) => {
              const d = doctorById(b.doctorId);
              return (
                <div className="booking-card" key={b.id}>
                  {d && <img src={d.img} alt={d.name} />}
                  <div className="grow">
                    <b>{d?.name}</b> · {d?.spec}
                    <div className="meta">📅 {fmtDate(b.date)} · 🕐 {b.time} · 📍 {d?.clinic}</div>
                    <div className="meta">رقم الحجز {b.id} · الكشف {d?.price} ج.م يُدفع في العيادة</div>
                  </div>
                  {statusBadge(b.status)}
                  {(b.status === "new" || b.status === "confirmed") &&
                    <button className="btn danger small" onClick={() => setStatus(b.id, "cancelled", "patient")}>إلغاء الحجز</button>}
                  {d && b.status !== "new" && b.status !== "confirmed" &&
                    <button className="btn ghost small" onClick={() => openDoctor(d.id)}>احجز تاني</button>}
                  {b.status === "done" && (
                    <ReviewBox booking={b} review={store.reviews.find((r) => r.bookingId === b.id)} onSubmit={submitReview} />
                  )}
                </div>
              );
            };
            return (<>
              {myWait.length > 0 && <><h3 style={{ margin: "10px 0" }}>قائمة الانتظار</h3>
                {myWait.map((w) => {
                  const d = doctorById(w.doctorId);
                  return (
                    <div className="booking-card" key={w.id} style={w.status === "notified" ? { borderColor: "var(--green)", background: "var(--green-soft)" } : undefined}>
                      {d && <img src={d.img} alt={d.name} />}
                      <div className="grow">
                        <b>{d?.name}</b> · {d?.spec}
                        <div className="meta">📅 {fmtDate(w.date)} · 🕐 {w.status === "notified" ? w.offeredTime : (w.time || "أي موعد في اليوم")}</div>
                        <div className="meta">{w.status === "notified"
                          ? "🎉 الموعد فضي ومحفوظ لك — احجزه دلوقتي قبل ما يروح لمنتظر تاني"
                          : "انت في الانتظار، وهنبعتلك إشعار فورًا لو موعد فضي"}</div>
                      </div>
                      <span className={`badge ${w.status === "notified" ? "confirmed" : "new"}`}>
                        {w.status === "notified" ? "موعد متاح لك" : "في الانتظار"}
                      </span>
                      {w.status === "notified" &&
                        <button className="btn small" onClick={() => bookFromWaitlist(w)}>احجز الموعد ده</button>}
                      <button className="btn gray small" onClick={() => cancelWaitlist(w)}>طلعني من الانتظار</button>
                    </div>
                  );
                })}</>}
              {upcoming.length > 0 && <><h3 style={{ margin: "10px 0" }}>حجوزات قادمة</h3>{upcoming.map(row)}</>}
              {past.length > 0 && <><h3 style={{ margin: "18px 0 10px" }}>حجوزات سابقة وملغية</h3>{past.map(row)}</>}
            </>);
          })()}
        </div></section>
      )}

      {staffView && (
        <GateOrPanel view={view} doctors={doctors} bookings={bookings} gateDoctor={gateDoctor}
          setGateDoctor={setGateDoctor} go={go} setStatus={setStatus} statusBadge={statusBadge}
          setStore={setStore} setToast={setToast} doctorById={doctorById}
          assistants={store.assistants} cancelRequests={store.cancelRequests}
          doctorAuth={doctorAuth} setDoctorAuth={setDoctorAuth}
          assistantAuth={assistantAuth} setAssistantAuth={setAssistantAuth}
          adminAuth={adminAuth} setAdminAuth={setAdminAuth}
          slotsFor={slotsFor} assistantBooking={assistantBooking}
          requestCancel={requestCancel} decideCancel={decideCancel} logoutStaff={logoutStaff}
          notifications={store.notifications} markRead={markRead}
          waitlist={store.waitlist} reviews={store.reviews} />
      )}

      {!staffView && <footer className="site"><div className="wrap">
        <div className="cols">
          <div>
            <div className="logo" style={{ color: "#fff" }}><span className="mark">✚</span> شفاء <small>SHIFA</small></div>
            <p style={{ fontSize: 14, marginTop: 10 }}>منصة حجز مواعيد عيادات في مصر. اختار دكتورك وموعدك، والباقي علينا.</p>
          </div>
          <div><h4>المنصة</h4><ul><li>ابحث عن دكتور</li><li>التخصصات</li><li>حجوزاتي</li><li>الأسئلة الشائعة</li></ul></div>
          <div><h4>تخصصات شائعة</h4><ul><li>باطنة</li><li>أسنان</li><li>جلدية</li><li>أطفال</li></ul></div>
          <div><h4>تواصل معانا</h4><ul><li>📞 19999</li><li>✉️ care@shifa.example</li><li>📍 شبين الكوم، المنوفية</li><li>يوميًا 9ص – 11م</li></ul></div>
        </div>
        <div className="copy"><span>© 2026 شفاء | Shifa — كل الحقوق محفوظة</span><span>الخصوصية · الشروط والأحكام</span></div>
      </div></footer>}

      {bookSlot && doctorById(bookSlot.doctorId) && (
        <BookingModal doc={doctorById(bookSlot.doctorId)!} date={bookSlot.date} time={bookSlot.time}
          patient={patient} onClose={() => setBookSlot(null)} onConfirm={confirmBooking} />
      )}
      {waitSlot && doctorById(waitSlot.doctorId) && (
        <WaitlistModal doc={doctorById(waitSlot.doctorId)!} date={waitSlot.date} time={waitSlot.time}
          patient={patient} onClose={() => setWaitSlot(null)} onConfirm={joinWaitlist} />
      )}
      {doneBooking && doctorById(doneBooking.doctorId) && (
        <div className="overlay"><div className="modal" style={{ textAlign: "center" }}>
          <div className="success-ic">✓</div>
          <h2>تم حجز موعدك بنجاح</h2>
          <p className="sub">الموعد اتشال من المواعيد المتاحة، وبياناتك وصلت للدكتور وهيأكد الحجز قريب.</p>
          <div className="summary" style={{ textAlign: "right" }}>
            <div>رقم الحجز: <b>{doneBooking.id}</b></div>
            <div>الدكتور: <b>{doctorById(doneBooking.doctorId)!.name}</b> — {doctorById(doneBooking.doctorId)!.spec}</div>
            <div>الموعد: <b>{fmtDate(doneBooking.date)} · {doneBooking.time}</b></div>
            <div>العيادة: {doctorById(doneBooking.doctorId)!.clinic}</div>
            <div>الكشف: {doctorById(doneBooking.doctorId)!.price} ج.م يُدفع في العيادة</div>
          </div>
          <div className="row">
            <button className="btn" onClick={() => { setDoneBooking(null); go("my"); }}>شوف حجوزاتي</button>
            <button className="btn gray" onClick={() => setDoneBooking(null)}>تمام</button>
          </div>
        </div></div>
      )}
      {authOpen && (
        <AuthModal onClose={() => setAuthOpen(false)} onLogin={(p) => {
          setStore((s) => ({ ...s, patient: p })); setAuthOpen(false); setToast(`أهلًا بيك، ${p.name.split(" ")[0]}`); go("my");
        }} />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

/* ---------- صفحة الدكتور وجدول المواعيد ---------- */
function DoctorPage({ doc, slotsFor, rating, reviews, bookedTimes, onBook, onWait, onBack }: {
  doc: Doctor; slotsFor: (d: Doctor, date: Date) => string[];
  rating: { avg: number; count: number }; reviews: Review[];
  bookedTimes: (date: string) => string[];
  onBook: (date: string, time: string) => void;
  onWait: (date: string, time: string | null) => void; onBack: () => void;
}) {
  const days = nextDays(7);
  const firstWithSlots = days.find((d) => slotsFor(doc, d).length) || days[0];
  const [selDay, setSelDay] = useState(dateKey(firstWithSlots));
  const [selTime, setSelTime] = useState("");
  const selDate = days.find((d) => dateKey(d) === selDay) || days[0];
  const slots = slotsFor(doc, selDate);
  return (
    <div className="wrap">
      <button className="btn gray small" style={{ marginTop: 20 }} onClick={onBack}>→ رجوع للدكاترة</button>
      <div className="doc-hero">
        <img src={doc.img} alt={doc.name} />
        <div>
          <h1>{doc.name}</h1>
          <div style={{ margin: "8px 0" }}>
            <span className="tag">{doc.spec}</span>
            <span className="tag">خبرة {doc.exp} سنة</span>
            <span className="tag">📍 {doc.city}</span>
          </div>
          <div className="stars">★★★★★ <b>{rating.avg.toFixed(1)}</b> <span style={{ color: "var(--muted)" }}>من {rating.count} تقييم مريض</span></div>
          <p style={{ color: "var(--muted)", marginTop: 10 }}>{doc.about}</p>
          <p style={{ marginTop: 8 }}><b>العيادة:</b> {doc.clinic}</p>
          <p style={{ color: "var(--muted)", fontSize: 14 }}>أيام العمل: {doc.days.map((d) => DAY_NAMES[d]).join("، ")}</p>
        </div>
        <div className="book-box">
          <div style={{ color: "var(--muted)", fontSize: 13 }}>سعر الكشف</div>
          <div className="price">{doc.price} ج.م</div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>الدفع في العيادة · إلغاء مجاني قبل الموعد بـ 3 ساعات</div>
          <button className="btn" style={{ width: "100%" }} disabled={!selTime}
            onClick={() => selTime && onBook(selDay, selTime)}>
            {selTime ? `احجز ${fmtDate(selDay)} · ${selTime}` : "اختار موعد من تحت"}
          </button>
        </div>
      </div>

      <div className="panel">
        <h2>المواعيد المتاحة — اختار اليوم</h2>
        <div className="days">
          {days.map((d) => {
            const s = slotsFor(doc, d);
            const works = doc.days.includes(d.getDay());
            return (
              <button key={dateKey(d)} disabled={!works}
                className={`day-btn ${selDay === dateKey(d) ? "on" : ""}`}
                onClick={() => { setSelDay(dateKey(d)); setSelTime(""); }}>
                <b>{dateKey(d) === dateKey(new Date()) ? "النهارده" : DAY_NAMES[d.getDay()]}</b>
                <span>{d.getDate()} {MONTHS[d.getMonth()]}</span>
                <span style={{ display: "block", fontWeight: 700 }}>{works ? (s.length ? `${s.length} موعد متاح` : "اكتمل الحجز") : "إجازة"}</span>
              </button>
            );
          })}
        </div>
        <h2 style={{ fontSize: 17 }}>الساعات المتاحة {fmtDate(selDay)}</h2>
        {slots.length ? (
          <div className="times">
            {slots.map((t) => (
              <button key={t} className={`time-btn ${selTime === t ? "on" : ""}`} onClick={() => setSelTime(t)}>{t}</button>
            ))}
          </div>
        ) : <div className="no-slots">مفيش مواعيد متاحة في اليوم ده — يا إما اكتمل الحجز أو الدكتور إجازة. جرّب يوم تاني، أو ادخل قائمة الانتظار تحت.</div>}
        {bookedTimes(selDay).length > 0 && (<>
          <h2 style={{ fontSize: 15, marginTop: 18 }}>مواعيد محجوزة — ادخل قائمة الانتظار عليها</h2>
          <div className="times">
            {bookedTimes(selDay).map((t) => (
              <span key={t} className="booked-slot">{t} محجوز
                <button onClick={() => onWait(selDay, t)}>🔔 انتظار</button>
              </span>
            ))}
          </div>
        </>)}
        {slots.length === 0 && doc.days.includes(selDate.getDay()) && (
          <button className="btn ghost" style={{ marginTop: 14 }} onClick={() => onWait(selDay, null)}>
            🔔 ادخل قائمة انتظار اليوم ده (أي موعد يفضى)
          </button>
        )}
        <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 14 }}>
          المواعيد المعروضة هي المتاحة فعلًا. أول ما تحجز موعد بيختفي من هنا فورًا، وبياناتك بتوصل للدكتور.
          ولو موعد محجوز اتلغى، أول واحد في قائمة الانتظار بيوصله إشعار والموعد بيتحفظ له.
        </p>
      </div>

      <div className="panel">
        <h2>تقييمات المرضى ⭐ {rating.avg.toFixed(1)} <span style={{ color: "var(--muted)", fontSize: 14 }}>({rating.count} تقييم)</span></h2>
        {reviews.length ? reviews.map((r) => (
          <div className="review" key={r.id}>
            <div className="stars">{"★★★★★".slice(0, r.stars)}<span style={{ color: "#d8e2de" }}>{"★★★★★".slice(r.stars)}</span>
              {" "}<b>{r.patient}</b></div>
            {r.comment && <p>{r.comment}</p>}
            <small>{new Date(r.createdAt).toLocaleDateString("ar-EG")}</small>
          </div>
        )) : <div className="no-slots">لسه مفيش تقييمات مكتوبة. بعد الكشف تقدر تقيّم الدكتور من «حجوزاتي».</div>}
      </div>
    </div>
  );
}

/* ---------- جرس الإشعارات ---------- */
function Bell({ notifications, onRead }: { notifications: AppNotification[]; onRead: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <span className="bell-wrap">
      <button className="bell" aria-label="الإشعارات" onClick={() => {
        setOpen(!open);
        if (!open && unread) onRead(notifications.filter((n) => !n.read).map((n) => n.id));
      }}>🔔{unread > 0 && <span className="bell-count">{unread}</span>}</button>
      {open && (
        <div className="bell-panel">
          <b>الإشعارات</b>
          {notifications.length ? notifications.slice(0, 20).map((n) => (
            <div className={`notif ${n.read ? "" : "unread"}`} key={n.id}>
              <b>{n.title}</b>
              <p>{n.body}</p>
              <small>{new Date(n.createdAt).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small>
            </div>
          )) : <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 8 }}>مفيش إشعارات لسه.</p>}
        </div>
      )}
    </span>
  );
}

/* ---------- تقييم بعد الكشف ---------- */
function ReviewBox({ booking, review, onSubmit }: {
  booking: Booking; review?: Review; onSubmit: (b: Booking, stars: number, comment: string) => void;
}) {
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  if (review) return (
    <div className="review-done">
      <span className="stars">{"★★★★★".slice(0, review.stars)}<span style={{ color: "#d8e2de" }}>{"★★★★★".slice(review.stars)}</span></span>
      <span>تقييمك: {review.stars} من 5{review.comment ? ` — «${review.comment}»` : ""}</span>
    </div>
  );
  return (
    <div className="review-box">
      <b>قيّم الكشف:</b>
      <span className="star-pick">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={n <= stars ? "on" : ""} onClick={() => setStars(n)} aria-label={`${n} نجوم`}>★</button>
        ))}
      </span>
      <input placeholder="اكتب رأيك باختصار (اختياري)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <button className="btn small" onClick={() => onSubmit(booking, stars, comment)}>ابعت التقييم</button>
    </div>
  );
}

/* ---------- ملف المريض عند الدكتور والأسيستنت ---------- */
function PatientFile({ phone, doctorId, bookings, reviews, statusBadge, onClose }: any) {
  const mine = bookings.filter((b: Booking) => b.phone === phone && b.doctorId === doctorId)
    .sort((a: Booking, b: Booking) => (b.date + b.time).localeCompare(a.date + a.time));
  const head = mine[0];
  const done = mine.filter((b: Booking) => b.status === "done").length;
  const cancelled = mine.filter((b: Booking) => b.status === "cancelled").length;
  const noshow = mine.filter((b: Booking) => b.status === "noshow").length;
  return (
    <div className="overlay"><div className="modal" style={{ maxWidth: 640 }}>
      <h2>ملف المريض</h2>
      <p className="sub">{head ? `${head.patient} · ${head.age} سنة · 📞 ${head.phone}` : phone}</p>
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>
        <div className="stat"><b>{mine.length}</b><span>حجز عند الدكتور ده</span></div>
        <div className="stat"><b>{done}</b><span>كشف تم</span></div>
        <div className="stat"><b>{cancelled}</b><span>إلغاء</span></div>
        <div className="stat"><b>{noshow}</b><span>عدم حضور</span></div>
      </div>
      {mine.length ? (
        <table className="tbl"><thead><tr><th>الموعد</th><th>سبب الزيارة</th><th>الحالة</th><th>التقييم</th></tr></thead>
          <tbody>{mine.map((b: Booking) => {
            const r = reviews.find((x: Review) => x.bookingId === b.id);
            return (
              <tr key={b.id}>
                <td>{fmtDate(b.date)}<div style={{ color: "var(--muted)", fontSize: 13 }}>🕐 {b.time} · {b.id}</div></td>
                <td>{b.reason}<div style={{ color: "var(--muted)", fontSize: 12 }}>الحجز عن طريق: {b.bookedBy || "المريض"}</div></td>
                <td>{statusBadge(b.status)}</td>
                <td>{r ? <span className="stars">{"★".repeat(r.stars)} {r.stars}/5</span> : "—"}</td>
              </tr>
            );
          })}</tbody></table>
      ) : <div className="no-slots">مفيش حجوزات سابقة للمريض ده عند الدكتور.</div>}
      <div className="row"><button className="btn gray" onClick={onClose}>إغلاق</button></div>
    </div></div>
  );
}

/* ---------- تأكيد الحجز ---------- */
function BookingModal({ doc, date, time, patient, onClose, onConfirm }: {
  doc: Doctor; date: string; time: string; patient: Patient | null;
  onClose: () => void; onConfirm: (f: { patient: string; phone: string; age: string; reason: string }) => void;
}) {
  const [name, setName] = useState(patient?.name || "");
  const [phone, setPhone] = useState(patient?.phone || "");
  const [age, setAge] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  function submit() {
    if (name.trim().length < 3) return setErr("اكتب اسم المريض بالكامل");
    if (!/^01[0-9]{9}$/.test(phone.trim())) return setErr("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)");
    if (!age || Number(age) < 1 || Number(age) > 120) return setErr("اكتب سن المريض");
    onConfirm({ patient: name.trim(), phone: phone.trim(), age, reason: reason.trim() || "كشف" });
  }
  return (
    <div className="overlay"><div className="modal">
      <h2>تأكيد الحجز</h2>
      <p className="sub">بياناتك هتوصل للدكتور مع الموعد، وهيأكد الحجز من عنده.</p>
      <div className="summary">
        <div><b>{doc.name}</b> — {doc.spec}</div>
        <div>📅 {fmtDate(date)} · 🕐 {time}</div>
        <div>📍 {doc.clinic} · الكشف {doc.price} ج.م</div>
      </div>
      <label>اسم المريض بالكامل</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: أحمد محمد علي" />
      <label>رقم الموبايل</label>
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" inputMode="tel" />
      <label>السن</label>
      <input value={age} onChange={(e) => setAge(e.target.value)} placeholder="مثال: 35" inputMode="numeric" />
      <label>سبب الزيارة</label>
      <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="اكتب باختصار: متابعة، ألم في…، كشف أول مرة" />
      {err && <div className="err">{err}</div>}
      <div className="row">
        <button className="btn" onClick={submit}>تأكيد الحجز</button>
        <button className="btn gray" onClick={onClose}>رجوع</button>
      </div>
    </div></div>
  );
}

/* ---------- دخول قائمة الانتظار ---------- */
function WaitlistModal({ doc, date, time, patient, onClose, onConfirm }: {
  doc: Doctor; date: string; time: string | null; patient: Patient | null;
  onClose: () => void; onConfirm: (f: { patient: string; phone: string; age: string; reason: string }) => void;
}) {
  const [name, setName] = useState(patient?.name || "");
  const [phone, setPhone] = useState(patient?.phone || "");
  const [age, setAge] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  return (
    <div className="overlay"><div className="modal">
      <h2>قائمة الانتظار 🔔</h2>
      <p className="sub">لو الموعد اتلغى وفضي، هنبعتلك إشعار داخل المنصة فورًا والموعد هيتحفظ لك لحد ما تحجزه.</p>
      <div className="summary">
        <div><b>{doc.name}</b> — {doc.spec}</div>
        <div>📅 {fmtDate(date)}{time ? ` · 🕐 ${time} (محجوز حاليًا)` : " · أي موعد يفضى في اليوم"}</div>
      </div>
      <label>اسم المريض بالكامل</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: أحمد محمد علي" />
      <label>رقم الموبايل</label>
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" inputMode="tel" />
      <label>السن</label>
      <input value={age} onChange={(e) => setAge(e.target.value)} placeholder="مثال: 35" inputMode="numeric" />
      <label>سبب الزيارة</label>
      <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="اكتب باختصار" />
      {err && <div className="err">{err}</div>}
      <div className="row">
        <button className="btn" onClick={() => {
          if (name.trim().length < 3) return setErr("اكتب اسم المريض بالكامل");
          if (!/^01[0-9]{9}$/.test(phone.trim())) return setErr("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)");
          if (!age || Number(age) < 1 || Number(age) > 120) return setErr("اكتب سن المريض");
          onConfirm({ patient: name.trim(), phone: phone.trim(), age, reason: reason.trim() || "كشف" });
        }}>ادخل قائمة الانتظار</button>
        <button className="btn gray" onClick={onClose}>رجوع</button>
      </div>
    </div></div>
  );
}

/* ---------- دخول المريض ---------- */
function AuthModal({ onClose, onLogin }: { onClose: () => void; onLogin: (p: Patient) => void }) {
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [err, setErr] = useState("");
  return (
    <div className="overlay"><div className="modal">
      <h2>تسجيل الدخول</h2>
      <p className="sub">برقم موبايلك هتشوف حجوزاتك وتتابع تأكيد الدكتور.</p>
      <label>الاسم</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسمك بالكامل" />
      <label>رقم الموبايل</label>
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" inputMode="tel" />
      {err && <div className="err">{err}</div>}
      <div className="row">
        <button className="btn" onClick={() => {
          if (name.trim().length < 3) return setErr("اكتب اسمك");
          if (!/^01[0-9]{9}$/.test(phone.trim())) return setErr("رقم موبايل غير صحيح");
          onLogin({ name: name.trim(), phone: phone.trim() });
        }}>دخول</button>
        <button className="btn gray" onClick={onClose}>إلغاء</button>
      </div>
    </div></div>
  );
}

/* ---------- بوابة الدكتور / الإدارة المخفية ---------- */
function GateOrPanel({ view, doctors, bookings, gateDoctor, setGateDoctor, go, setStatus, statusBadge, setStore, setToast, doctorById,
  assistants, cancelRequests, doctorAuth, setDoctorAuth, assistantAuth, setAssistantAuth,
  adminAuth, setAdminAuth, slotsFor, assistantBooking, requestCancel, decideCancel, logoutStaff,
  notifications, markRead, waitlist, reviews }: any) {
  const [mode, setMode] = useState<"doctor" | "assistant" | "admin">("doctor");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("overview");
  const [editDoc, setEditDoc] = useState<any>(null);

  if (view === "gate") {
    return (
      <div className="wrap"><div className="gate">
        <h1>بوابة فريق العيادة</h1>
        <p>الدكتور يدخل بكوده الخاص، والأسيستنت بالكود اللي الدكتور منحه لها، والإدارة بكلمة سر المنصة.</p>
        <div className="tabs">
          <button className={mode === "doctor" ? "on" : ""} onClick={() => setMode("doctor")}>أنا دكتور</button>
          <button className={mode === "assistant" ? "on" : ""} onClick={() => setMode("assistant")}>أنا أسيستنت</button>
          <button className={mode === "admin" ? "on" : ""} onClick={() => setMode("admin")}>إدارة المنصة</button>
        </div>
        {mode === "doctor" && (<>
          <label>اختار اسمك</label>
          <select value={gateDoctor} onChange={(e) => setGateDoctor(e.target.value)}>
            <option value="">— اختار الدكتور —</option>
            {doctors.map((d: Doctor) => <option key={d.id} value={d.id}>{d.name} ({d.spec})</option>)}
          </select>
          <label>كود الدكتور</label>
          <input type="password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="الكود اللي استلمته من المنصة" />
        </>)}
        {mode === "assistant" && (<>
          <label>كود الأسيستنت</label>
          <input type="password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="الكود اللي الدكتور اداهولك" />
          <p style={{ marginTop: 8 }}>الدخول متاح بس لو الدكتور منحك الصلاحية وفعّلها من شاشته.</p>
        </>)}
        {mode === "admin" && (<>
          <label>كلمة سر الإدارة</label>
          <input type="password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="كلمة السر" />
        </>)}
        {err && <div className="err">{err}</div>}
        <button className="btn" style={{ width: "100%", marginTop: 18 }} onClick={() => {
          if (mode === "admin") {
            if (code === "shifa2026") { setErr(""); setAdminAuth(true); go("admin"); } else setErr("كلمة السر غلط");
          } else if (mode === "assistant") {
            const a = assistants.find((x: Assistant) => x.code === code.trim());
            if (!a) return setErr("الكود غلط، أو الدكتور لسه ما منحكيش صلاحية");
            if (!a.active) return setErr("الدكتور وقّف صلاحيتك، كلميه يفعّلها من شاشته");
            setErr(""); setAssistantAuth(a.id); go("assistant");
          } else {
            const d = doctors.find((x: Doctor) => x.id === gateDoctor);
            if (!d) return setErr("اختار اسمك الأول");
            if (code !== d.code) return setErr("كود الدكتور غلط");
            setErr(""); setDoctorAuth(d.id); go("inbox");
          }
        }}>دخول</button>
        <button className="btn gray" style={{ width: "100%", marginTop: 10 }} onClick={logoutStaff}>رجوع للمنصة</button>
      </div></div>
    );
  }

  if (view === "inbox") {
    const doc = doctorById(doctorAuth);
    if (!doc) return <div className="wrap"><div className="no-slots" style={{ marginTop: 30 }}>سجل دخولك كدكتور الأول من البوابة المخفية.</div></div>;
    return <DoctorInbox doc={doc} bookings={bookings} assistants={assistants}
      cancelRequests={cancelRequests} setStore={setStore} setToast={setToast}
      setStatus={setStatus} statusBadge={statusBadge} decideCancel={decideCancel}
      logoutStaff={logoutStaff} notifications={notifications} markRead={markRead}
      waitlist={waitlist} reviews={reviews} />;
  }

  if (view === "assistant") {
    const assistant = assistants.find((a: Assistant) => a.id === assistantAuth);
    if (!assistant || !assistant.active)
      return <div className="wrap"><div className="no-slots" style={{ marginTop: 30 }}>صلاحيتك مش مفعّلة. الدكتور لازم يمنحك الصلاحية ويفعّلها من شاشته الأول.</div></div>;
    const doc = doctorById(assistant.doctorId);
    if (!doc) return <div className="wrap"><div className="no-slots" style={{ marginTop: 30 }}>الدكتور المرتبطة بيه مش موجود.</div></div>;
    return <AssistantPanel assistant={assistant} doc={doc} bookings={bookings}
      cancelRequests={cancelRequests} slotsFor={slotsFor} statusBadge={statusBadge}
      assistantBooking={assistantBooking} requestCancel={requestCancel} logoutStaff={logoutStaff}
      notifications={notifications} markRead={markRead} reviews={reviews} setStatus={setStatus} />;
  }

  /* admin */
  if (!adminAuth) return <div className="wrap"><div className="no-slots" style={{ marginTop: 30 }}>سجل دخولك كإدارة الأول من البوابة المخفية.</div></div>;
  const patients: Booking[] = [...new Map<string, Booking>(bookings.map((b: Booking) => [b.phone, b])).values()];
  const saveDoc = () => {
    if (!editDoc.name || !editDoc.spec) return setToast("اكتب اسم الدكتور والتخصص");
    setStore((s: any) => {
      const exists = s.doctors.some((d: Doctor) => d.id === editDoc.id);
      const doc: Doctor = {
        ...editDoc,
        id: editDoc.id || `d${Date.now()}`,
        price: Number(editDoc.price) || 300, rating: Number(editDoc.rating) || 4.8,
        reviews: Number(editDoc.reviews) || 0, exp: Number(editDoc.exp) || 5,
        img: editDoc.img || "/doctors/d1.jpg",
        days: editDoc.days?.length ? editDoc.days : [0, 1, 2, 3, 4, 6],
        times: editDoc.times?.length ? editDoc.times : ["12:00 م", "6:00 م", "7:00 م", "8:00 م"],
        code: editDoc.code || `doc-${Date.now().toString().slice(-4)}`,
      };
      return { ...s, doctors: exists ? s.doctors.map((d: Doctor) => (d.id === doc.id ? doc : d)) : [doc, ...s.doctors] };
    });
    setEditDoc(null); setToast("اتحفظ الدكتور");
  };
  return (
    <section className="block"><div className="wrap">
      <div className="sec-head">
        <div><h2>إدارة منصة شفاء</h2><p>نظرة عامة والدكاترة والحجوزات والمرضى</p></div>
        <button className="btn gray small" onClick={logoutStaff}>تسجيل الخروج</button>
      </div>
      <div className="tabs">
        {[["overview", "نظرة عامة"], ["doctors", "الدكاترة"], ["assistants", "الأسيستنتات"], ["bookings", "الحجوزات"], ["patients", "المرضى"]].map(([k, label]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === "overview" && (<>
        <div className="stat-grid">
          <div className="stat"><b>{doctors.length}</b><span>دكتور</span></div>
          <div className="stat"><b>{bookings.filter((b: Booking) => b.status === "new").length}</b><span>حجز جديد</span></div>
          <div className="stat"><b>{bookings.filter((b: Booking) => b.status === "confirmed").length}</b><span>حجز مؤكد</span></div>
          <div className="stat"><b>{patients.length}</b><span>مريض</span></div>
        </div>
        <div className="panel" style={{ marginTop: 0 }}><h2>أحدث الحجوزات</h2>
          <table className="tbl"><thead><tr><th>المريض</th><th>الدكتور</th><th>الموعد</th><th>الحالة</th></tr></thead>
            <tbody>{bookings.slice(0, 8).map((b: Booking) => (
              <tr key={b.id}><td><b>{b.patient}</b><div style={{ color: "var(--muted)", fontSize: 13 }}>{b.phone}</div></td>
                <td>{doctorById(b.doctorId)?.name}</td><td>{fmtDate(b.date)} · {b.time}</td><td>{statusBadge(b.status)}</td></tr>
            ))}</tbody></table>
        </div>
      </>)}
      {tab === "doctors" && (
        <div className="panel" style={{ marginTop: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2>الدكاترة</h2>
            <button className="btn small" onClick={() => setEditDoc({ name: "", spec: "باطنة", city: "شبين الكوم", clinic: "", price: 300, exp: 5, about: "", img: "/doctors/d1.jpg", days: [0, 1, 2, 3, 4, 6], times: ["12:00 م", "6:00 م", "7:00 م", "8:00 م"] })}>+ إضافة دكتور</button>
          </div>
          <table className="tbl"><thead><tr><th>الدكتور</th><th>التخصص</th><th>المدينة</th><th>الكشف</th><th>كود الدخول</th><th>إجراء</th></tr></thead>
            <tbody>{doctors.map((d: Doctor) => (
              <tr key={d.id}><td><b>{d.name}</b></td><td>{d.spec}</td><td>{d.city}</td><td>{d.price} ج.م</td><td dir="ltr">{d.code}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn ghost small" onClick={() => setEditDoc({ ...d })}>تعديل</button>{" "}
                  <button className="btn danger small" onClick={() => { setStore((s: any) => ({ ...s, doctors: s.doctors.filter((x: Doctor) => x.id !== d.id) })); setToast("اتحذف الدكتور"); }}>حذف</button>
                </td></tr>
            ))}</tbody></table>
          {editDoc && (
            <div style={{ marginTop: 20, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
              <h2>{editDoc.id ? "تعديل دكتور" : "دكتور جديد"}</h2>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div><label>الاسم</label><input value={editDoc.name} onChange={(e) => setEditDoc({ ...editDoc, name: e.target.value })} /></div>
                <div><label>التخصص</label><select value={editDoc.spec} onChange={(e) => setEditDoc({ ...editDoc, spec: e.target.value })}>{SPECS.map((s) => <option key={s.name}>{s.name}</option>)}</select></div>
                <div><label>المدينة</label><select value={editDoc.city} onChange={(e) => setEditDoc({ ...editDoc, city: e.target.value })}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></div>
                <div><label>العيادة</label><input value={editDoc.clinic} onChange={(e) => setEditDoc({ ...editDoc, clinic: e.target.value })} /></div>
                <div><label>سعر الكشف</label><input type="number" value={editDoc.price} onChange={(e) => setEditDoc({ ...editDoc, price: e.target.value })} /></div>
                <div><label>سنوات الخبرة</label><input type="number" value={editDoc.exp} onChange={(e) => setEditDoc({ ...editDoc, exp: e.target.value })} /></div>
                <div><label>الصورة</label><select value={editDoc.img} onChange={(e) => setEditDoc({ ...editDoc, img: e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={`/doctors/d${n}.jpg`}>صورة {n}</option>)}</select></div>
                <div><label>كود دخول الدكتور</label><input value={editDoc.code || ""} onChange={(e) => setEditDoc({ ...editDoc, code: e.target.value })} placeholder="يتولد تلقائيًا لو فاضي" /></div>
              </div>
              <label style={{ display: "block", marginTop: 12 }}>نبذة</label>
              <textarea rows={2} value={editDoc.about} onChange={(e) => setEditDoc({ ...editDoc, about: e.target.value })} />
              <label style={{ display: "block", marginTop: 12 }}>أيام العمل</label>
              <div className="times">{DAY_NAMES.map((dn, i) => (
                <button key={dn} className={`time-btn ${editDoc.days?.includes(i) ? "on" : ""}`}
                  onClick={() => setEditDoc({ ...editDoc, days: editDoc.days?.includes(i) ? editDoc.days.filter((x: number) => x !== i) : [...(editDoc.days || []), i] })}>{dn}</button>
              ))}</div>
              <label style={{ display: "block", marginTop: 12 }}>ساعات المواعيد (افصل بفاصلة)</label>
              <input value={(editDoc.times || []).join("، ")} onChange={(e) => setEditDoc({ ...editDoc, times: e.target.value.split(/[،,]/).map((t: string) => t.trim()).filter(Boolean) })} />
              <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                <button className="btn" onClick={saveDoc}>حفظ</button>
                <button className="btn gray" onClick={() => setEditDoc(null)}>إلغاء</button>
              </div>
            </div>
          )}
        </div>
      )}
      {tab === "assistants" && (
        <div className="panel" style={{ marginTop: 0 }}><h2>الأسيستنتات وصلاحياتهم</h2>
          <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 12 }}>
            كل دكتور بيمنح الصلاحية للأسيستنت بتاعته من شاشته ويفعّلها أو يوقفها. الإدارة هنا بتشوف الصورة العامة بس.
          </p>
          {assistants.length ? (
            <table className="tbl"><thead><tr><th>الأسيستنت</th><th>الدكتور</th><th>الكود</th><th>الصلاحية</th><th>طلبات إلغاء</th></tr></thead>
              <tbody>{assistants.map((a: Assistant) => (
                <tr key={a.id}><td><b>{a.name}</b></td><td>{doctorById(a.doctorId)?.name}</td>
                  <td dir="ltr">{a.code}</td>
                  <td>{a.active
                    ? <span className="badge confirmed">مفعّلة</span>
                    : <span className="badge cancelled">موقوفة من الدكتور</span>}</td>
                  <td>{cancelRequests.filter((r: CancelRequest) => r.assistantId === a.id && r.status === "pending").length} معلق</td></tr>
              ))}</tbody></table>
          ) : <div className="no-slots">لسه مفيش أسيستنتات. كل دكتور يقدر يضيف الأسيستنت بتاعته من شاشته.</div>}
        </div>
      )}
      {tab === "bookings" && (
        <div className="panel" style={{ marginTop: 0 }}><h2>كل الحجوزات</h2>
          <table className="tbl"><thead><tr><th>المريض</th><th>الدكتور</th><th>الموعد</th><th>سبب الزيارة</th><th>الحالة</th><th>إجراء</th></tr></thead>
            <tbody>{bookings.map((b: Booking) => (
              <tr key={b.id}><td><b>{b.patient}</b><div style={{ color: "var(--muted)", fontSize: 13 }}>{b.age} سنة · {b.phone}</div></td>
                <td>{doctorById(b.doctorId)?.name}</td><td>{fmtDate(b.date)} · {b.time}</td><td>{b.reason}</td>
                <td>{statusBadge(b.status)}</td>
                <td>{(b.status === "new" || b.status === "confirmed") &&
                  <button className="btn danger small" onClick={() => setStatus(b.id, "cancelled", "admin")}>إلغاء</button>}</td></tr>
            ))}</tbody></table>
        </div>
      )}
      {tab === "patients" && (
        <div className="panel" style={{ marginTop: 0 }}><h2>المرضى</h2>
          <table className="tbl"><thead><tr><th>المريض</th><th>الموبايل</th><th>السن</th><th>عدد الحجوزات</th></tr></thead>
            <tbody>{patients.map((b: Booking) => (
              <tr key={b.phone}><td><b>{b.patient}</b></td><td>{b.phone}</td><td>{b.age}</td>
                <td>{bookings.filter((x: Booking) => x.phone === b.phone).length}</td></tr>
            ))}</tbody></table>
        </div>
      )}
    </div></section>
  );
}

/* ---------- شاشة الدكتور: مواعيده + منح صلاحية الأسيستنت + طلبات الإلغاء ---------- */
function DoctorInbox({ doc, bookings, assistants, cancelRequests, setStore, setToast, setStatus, statusBadge, decideCancel, logoutStaff, notifications, markRead, waitlist, reviews }: any) {
  const [aName, setAName] = useState("");
  const [aCode, setACode] = useState("");
  const [filePhone, setFilePhone] = useState("");
  const mine = bookings.filter((b: Booking) => b.doctorId === doc.id && b.status !== "cancelled");
  const fresh = mine.filter((b: Booking) => b.status === "new");
  const today = dateKey(new Date());
  const myAssistants = assistants.filter((a: Assistant) => a.doctorId === doc.id);
  const pendingReqs = cancelRequests.filter((r: CancelRequest) => r.doctorId === doc.id && r.status === "pending");
  const decidedReqs = cancelRequests.filter((r: CancelRequest) => r.doctorId === doc.id && r.status !== "pending");

  function grantAssistant() {
    const name = aName.trim(), code = aCode.trim();
    if (name.length < 3) return setToast("اكتب اسم الأسيستنت");
    if (code.length < 4) return setToast("الكود لازم يكون 4 حروف أو أرقام على الأقل");
    if (assistants.some((a: Assistant) => a.code === code)) return setToast("الكود ده مستخدم، اختار كود تاني");
    const a: Assistant = { id: `as-${Date.now()}`, doctorId: doc.id, name, code, active: true, createdAt: Date.now() };
    setStore((s: any) => ({ ...s, assistants: [...s.assistants, a] }));
    setAName(""); setACode("");
    setToast(`منحت ${name} صلاحية الأسيستنت — تدخل بالكود ${code} من البوابة المخفية`);
  }
  function toggleAssistant(a: Assistant) {
    setStore((s: any) => ({ ...s, assistants: s.assistants.map((x: Assistant) => (x.id === a.id ? { ...x, active: !x.active } : x)) }));
    setToast(a.active ? `وقفت صلاحية ${a.name} — مش هتقدر تدخل` : `فعّلت صلاحية ${a.name}`);
  }
  function removeAssistant(a: Assistant) {
    setStore((s: any) => ({ ...s, assistants: s.assistants.filter((x: Assistant) => x.id !== a.id) }));
    setToast(`شلت ${a.name} من الأسيستنتات`);
  }
  const bookingOf = (id: string) => bookings.find((b: Booking) => b.id === id);
  const row = (b: Booking) => (
    <tr key={b.id}>
      <td><b>{b.patient}</b><div style={{ color: "var(--muted)", fontSize: 13 }}>{b.age} سنة · 📞 {b.phone}</div>
        <div style={{ color: "var(--muted)", fontSize: 12 }}>الحجز عن طريق: {b.bookedBy || "المريض"}</div>
        <button className="btn ghost small" style={{ marginTop: 4 }} onClick={() => setFilePhone(b.phone)}>📁 ملف المريض</button></td>
      <td>{fmtDate(b.date)}<div style={{ color: "var(--muted)", fontSize: 13 }}>🕐 {b.time} · {b.id}</div></td>
      <td>{b.reason}</td>
      <td>{statusBadge(b.status)}</td>
      <td style={{ whiteSpace: "nowrap" }}>
        {b.status === "new" && <button className="btn small" onClick={() => setStatus(b.id, "confirmed")}>تأكيد</button>}{" "}
        {b.status === "confirmed" && <button className="btn small" onClick={() => setStatus(b.id, "done")}>تم الكشف</button>}{" "}
        {b.status === "confirmed" && <button className="btn gray small" onClick={() => setStatus(b.id, "noshow")}>لم يحضر</button>}{" "}
        {(b.status === "new" || b.status === "confirmed") &&
          <button className="btn danger small" onClick={() => setStatus(b.id, "cancelled")}>إلغاء</button>}
      </td>
    </tr>
  );
  return (
    <section className="block"><div className="wrap">
      <div className="sec-head">
        <div><h2>مواعيد {doc.name}</h2><p>{doc.spec} · {doc.clinic} — الحجوزات الجديدة بتوصلك هنا ببيانات المريض فور الحجز</p></div>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <Bell notifications={notifications.filter((n: AppNotification) => n.audience === "doctor" && n.targetId === doc.id)} onRead={markRead} />
          <button className="btn gray small" onClick={logoutStaff}>تسجيل الخروج</button>
        </span>
      </div>
      <div className="stat-grid">
        <div className="stat"><b>{fresh.length}</b><span>حجز جديد بانتظار تأكيدك</span></div>
        <div className="stat"><b>{pendingReqs.length}</b><span>طلب إلغاء من الأسيستنت بانتظار قرارك</span></div>
        <div className="stat"><b>{mine.filter((b: Booking) => b.date >= today && b.status !== "done").length}</b><span>مواعيد قادمة</span></div>
        <div className="stat"><b>{myAssistants.filter((a: Assistant) => a.active).length}</b><span>أسيستنت بصلاحية مفعّلة</span></div>
      </div>

      {pendingReqs.length > 0 && (
        <div className="panel" style={{ marginTop: 0, borderColor: "#f0d9a8", background: "#fffdf6" }}>
          <h2>طلبات إلغاء من الأسيستنت — قرارك أنت</h2>
          <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 12 }}>
            الأسيستنت ما تقدرش تلغي بنفسها. لو وافقت، الحجز بيتلغي والموعد بيرجع متاح للحجز،
            ولو رفضت الحجز بيفضل زي ما هو.
          </p>
          <table className="tbl"><thead><tr><th>الموعد المطلوب إلغاؤه</th><th>طلبته</th><th>السبب</th><th>قرارك</th></tr></thead>
            <tbody>{pendingReqs.map((r: CancelRequest) => {
              const b = bookingOf(r.bookingId);
              return (
                <tr key={r.id}>
                  <td>{b ? <><b>{b.patient}</b><div style={{ color: "var(--muted)", fontSize: 13 }}>{fmtDate(b.date)} · 🕐 {b.time} · {b.id} · 📞 {b.phone}</div></> : r.bookingId}</td>
                  <td>الأسيستنت {r.assistantName}</td>
                  <td>{r.reason}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn danger small" onClick={() => decideCancel(r, true)}>موافقة على الإلغاء</button>{" "}
                    <button className="btn gray small" onClick={() => decideCancel(r, false)}>رفض</button>
                  </td>
                </tr>
              );
            })}</tbody></table>
        </div>
      )}

      <div className="panel" style={{ marginTop: 18 }}>
        <h2>صندوق المواعيد</h2>
        {mine.length ? (
          <table className="tbl"><thead><tr><th>المريض</th><th>الموعد</th><th>سبب الزيارة</th><th>الحالة</th><th>إجراء</th></tr></thead>
            <tbody>{[...mine].sort((a: Booking, b: Booking) => (a.date + a.time).localeCompare(b.date + b.time)).map(row)}</tbody></table>
        ) : <div className="no-slots">لسه مفيش حجوزات. أول ما مريض يحجز موعد عندك هيظهر هنا ببياناته.</div>}
        <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 12 }}>إلغاء أي موعد بيرجّعه متاح للحجز على المنصة فورًا.</p>
      </div>

      {(() => {
        const all = bookings.filter((b: Booking) => b.doctorId === doc.id);
        const weekEnd = offsetKey(6);
        const todayCount = all.filter((b: Booking) => b.date === today && (b.status === "new" || b.status === "confirmed" || b.status === "done")).length;
        const weekCount = all.filter((b: Booking) => b.date >= today && b.date <= weekEnd && b.status !== "cancelled").length;
        const decided = all.filter((b: Booking) => ["done", "cancelled", "noshow"].includes(b.status));
        const cancelRate = decided.length ? Math.round(decided.filter((b: Booking) => b.status === "cancelled").length / decided.length * 100) : 0;
        const noshowRate = decided.length ? Math.round(decided.filter((b: Booking) => b.status === "noshow").length / decided.length * 100) : 0;
        const byTime = new Map<string, number>();
        all.filter((b: Booking) => b.status !== "cancelled").forEach((b: Booking) => byTime.set(b.time, (byTime.get(b.time) || 0) + 1));
        const hours = [...byTime.entries()].sort((a, b) => b[1] - a[1]);
        const maxHour = hours[0]?.[1] || 1;
        const firstSeen = new Map<string, number>();
        [...all].sort((a: Booking, b: Booking) => a.createdAt - b.createdAt)
          .forEach((b: Booking) => { if (!firstSeen.has(b.phone)) firstSeen.set(b.phone, b.createdAt); });
        const weekAgo = Date.now() - 7 * 86400_000;
        const newPatients = [...firstSeen.values()].filter((t) => t >= weekAgo).length;
        const returning = [...new Set(all.map((b: Booking) => b.phone))]
          .filter((p) => all.filter((b: Booking) => b.phone === p).length > 1).length;
        const waiting = waitlist.filter((w: WaitlistEntry) => w.doctorId === doc.id && (w.status === "waiting" || w.status === "notified")).length;
        const myReviews = reviews.filter((r: Review) => r.doctorId === doc.id);
        return (
          <div className="panel">
            <h2>تقاريرك 📊</h2>
            <div className="stat-grid">
              <div className="stat"><b>{todayCount}</b><span>حجوزات النهارده</span></div>
              <div className="stat"><b>{weekCount}</b><span>حجوزات الأسبوع الجاي (7 أيام)</span></div>
              <div className="stat"><b>{cancelRate}%</b><span>نسبة الإلغاء</span></div>
              <div className="stat"><b>{noshowRate}%</b><span>نسبة عدم الحضور</span></div>
              <div className="stat"><b>{newPatients}</b><span>مرضى جدد آخر أسبوع</span></div>
              <div className="stat"><b>{returning}</b><span>مرضى عائدين (حجزوا أكتر من مرة)</span></div>
              <div className="stat"><b>{waiting}</b><span>في قائمة الانتظار دلوقتي</span></div>
              <div className="stat"><b>{myReviews.length ? (myReviews.reduce((a: number, r: Review) => a + r.stars, 0) / myReviews.length).toFixed(1) : "—"} ⭐</b><span>متوسط تقييمات الكشف ({myReviews.length})</span></div>
            </div>
            <h2 style={{ fontSize: 16 }}>أكتر ساعات زحمة</h2>
            {hours.length ? hours.map(([t, c]) => (
              <div className="bar-row" key={t}>
                <span className="bar-label">🕐 {t}</span>
                <span className="bar-track"><span className="bar-fill" style={{ width: `${Math.round(c / maxHour * 100)}%` }} /></span>
                <b>{c} حجز</b>
              </div>
            )) : <div className="no-slots">لسه مفيش بيانات كفاية للرسم.</div>}
          </div>
        );
      })()}

      <div className="panel">
        <h2>الأسيستنت بتاعتي — أنت اللي بتدي الصلاحية</h2>
        <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 14 }}>
          الأسيستنت اللي تمنحها الصلاحية وتفعّلها تقدر تشوف مواعيدك المحجوزة ببيانات المرضى،
          وتحجز مواعيد جديدة، وتطلب إلغاء موعد — وطلب الإلغاء ما بيتنفذش إلا بموافقتك.
          من غير منحك وتفعيلك، ما تقدرش تدخل أصلًا. المريض ما بيشوفش أي حاجة من ده.
        </p>
        {myAssistants.length > 0 && (
          <table className="tbl"><thead><tr><th>الأسيستنت</th><th>كود الدخول</th><th>الصلاحية</th><th>إجراء</th></tr></thead>
            <tbody>{myAssistants.map((a: Assistant) => (
              <tr key={a.id}><td><b>{a.name}</b></td><td dir="ltr">{a.code}</td>
                <td>{a.active
                  ? <span className="badge confirmed">مفعّلة — تقدر تدخل</span>
                  : <span className="badge cancelled">موقوفة — ما تقدرش تدخل</span>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn ghost small" onClick={() => toggleAssistant(a)}>{a.active ? "إيقاف الصلاحية" : "تفعيل الصلاحية"}</button>{" "}
                  <button className="btn danger small" onClick={() => removeAssistant(a)}>حذف</button>
                </td></tr>
            ))}</tbody></table>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto auto", gap: 10, marginTop: 16, alignItems: "end" }}>
          <div><label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 4 }}>اسم الأسيستنت</label>
            <input value={aName} onChange={(e) => setAName(e.target.value)} placeholder="مثال: سارة محمود" /></div>
          <div><label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 4 }}>كود دخولها (أنت اللي بتحدده)</label>
            <input value={aCode} onChange={(e) => setACode(e.target.value)} placeholder="مثال: sara-1234" dir="ltr" style={{ textAlign: "right" }} /></div>
          <button className="btn gray" onClick={() => setACode(`asst-${Math.random().toString(36).slice(2, 7)}`)}>ولّد كود</button>
          <button className="btn" onClick={grantAssistant}>منح الصلاحية</button>
        </div>
        <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 10 }}>
          اديها الكود ده، وهي تدخل من نفس البوابة المخفية باختيار «أنا أسيستنت».
        </p>
        {decidedReqs.length > 0 && (<>
          <h2 style={{ marginTop: 22 }}>طلبات إلغاء سابقة</h2>
          <table className="tbl"><thead><tr><th>الموعد</th><th>طلبته</th><th>السبب</th><th>قرارك</th></tr></thead>
            <tbody>{decidedReqs.map((r: CancelRequest) => {
              const b = bookingOf(r.bookingId);
              return (
                <tr key={r.id}>
                  <td>{b ? <><b>{b.patient}</b><div style={{ color: "var(--muted)", fontSize: 13 }}>{fmtDate(b.date)} · 🕐 {b.time}</div></> : r.bookingId}</td>
                  <td>الأسيستنت {r.assistantName}</td><td>{r.reason}</td>
                  <td>{r.status === "approved"
                    ? <span className="badge cancelled">وافقت — اتلغى</span>
                    : <span className="badge confirmed">رفضت — الحجز قائم</span>}</td>
                </tr>
              );
            })}</tbody></table>
        </>)}
      </div>
      {filePhone && <PatientFile phone={filePhone} doctorId={doc.id} bookings={bookings}
        reviews={reviews} statusBadge={statusBadge} onClose={() => setFilePhone("")} />}
    </div></section>
  );
}

/* ---------- شاشة الأسيستنت: مواعيد دكتورها + حجز + طلب إلغاء ---------- */
function AssistantPanel({ assistant, doc, bookings, cancelRequests, slotsFor, statusBadge, assistantBooking, requestCancel, logoutStaff, notifications, markRead, reviews, setStatus }: any) {
  const [filePhone, setFilePhone] = useState("");
  const days = nextDays(7);
  const firstWithSlots = days.find((d) => slotsFor(doc, d).length) || days[0];
  const [selDay, setSelDay] = useState(dateKey(firstWithSlots));
  const [selTime, setSelTime] = useState("");
  const [form, setForm] = useState({ patient: "", phone: "", age: "", reason: "" });
  const [err, setErr] = useState("");
  const [cancelFor, setCancelFor] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const mine = bookings.filter((b: Booking) => b.doctorId === doc.id && b.status !== "cancelled");
  const myReqs = cancelRequests.filter((r: CancelRequest) => r.assistantId === assistant.id);
  const pendingFor = (bookingId: string) =>
    myReqs.find((r: CancelRequest) => r.bookingId === bookingId && r.status === "pending");
  const selDate = days.find((d) => dateKey(d) === selDay) || days[0];
  const slots = slotsFor(doc, selDate);
  const today = dateKey(new Date());

  function submitBooking() {
    if (!selTime) return setErr("اختاري اليوم والساعة الأول");
    if (form.patient.trim().length < 3) return setErr("اكتبي اسم المريض بالكامل");
    if (!/^01[0-9]{9}$/.test(form.phone.trim())) return setErr("اكتبي رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)");
    if (!form.age || Number(form.age) < 1 || Number(form.age) > 120) return setErr("اكتبي سن المريض");
    const ok = assistantBooking(assistant, { date: selDay, time: selTime },
      { ...form, patient: form.patient.trim(), phone: form.phone.trim(), reason: form.reason.trim() || "كشف" });
    if (ok) { setForm({ patient: "", phone: "", age: "", reason: "" }); setSelTime(""); setErr(""); }
  }
  const reqBadge = (s: CancelRequest["status"]) => (
    <span className={`badge ${s === "pending" ? "new" : s === "approved" ? "cancelled" : "confirmed"}`}>
      {s === "pending" ? "معلق — بانتظار موافقة الدكتور" : s === "approved" ? "الدكتور وافق — اتلغى" : "الدكتور رفض — الحجز قائم"}
    </span>
  );
  return (
    <section className="block"><div className="wrap">
      <div className="sec-head">
        <div><h2>أهلًا، {assistant.name}</h2>
          <p>أسيستنت {doc.name} · {doc.spec} · {doc.clinic} — صلاحيتك مفعّلة من الدكتور</p></div>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <Bell notifications={notifications.filter((n: AppNotification) => n.audience === "assistant" && n.targetId === assistant.id)} onRead={markRead} />
          <button className="btn gray small" onClick={logoutStaff}>تسجيل الخروج</button>
        </span>
      </div>
      <div className="stat-grid">
        <div className="stat"><b>{mine.filter((b: Booking) => b.date === today).length}</b><span>مواعيد النهارده</span></div>
        <div className="stat"><b>{mine.filter((b: Booking) => b.date >= today && b.status !== "done").length}</b><span>مواعيد قادمة محجوزة</span></div>
        <div className="stat"><b>{myReqs.filter((r: CancelRequest) => r.status === "pending").length}</b><span>طلب إلغاء معلق عند الدكتور</span></div>
        <div className="stat"><b>{mine.filter((b: Booking) => b.bookedBy === `الأسيستنت ${assistant.name}`).length}</b><span>حجز عملتيه بنفسك</span></div>
      </div>

      <div className="panel" style={{ marginTop: 0 }}>
        <h2>المواعيد المحجوزة عند {doc.name}</h2>
        {mine.length ? (
          <table className="tbl"><thead><tr><th>المريض</th><th>الموعد</th><th>سبب الزيارة</th><th>الحالة</th><th>إلغاء</th></tr></thead>
            <tbody>{[...mine].sort((a: Booking, b: Booking) => (a.date + a.time).localeCompare(b.date + b.time)).map((b: Booking) => (
              <tr key={b.id}>
                <td><b>{b.patient}</b><div style={{ color: "var(--muted)", fontSize: 13 }}>{b.age} سنة · 📞 {b.phone}</div>
                  <div style={{ color: "var(--muted)", fontSize: 12 }}>الحجز عن طريق: {b.bookedBy || "المريض"}</div>
                  <button className="btn ghost small" style={{ marginTop: 4 }} onClick={() => setFilePhone(b.phone)}>📁 ملف المريض</button></td>
                <td>{fmtDate(b.date)}<div style={{ color: "var(--muted)", fontSize: 13 }}>🕐 {b.time} · {b.id}</div></td>
                <td>{b.reason}</td>
                <td>{statusBadge(b.status)}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {b.status === "confirmed" &&
                    <button className="btn gray small" onClick={() => setStatus(b.id, "noshow", "assistant")}>لم يحضر</button>}{" "}
                  {pendingFor(b.id)
                    ? <span className="badge new">طلب إلغاء معلق</span>
                    : (b.status === "new" || b.status === "confirmed")
                      ? <button className="btn danger small" onClick={() => { setCancelFor(b); setCancelReason(""); }}>طلب إلغاء</button>
                      : "—"}
                </td>
              </tr>
            ))}</tbody></table>
        ) : <div className="no-slots">لسه مفيش مواعيد محجوزة.</div>}
        <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 12 }}>
          طلب الإلغاء بيروح للدكتور وهو اللي يوافق أو يرفض — الحجز بيفضل قائم لحد قراره.
        </p>
      </div>

      <div className="panel">
        <h2>حجز موعد جديد لمريض</h2>
        <div className="days">
          {days.map((d) => {
            const s = slotsFor(doc, d);
            const works = doc.days.includes(d.getDay());
            return (
              <button key={dateKey(d)} disabled={!works}
                className={`day-btn ${selDay === dateKey(d) ? "on" : ""}`}
                onClick={() => { setSelDay(dateKey(d)); setSelTime(""); }}>
                <b>{dateKey(d) === today ? "النهارده" : DAY_NAMES[d.getDay()]}</b>
                <span>{d.getDate()} {MONTHS[d.getMonth()]}</span>
                <span style={{ display: "block", fontWeight: 700 }}>{works ? (s.length ? `${s.length} موعد متاح` : "اكتمل الحجز") : "إجازة"}</span>
              </button>
            );
          })}
        </div>
        {slots.length ? (
          <div className="times">
            {slots.map((t: string) => (
              <button key={t} className={`time-btn ${selTime === t ? "on" : ""}`} onClick={() => setSelTime(t)}>{t}</button>
            ))}
          </div>
        ) : <div className="no-slots">مفيش مواعيد متاحة في اليوم ده.</div>}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 16 }}>
          <div><label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 4 }}>اسم المريض بالكامل</label>
            <input value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} placeholder="مثال: أحمد محمد علي" /></div>
          <div><label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 4 }}>رقم الموبايل</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01xxxxxxxxx" inputMode="tel" /></div>
          <div><label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 4 }}>السن</label>
            <input value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} placeholder="مثال: 35" inputMode="numeric" /></div>
          <div><label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 4 }}>سبب الزيارة</label>
            <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="متابعة، كشف أول مرة…" /></div>
        </div>
        {err && <div className="err">{err}</div>}
        <button className="btn" style={{ marginTop: 16 }} disabled={!selTime} onClick={submitBooking}>
          {selTime ? `تأكيد حجز ${fmtDate(selDay)} · ${selTime}` : "اختاري موعد الأول"}
        </button>
        <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 10 }}>
          أول ما تحجزي، الموعد بيتشال من المتاح على المنصة وبيظهر عند الدكتور ببيانات المريض.
        </p>
      </div>

      <div className="panel">
        <h2>طلبات الإلغاء بتاعتي</h2>
        {myReqs.length ? (
          <table className="tbl"><thead><tr><th>الموعد</th><th>سبب الطلب</th><th>حالة الطلب</th></tr></thead>
            <tbody>{myReqs.map((r: CancelRequest) => {
              const b = bookings.find((x: Booking) => x.id === r.bookingId);
              return (
                <tr key={r.id}>
                  <td>{b ? <><b>{b.patient}</b><div style={{ color: "var(--muted)", fontSize: 13 }}>{fmtDate(b.date)} · 🕐 {b.time} · {b.id}</div></> : r.bookingId}</td>
                  <td>{r.reason}</td>
                  <td>{reqBadge(r.status)}</td>
                </tr>
              );
            })}</tbody></table>
        ) : <div className="no-slots">لسه ما طلبتيش إلغاء أي موعد.</div>}
      </div>

      {filePhone && <PatientFile phone={filePhone} doctorId={doc.id} bookings={bookings}
        reviews={reviews} statusBadge={statusBadge} onClose={() => setFilePhone("")} />}
      {cancelFor && (
        <div className="overlay"><div className="modal">
          <h2>طلب إلغاء موعد</h2>
          <p className="sub">الطلب هيروح للدكتور، وهو اللي يوافق أو يرفض. الحجز هيفضل قائم لحد قراره.</p>
          <div className="summary">
            <div><b>{cancelFor.patient}</b> — {fmtDate(cancelFor.date)} · 🕐 {cancelFor.time}</div>
            <div>📞 {cancelFor.phone} · {cancelFor.id}</div>
          </div>
          <label>سبب طلب الإلغاء</label>
          <textarea rows={2} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}
            placeholder="مثال: المريض اتصل واعتذر، أو الدكتور عنده ظرف في اليوم ده" />
          <div className="row">
            <button className="btn danger" onClick={() => { requestCancel(assistant, cancelFor, cancelReason); setCancelFor(null); }}>
              ابعتي الطلب للدكتور
            </button>
            <button className="btn gray" onClick={() => setCancelFor(null)}>رجوع</button>
          </div>
        </div></div>
      )}
    </div></section>
  );
}
