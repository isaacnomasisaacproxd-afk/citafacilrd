import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Linking } from "react-native";
import { ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, Clock3, LogIn, LogOut, MapPin, Scissors, ShieldCheck, UserRound, Wallet } from "lucide-react-native";
import type { Session } from "@supabase/supabase-js";
import { apiBaseUrl, supabase, supabaseConfigured } from "./src/lib/supabase";

type Screen = "home" | "booking" | "auth" | "reservation" | "manager" | "onboarding";
type Service = { id: string; name: string; description: string | null; duration_minutes: number; price: number };
type Employee = { id: string; name: string };
type Appointment = { id: string; starts_at: string; status: string; service_name: string; service_price: number; customers?: { name: string; phone: string } | { name: string; phone: string }[] | null; employees?: { name: string } | { name: string }[] | null };
type Payment = { id: string; amount: number; status: string; method: string; created_at: string; appointments?: { service_name: string } | { service_name: string }[] | null };
type Reservation = { appointment: { id: string; service_id: string | null; employee_id: string; starts_at: string; ends_at: string; status: string; service_name: string; service_price: number }; business: { name: string; slug: string; timezone: string; address: string | null } | null; customer: { name: string; phone: string } | null; amountDue: number };

const C = { ink: "#183d31", green: "#286846", muted: "#718077", border: "#e3ebe2", canvas: "#f7f8f4", pale: "#edf5e9", white: "#ffffff", red: "#a04439", amber: "#8b6322" };

async function api<T>(path: string, session: Session | null, body?: unknown): Promise<T> {
  if (!apiBaseUrl) throw new Error("Configura EXPO_PUBLIC_API_BASE_URL con la URL de la app web desplegada.");
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({})) as T & { message?: string };
  if (!response.ok) throw new Error(result.message ?? "No se pudo completar la solicitud.");
  return result;
}

function localDate(offset: number) {
  const date = new Date(); date.setDate(date.getDate() + offset);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santo_Domingo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (name: string) => parts.find((part) => part.type === name)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function currency(value: number) { return new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP", maximumFractionDigits: 2 }).format(value); }
function dateTime(value: string, timezone = "America/Santo_Domingo") { return new Intl.DateTimeFormat("es-DO", { dateStyle: "full", timeStyle: "short", timeZone: timezone }).format(new Date(value)); }
function one<T>(value: T | T[] | null | undefined): T | null { return Array.isArray(value) ? value[0] ?? null : value ?? null; }

function TextField({ label, value, onChangeText, placeholder, keyboardType, secureTextEntry, autoCapitalize = "sentences", multiline = false }: { label: string; value: string; onChangeText: (text: string) => void; placeholder?: string; keyboardType?: "default" | "email-address" | "phone-pad" | "numeric"; secureTextEntry?: boolean; autoCapitalize?: "none" | "sentences" | "words"; multiline?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#9aa69d" keyboardType={keyboardType} secureTextEntry={secureTextEntry} autoCapitalize={autoCapitalize} multiline={multiline} style={[styles.input, multiline && styles.multiline]} /></View>;
}

function PrimaryButton({ title, onPress, disabled = false, secondary = false, icon }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean; icon?: React.ReactNode }) {
  return <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.button, secondary && styles.buttonSecondary, disabled && styles.buttonDisabled, pressed && !disabled && styles.buttonPressed]}><Text style={[styles.buttonText, secondary && styles.buttonTextSecondary]}>{title}</Text>{icon}</Pressable>;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [displayName, setDisplayName] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register" | "recover" | "update">("login");
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(""); const [noticeError, setNoticeError] = useState(false);
  const [slug, setSlug] = useState(""); const [business, setBusiness] = useState<{ id: string; name: string; slug: string; timezone: string; address: string | null } | null>(null);
  const [services, setServices] = useState<Service[]>([]); const [employees, setEmployees] = useState<Employee[]>([]); const [serviceId, setServiceId] = useState(""); const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(localDate(0)); const [slots, setSlots] = useState<string[]>([]); const [slot, setSlot] = useState(""); const [customerName, setCustomerName] = useState(""); const [customerPhone, setCustomerPhone] = useState(""); const [customerEmail, setCustomerEmail] = useState(""); const [bookingKey, setBookingKey] = useState(() => newIdempotencyKey());
  const [reservationToken, setReservationToken] = useState(""); const [reservation, setReservation] = useState<Reservation | null>(null); const [transferImage, setTransferImage] = useState<ImagePicker.ImagePickerAsset | null>(null); const [transferRef, setTransferRef] = useState(""); const [transferKey, setTransferKey] = useState(newIdempotencyKey());
  const [rescheduleMode, setRescheduleMode] = useState(false); const [rescheduleDate, setRescheduleDate] = useState(localDate(0)); const [rescheduleSlots, setRescheduleSlots] = useState<string[]>([]); const [rescheduleSlot, setRescheduleSlot] = useState("");
  const [managerBusiness, setManagerBusiness] = useState<{ id: string; name: string; slug: string; status: string; timezone: string } | null>(null); const [appointments, setAppointments] = useState<Appointment[]>([]); const [payments, setPayments] = useState<Payment[]>([]);
  const [form, setForm] = useState({ name: "", slug: "", category: "", phone: "", address: "", serviceName: "", price: "", duration: "45", employeeName: "", weekdays: "1,2,3,4,5,6", startTime: "09:00", endTime: "18:00" });
  const service = services.find((item) => item.id === serviceId);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setBooting(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    const handleUrl = async (url: string) => {
      const parsedUrl = new URL(url); const hashParams = new URLSearchParams(parsedUrl.hash.replace(/^#/, ""));
      const code = parsedUrl.searchParams.get("code");
      if (code) await supabase.auth.exchangeCodeForSession(code);
      const accessToken = parsedUrl.searchParams.get("access_token") ?? hashParams.get("access_token"); const refreshToken = parsedUrl.searchParams.get("refresh_token") ?? hashParams.get("refresh_token");
      if (accessToken && refreshToken) await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      if ((parsedUrl.searchParams.get("type") ?? hashParams.get("type")) === "recovery") { setAuthMode("update"); setScreen("auth"); }
    };
    Linking.getInitialURL().then((url) => { if (url) void handleUrl(url); });
    const linkListener = Linking.addEventListener("url", ({ url }) => { void handleUrl(url); });
    return () => { listener.subscription.unsubscribe(); linkListener.remove(); };
  }, []);

  useEffect(() => {
    if (screen !== "booking" || !business || !serviceId || !employeeId) return;
    let active = true;
    supabase.rpc("get_public_available_slots", { p_business_slug: business.slug, p_service_id: serviceId, p_employee_id: employeeId, p_local_date: date }).then(({ data, error }) => {
      if (!active) return;
      setSlots(error ? [] : (data ?? []).map((row) => row.slot_start));
      if (error) showNotice("No se pudo consultar la disponibilidad.", true);
    });
    return () => { active = false; };
  }, [business, date, employeeId, screen, serviceId]);

  useEffect(() => {
    if (!rescheduleMode || !reservation?.business || !reservation.appointment.service_id) return;
    let active = true;
    supabase.rpc("get_public_available_slots", { p_business_slug: reservation.business.slug, p_service_id: reservation.appointment.service_id, p_employee_id: reservation.appointment.employee_id, p_local_date: rescheduleDate }).then(({ data }) => {
      if (active) setRescheduleSlots((data ?? []).map((row) => row.slot_start));
    });
    return () => { active = false; };
  }, [rescheduleDate, rescheduleMode, reservation]);

  function showNotice(message: string, error = false) { setNotice(message); setNoticeError(error); }
  async function run(task: () => Promise<void>) { setBusy(true); setNotice(""); try { await task(); } catch (error) { showNotice(error instanceof Error ? error.message : "Ocurrió un error. Inténtalo de nuevo.", true); } finally { setBusy(false); } }

  async function loadBusiness() {
    await run(async () => {
      const clean = slug.trim().toLowerCase().replace(/^@/, "");
      const { data: found, error } = await supabase.from("businesses").select("id,name,slug,timezone,address").eq("slug", clean).eq("status", "active").maybeSingle();
      if (error || !found) throw new Error("No encontramos un negocio activo con ese enlace.");
      const [serviceResult, employeeResult] = await Promise.all([
        supabase.from("services").select("id,name,description,duration_minutes,price").eq("business_id", found.id).eq("active", true).order("name"),
        supabase.from("employees").select("id,name").eq("business_id", found.id).eq("active", true).order("name"),
      ]);
      if (!serviceResult.data?.length || !employeeResult.data?.length) throw new Error("Este negocio todavía no tiene servicios disponibles.");
      setBusiness(found); setServices(serviceResult.data); setEmployees(employeeResult.data); setServiceId(serviceResult.data[0].id); setEmployeeId(employeeResult.data[0].id); setDate(localDate(0)); setSlot(""); setSlots([]); setBookingKey(newIdempotencyKey()); setScreen("booking");
    });
  }

  async function submitBooking() {
    if (!business || !service || !slot) return showNotice("Selecciona un horario disponible.", true);
    await run(async () => {
      const result = await api<{ token: string }>("/api/booking", null, { businessSlug: business.slug, serviceId: service.id, employeeId, startsAt: slot, idempotencyKey: bookingKey, customerName: customerName.trim(), customerPhone: customerPhone.trim(), customerEmail: customerEmail.trim() });
      setReservationToken(result.token); await loadReservation(result.token);
    });
  }

  async function loadReservation(token = reservationToken) {
    setReservationToken(token);
    const result = await api<Reservation>(`/api/native/reservation?token=${encodeURIComponent(token)}`, null);
    setReservation(result); setScreen("reservation");
  }

  async function authenticate() {
    await run(async () => {
      if (!supabaseConfigured) throw new Error("Configura la URL y clave pública de Supabase en native/.env.");
      if (authMode === "register") {
        const redirectTo = "citafacilrd://auth/callback";
        const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: displayName.trim() }, emailRedirectTo: redirectTo } });
        if (error) throw error; showNotice("Cuenta creada. Confirma el correo para activar el acceso.");
      } else if (authMode === "recover") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: "citafacilrd://auth/callback" });
        if (error) throw error; showNotice("Te enviamos un enlace seguro para cambiar la contraseña.");
      } else if (authMode === "update") {
        const { error } = await supabase.auth.updateUser({ password }); if (error) throw error;
        setAuthMode("login"); showNotice("Contraseña actualizada.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error;
        setSession(data.session);
        await loadManager(data.session);
      }
    });
  }

  async function loadManager(currentSession: Session | null = session) {
    if (!currentSession) return;
    const { data: memberships, error } = await supabase.from("business_members").select("business_id,role").eq("user_id", currentSession.user.id).in("role", ["owner", "admin"]).order("created_at").limit(10);
    if (error) throw error;
    const membership = memberships?.[0];
    if (!membership) { setManagerBusiness(null); setScreen("onboarding"); return; }
    const { data: biz } = await supabase.from("businesses").select("id,name,slug,status,timezone").eq("id", membership.business_id).maybeSingle();
    if (!biz) throw new Error("No encontramos el negocio vinculado a esta cuenta.");
    setManagerBusiness(biz);
    const today = localDate(0);
    const from = new Date(`${today}T00:00:00-04:00`).toISOString();
    const { data: appts, error: appointmentsError } = await supabase.from("appointments").select("id,starts_at,status,service_name,service_price,customers(name,phone),employees(name)").eq("business_id", biz.id).gte("starts_at", from).order("starts_at").limit(40);
    if (appointmentsError) throw appointmentsError;
    const { data: pays } = await supabase.from("payments").select("id,amount,status,method,created_at,appointments(service_name)").eq("business_id", biz.id).eq("status", "pending").order("created_at", { ascending: false }).limit(20);
    setAppointments((appts ?? []) as unknown as Appointment[]); setPayments((pays ?? []) as unknown as Payment[]); setScreen("manager");
  }

  async function managerAction(payload: Record<string, unknown>) {
    if (!session || !managerBusiness) return;
    await run(async () => { await api("/api/native/manager", session, { ...payload, businessId: managerBusiness.id }); await loadManager(); showNotice("Cambios guardados."); });
  }

  async function submitOnboarding() {
    if (!session) return;
    await run(async () => {
      const weekdays = form.weekdays.split(",").map((value) => Number(value.trim()));
      await api("/api/native/onboarding", session, { ...form, price: Number(form.price), duration: Number(form.duration), weekdays });
      showNotice("Recibimos tu negocio. Se mostrará cuando sea aprobado."); await loadManager();
    });
  }

  async function pickProof() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 0.82 });
    if (!result.canceled) { setTransferImage(result.assets[0]); setTransferKey(newIdempotencyKey()); }
  }

  async function submitTransfer() {
    if (!reservation || !transferImage) return showNotice("Selecciona la imagen del comprobante.", true);
    await run(async () => {
      if (!apiBaseUrl) throw new Error("Configura EXPO_PUBLIC_API_BASE_URL.");
      const renderedImage = await ImageManipulator.ImageManipulator.manipulate(transferImage.uri, { maxWidth: 1600, maxHeight: 1600 }).renderAsync();
      const jpeg = await renderedImage.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.82 });
      const upload = new FormData(); upload.append("token", reservationToken); upload.append("amount", String(reservation.amountDue)); upload.append("reference", transferRef); upload.append("idempotencyKey", transferKey);
      upload.append("file", { uri: jpeg.uri, name: "comprobante.jpg", type: "image/jpeg" } as unknown as Blob);
      const response = await fetch(`${apiBaseUrl}/api/appointment-payment-proof`, { method: "POST", body: upload });
      const result = await response.json() as { ok?: boolean; message?: string };
      if (!response.ok || !result.ok) throw new Error(result.message ?? "No se pudo enviar la transferencia.");
      setTransferImage(null); await loadReservation(); showNotice("Comprobante enviado. El negocio revisará el pago.");
    });
  }

  const dateOptions = useMemo(() => Array.from({ length: 7 }, (_, i) => localDate(i)), []);
  const dateLabel = (value: string) => new Intl.DateTimeFormat("es-DO", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Santo_Domingo" }).format(new Date(`${value}T12:00:00-04:00`));
  

  if (booting) return <View style={styles.center}><ActivityIndicator size="large" color={C.green} /><Text style={styles.muted}>Preparando CitaFácilRD…</Text></View>;
  return <View style={styles.root}><StatusBar barStyle="dark-content" />
    <View style={styles.header}><View><Text style={styles.brand}>CitaFácil<Text style={styles.brandAccent}>RD</Text></Text><Text style={styles.headerSub}>Agenda tu tiempo. Simplifica tu día.</Text></View>{session ? <Pressable onPress={() => run(async () => { await supabase.auth.signOut(); setScreen("home"); })} style={styles.iconButton}><LogOut color={C.green} size={19} /></Pressable> : <Pressable onPress={() => { setAuthMode("login"); setScreen("auth"); }} style={styles.iconButton}><LogIn color={C.green} size={19} /></Pressable>}</View>
    {notice ? <Pressable onPress={() => setNotice("")} style={[styles.notice, noticeError && styles.noticeError]}><Text style={[styles.noticeText, noticeError && styles.noticeTextError]}>{notice}</Text></Pressable> : null}
    {busy && <View style={styles.busyBar}><ActivityIndicator color={C.green} size="small" /><Text style={styles.muted}>Un momento…</Text></View>}
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {screen === "home" && <>
          <View style={styles.hero}><View style={styles.heroIcon}><CalendarDays color={C.green} size={27} /></View><Text style={styles.eyebrow}>CITAS SIN COMPLICACIONES</Text><Text style={styles.heroTitle}>Un buen servicio empieza con una buena cita.</Text><Text style={styles.heroBody}>Reserva en segundos con negocios locales. Si administras un negocio, gestiona tu agenda desde un solo lugar.</Text><PrimaryButton title="Reservar una cita" onPress={() => setScreen("booking")} icon={<ArrowRight size={18} color="white" />} /><View style={styles.heroPoints}><Check color={C.green} size={16}/><Text style={styles.pointText}>Horarios disponibles en tiempo real</Text></View><View style={styles.heroPoints}><ShieldCheck color={C.green} size={16}/><Text style={styles.pointText}>Tus datos protegidos por negocio</Text></View></View>
          <View style={styles.card}><Text style={styles.sectionTitle}>¿Administras un negocio?</Text><Text style={styles.body}>Accede a tu agenda, verifica pagos y configura tus reservas.</Text><PrimaryButton title={session ? "Abrir mi agenda" : "Ingresar como negocio"} secondary onPress={() => session ? void run(loadManager) : (setAuthMode("login"), setScreen("auth"))} icon={<ArrowRight size={17} color={C.green} />} /></View>
          <View style={styles.rowCards}><MiniCard icon={<Scissors size={18} color={C.green}/>} title="Servicios" text="Elige lo que necesitas"/><MiniCard icon={<Clock3 size={18} color={C.green}/>} title="Tu horario" text="Consulta espacios libres"/></View>
        </>}

        {screen === "booking" && <>
          <BackLink onPress={() => setScreen("home")} title="Reservar con CitaFácilRD" />
          {!business ? <View style={styles.card}><Text style={styles.sectionTitle}>Busca el enlace del negocio</Text><Text style={styles.body}>Escribe el slug que recibiste, por ejemplo: estudio-bella.</Text><TextField label="Enlace del negocio" value={slug} onChangeText={setSlug} placeholder="mi-negocio" autoCapitalize="none"/><PrimaryButton title="Ver servicios" onPress={() => void loadBusiness()} icon={<ArrowRight size={17} color="white"/>}/></View> : <>
            <View style={styles.businessCard}><Text style={styles.eyebrow}>RESERVA EN</Text><Text style={styles.sectionTitle}>{business.name}</Text>{business.address && <View style={styles.inline}><MapPin size={15} color={C.muted}/><Text style={styles.muted}>{business.address}</Text></View>}</View>
          <Text style={styles.label}>1 · Escoge un servicio</Text><View style={styles.chips}>{services.map((item) => <Chip key={item.id} selected={serviceId === item.id} label={`${item.name} · ${currency(Number(item.price))}`} onPress={() => { setServiceId(item.id); setSlot(""); setSlots([]); setBookingKey(newIdempotencyKey()); }}/>)}</View>
            {service && <Text style={styles.muted}>{service.duration_minutes} minutos{service.description ? ` · ${service.description}` : ""}</Text>}
            <Text style={styles.label}>2 · Elige un profesional</Text><View style={styles.chips}>{employees.map((item) => <Chip key={item.id} selected={employeeId === item.id} label={item.name} onPress={() => { setEmployeeId(item.id); setSlot(""); setSlots([]); setBookingKey(newIdempotencyKey()); }}/>)}</View>
            <Text style={styles.label}>3 · Selecciona fecha y hora</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateStrip}>{dateOptions.map((value) => <Chip key={value} selected={date === value} label={dateLabel(value)} onPress={() => { setDate(value); setSlot(""); setSlots([]); setBookingKey(newIdempotencyKey()); }}/>)}</ScrollView>
            <View style={styles.chips}>{slots.map((value) => <Chip key={value} selected={slot === value} label={new Intl.DateTimeFormat("es-DO", { timeZone: business.timezone, hour: "numeric", minute: "2-digit" }).format(new Date(value))} onPress={() => { setSlot(value); setBookingKey(newIdempotencyKey()); }}/>)}</View>
            {slots.length === 0 && <Text style={styles.muted}>No hay horarios disponibles. Prueba con otro día.</Text>}
            <View style={styles.card}><Text style={styles.sectionTitle}>Tus datos</Text><TextField label="Nombre" value={customerName} onChangeText={(v) => { setCustomerName(v); setBookingKey(newIdempotencyKey()); }} placeholder="Nombre y apellido"/><TextField label="Teléfono" value={customerPhone} onChangeText={(v) => { setCustomerPhone(v); setBookingKey(newIdempotencyKey()); }} placeholder="809 555 0123" keyboardType="phone-pad"/><TextField label="Correo (opcional)" value={customerEmail} onChangeText={(v) => { setCustomerEmail(v); setBookingKey(newIdempotencyKey()); }} placeholder="tu@correo.com" keyboardType="email-address" autoCapitalize="none"/><PrimaryButton title="Confirmar reserva" onPress={() => void submitBooking()} disabled={!slot || !customerName.trim() || customerPhone.trim().length < 7} icon={<ArrowRight size={17} color="white"/>}/></View>
          </>}
        </>}

        {screen === "auth" && <><BackLink onPress={() => setScreen("home")} title="Tu cuenta"/><View style={styles.card}><View style={styles.heroIcon}><UserRound color={C.green}/></View><Text style={styles.sectionTitle}>{authMode === "register" ? "Crea tu cuenta" : authMode === "recover" ? "Recupera tu acceso" : authMode === "update" ? "Nueva contraseña" : "Bienvenido de nuevo"}</Text><Text style={styles.body}>{authMode === "register" ? "Empieza a gestionar tus citas y tu negocio." : "Accede a tu espacio seguro de CitaFácilRD."}</Text>{authMode === "register" && <TextField label="Nombre" value={displayName} onChangeText={setDisplayName} autoCapitalize="words"/>}<TextField label="Correo electrónico" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"/>{authMode !== "recover" && <TextField label={authMode === "update" ? "Nueva contraseña" : "Contraseña"} value={password} onChangeText={setPassword} secureTextEntry/>}<PrimaryButton title={authMode === "register" ? "Crear cuenta" : authMode === "recover" ? "Enviar enlace seguro" : authMode === "update" ? "Guardar contraseña" : "Ingresar"} onPress={() => void authenticate()} disabled={!email.trim() || (authMode !== "recover" && password.length < 8)}/>{authMode === "login" && <Pressable onPress={() => { setAuthMode("recover"); setNotice(""); }}><Text style={styles.link}>Olvidé mi contraseña</Text></Pressable>}<Pressable onPress={() => { setAuthMode(authMode === "register" ? "login" : "register"); setNotice(""); }}><Text style={styles.link}>{authMode === "register" ? "Ya tengo cuenta · Iniciar sesión" : "Crear una cuenta nueva"}</Text></Pressable></View></>}

        {screen === "onboarding" && <><BackLink onPress={() => setScreen("home")} title="Configura tu negocio"/><View style={styles.card}><Text style={styles.sectionTitle}>Tu primer negocio</Text><Text style={styles.body}>Crea tu página pública y establece los primeros horarios.</Text><TextField label="Nombre del negocio" value={form.name} onChangeText={(v) => setForm({ ...form, name: v, slug: form.slug || slugify(v) })}/><TextField label="Enlace (slug)" value={form.slug} onChangeText={(v) => setForm({ ...form, slug: slugify(v) })} autoCapitalize="none"/><TextField label="Categoría" value={form.category} onChangeText={(v) => setForm({ ...form, category: v })} placeholder="Salón, barbería, consultorio…"/><TextField label="Teléfono" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad"/><TextField label="Dirección" value={form.address} onChangeText={(v) => setForm({ ...form, address: v })}/><TextField label="Primer servicio" value={form.serviceName} onChangeText={(v) => setForm({ ...form, serviceName: v })}/><TextField label="Precio (DOP)" value={form.price} onChangeText={(v) => setForm({ ...form, price: v })} keyboardType="numeric"/><TextField label="Duración (minutos)" value={form.duration} onChangeText={(v) => setForm({ ...form, duration: v })} keyboardType="numeric"/><TextField label="Nombre del profesional" value={form.employeeName} onChangeText={(v) => setForm({ ...form, employeeName: v })}/><TextField label="Días (0 domingo · 6 sábado)" value={form.weekdays} onChangeText={(v) => setForm({ ...form, weekdays: v })} keyboardType="numeric"/><View style={styles.formRow}><TextField label="Abre" value={form.startTime} onChangeText={(v) => setForm({ ...form, startTime: v })}/><TextField label="Cierra" value={form.endTime} onChangeText={(v) => setForm({ ...form, endTime: v })}/></View><PrimaryButton title="Enviar negocio a revisión" onPress={() => void submitOnboarding()} disabled={!form.name || !form.slug || !form.category || !form.serviceName || !form.price || !form.employeeName}/></View></>}

        {screen === "manager" && <><BackLink onPress={() => setScreen("home")} title="Panel del negocio"/><View style={styles.businessCard}><Text style={styles.eyebrow}>{managerBusiness?.status === "active" ? "NEGOCIO ACTIVO" : "PENDIENTE DE APROBACIÓN"}</Text><Text style={styles.sectionTitle}>{managerBusiness?.name}</Text><Text style={styles.muted}>/{managerBusiness?.slug} · Agenda y pagos</Text></View><Text style={styles.sectionTitle}>Próximas citas</Text>{appointments.length ? appointments.map((item) => { const customer = one(item.customers); const employee = one(item.employees); return <View key={item.id} style={styles.card}><View style={styles.spaceRow}><View style={styles.flex}><Text style={styles.cardTitle}>{item.service_name}</Text><Text style={styles.body}>{customer?.name ?? "Cliente"} · {employee?.name ?? "Equipo"}</Text><Text style={styles.muted}>{dateTime(item.starts_at, managerBusiness?.timezone)} · {currency(Number(item.service_price))}</Text></View><StatusPill value={item.status}/></View>{item.status === "pending_payment" && <PrimaryButton title="Confirmar" secondary onPress={() => void managerAction({ action: "appointment_status", appointmentId: item.id, status: "confirmed" })} icon={<Check size={16} color={C.green}/>}/>}<PrimaryButton title="Cancelar cita" secondary onPress={() => void managerAction({ action: "appointment_status", appointmentId: item.id, status: "cancelled" })}/></View>; }) : <Empty title="Sin citas próximas" body="Las reservas nuevas aparecerán aquí."/>}
          <Text style={[styles.sectionTitle, styles.sectionGap]}>Transferencias por revisar</Text>{payments.length ? payments.map((payment) => { const appointment = one(payment.appointments); return <View key={payment.id} style={styles.card}><View style={styles.spaceRow}><View><Text style={styles.cardTitle}>{currency(Number(payment.amount))}</Text><Text style={styles.body}>{appointment?.service_name ?? "Cita"} · {payment.method.replaceAll("_", " ")}</Text></View><Wallet color={C.green}/></View><View style={styles.formRow}><PrimaryButton title="Verificar" onPress={() => void managerAction({ action: "verify_payment", paymentId: payment.id, approve: true })}/><PrimaryButton title="Rechazar" secondary onPress={() => void managerAction({ action: "verify_payment", paymentId: payment.id, approve: false })}/></View></View>; }) : <Empty title="Todo al día" body="No hay transferencias pendientes."/>}
          <View style={styles.card}><Text style={styles.sectionTitle}>Más herramientas</Text><Text style={styles.body}>Edita servicios, horarios, equipo y perfil desde el panel web.</Text><Pressable onPress={() => process.env.EXPO_PUBLIC_API_BASE_URL && Linking.openURL(`${process.env.EXPO_PUBLIC_API_BASE_URL.replace(/\/$/, "")}/app`)}><Text style={styles.link}>Abrir panel completo en el navegador</Text></Pressable></View>
        </>}

        {screen === "reservation" && <><BackLink onPress={() => setScreen("home")} title="Detalles de tu reserva"/>{reservation ? <View style={styles.card}><View style={styles.heroIcon}><CheckCircle2 size={24} color={C.green}/></View><Text style={styles.sectionTitle}>{reservation.business?.name ?? "Cita"}</Text><StatusPill value={reservation.appointment.status}/><Text style={styles.cardTitle}>{reservation.appointment.service_name}</Text><Text style={styles.body}>{dateTime(reservation.appointment.starts_at, reservation.business?.timezone)}</Text><Text style={styles.muted}>Monto del servicio: {currency(Number(reservation.appointment.service_price))}</Text>{reservation.business?.address && <View style={styles.inline}><MapPin size={14} color={C.muted}/><Text style={styles.muted}>{reservation.business.address}</Text></View>}{reservation.amountDue > 0 && <View style={styles.payBox}><Text style={styles.sectionTitle}>Pendiente: {currency(reservation.amountDue)}</Text><Text style={styles.body}>Envía la imagen de tu transferencia para que el negocio pueda revisarla.</Text><PrimaryButton title={transferImage ? "Cambiar imagen" : "Adjuntar comprobante"} secondary onPress={() => void pickProof()} />{transferImage && <View style={styles.proofPreview}><Image source={{ uri: transferImage.uri }} style={styles.proofImage} alt="Vista previa del comprobante"/><Text style={styles.muted}>{transferImage.fileName ?? "Imagen seleccionada"}</Text></View>}<TextField label="Referencia (opcional)" value={transferRef} onChangeText={(v) => { setTransferRef(v); setTransferKey(newIdempotencyKey()); }} placeholder="Código de transferencia"/><PrimaryButton title="Enviar comprobante" onPress={() => void submitTransfer()} disabled={!transferImage}/></View>}{["confirmed", "pending_payment"].includes(reservation.appointment.status) && <><PrimaryButton title={rescheduleMode ? "Cerrar cambio de horario" : "Cambiar horario"} secondary onPress={() => { setRescheduleMode(!rescheduleMode); setRescheduleDate(localDate(0)); setRescheduleSlot(""); setRescheduleSlots([]); }}/>{rescheduleMode && <View style={styles.card}><Text style={styles.cardTitle}>Elige una nueva fecha</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateStrip}>{dateOptions.map((value) => <Chip key={value} selected={rescheduleDate === value} label={dateLabel(value)} onPress={() => { setRescheduleDate(value); setRescheduleSlot(""); setRescheduleSlots([]); }}/>)}</ScrollView><View style={styles.chips}>{rescheduleSlots.map((value) => <Chip key={value} selected={rescheduleSlot === value} label={new Intl.DateTimeFormat("es-DO", { timeZone: reservation.business?.timezone ?? "America/Santo_Domingo", hour: "numeric", minute: "2-digit" }).format(new Date(value))} onPress={() => setRescheduleSlot(value)}/>)}</View>{rescheduleSlots.length === 0 && <Text style={styles.muted}>No hay horarios disponibles para ese día.</Text>}<PrimaryButton title="Guardar nuevo horario" disabled={!rescheduleSlot} onPress={() => void run(async () => { await api("/api/native/reservation", null, { action: "reschedule", token: reservationToken, newStart: rescheduleSlot, employeeId: reservation.appointment.employee_id }); setRescheduleMode(false); await loadReservation(); showNotice("La cita fue reprogramada."); })}/></View>}<PrimaryButton title="Cancelar reserva" secondary onPress={() => void run(async () => { await api("/api/native/reservation", null, { action: "cancel", token: reservationToken }); await loadReservation(); showNotice("Reserva cancelada."); })}/></>}<Text style={styles.muted}>Guarda este código privado para consultar la cita más adelante.</Text><Text selectable style={styles.token}>{reservationToken}</Text></View> : <View style={styles.card}><Text style={styles.sectionTitle}>Consulta tu reserva</Text><Text style={styles.body}>Pega el enlace o token que recibiste al reservar.</Text><TextField label="Token de reserva" value={reservationToken} onChangeText={setReservationToken} autoCapitalize="none"/><PrimaryButton title="Consultar" onPress={() => void run(() => loadReservation())}/></View>}</>}
      </ScrollView>
    </KeyboardAvoidingView>
    {screen === "home" && <View style={styles.bottomNav}><NavItem label="Inicio" icon={<CalendarDays size={18}/>} active onPress={() => setScreen("home")}/><NavItem label="Reservar" icon={<Scissors size={18}/>} onPress={() => setScreen("booking")}/><NavItem label="Mi cita" icon={<CheckCircle2 size={18}/>} onPress={() => setScreen("reservation")}/>{session && <NavItem label="Negocio" icon={<Wallet size={18}/>} onPress={() => void run(loadManager)}/>}</View>}
  </View>;
}

function newIdempotencyKey() { return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.floor(Math.random() * 16); return (c === "x" ? r : (r & 3) | 8).toString(16); }); }
function slugify(value: string) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function MiniCard({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) { return <View style={styles.miniCard}>{icon}<Text style={styles.cardTitle}>{title}</Text><Text style={styles.muted}>{text}</Text></View>; }
function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}><Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text></Pressable>; }
function BackLink({ title, onPress }: { title: string; onPress: () => void }) { return <Pressable onPress={onPress} style={styles.back}><ArrowLeft size={18} color={C.green}/><Text style={styles.backText}>{title}</Text></Pressable>; }
function StatusPill({ value }: { value: string }) { const labels: Record<string, string> = { pending_payment: "Pendiente de pago", confirmed: "Confirmada", cancelled: "Cancelada", completed: "Completada", no_show: "No asistió", expired: "Expirada", pending: "Por revisar", verified: "Verificado", rejected: "Rechazado" }; return <View style={styles.pill}><Text style={styles.pillText}>{labels[value] ?? value}</Text></View>; }
function Empty({ title, body }: { title: string; body: string }) { return <View style={styles.empty}><Text style={styles.cardTitle}>{title}</Text><Text style={styles.muted}>{body}</Text></View>; }
function NavItem({ label, icon, active = false, onPress }: { label: string; icon: React.ReactNode; active?: boolean; onPress: () => void }) { return <Pressable style={styles.navItem} onPress={onPress}><View style={[styles.navIcon, active && styles.navIconActive]}>{icon}</View><Text style={[styles.navText, active && styles.navTextActive]}>{label}</Text></Pressable>; }

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.canvas }, flex: { flex: 1 }, center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: C.canvas },
  header: { paddingTop: Platform.OS === "ios" ? 60 : 42, paddingHorizontal: 22, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: C.canvas },
  brand: { color: C.ink, fontWeight: "800", letterSpacing: -0.6, fontSize: 23 }, brandAccent: { color: C.green }, headerSub: { color: C.muted, fontSize: 11, marginTop: 2 }, iconButton: { width: 42, height: 42, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: C.pale },
  content: { padding: 20, paddingBottom: 30, gap: 16 }, notice: { marginHorizontal: 20, marginTop: 12, backgroundColor: C.pale, borderRadius: 14, padding: 13 }, noticeError: { backgroundColor: "#fff0ed" }, noticeText: { color: C.green, fontSize: 13, fontWeight: "600" }, noticeTextError: { color: C.red }, busyBar: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 9, paddingTop: 8 }, muted: { color: C.muted, fontSize: 13, lineHeight: 19 }, body: { color: C.muted, fontSize: 14, lineHeight: 21 },
  hero: { padding: 22, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 28, gap: 15, shadowColor: "#203b2c", shadowOpacity: 0.04, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }, heroIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: C.pale, alignItems: "center", justifyContent: "center" }, eyebrow: { color: C.green, letterSpacing: 1.5, fontSize: 10, fontWeight: "800" }, heroTitle: { color: C.ink, fontWeight: "800", letterSpacing: -0.8, fontSize: 31, lineHeight: 37 }, heroBody: { color: C.muted, fontSize: 15, lineHeight: 23 }, heroPoints: { flexDirection: "row", gap: 9, alignItems: "center" }, pointText: { color: "#54665b", fontSize: 13 },
  card: { backgroundColor: C.white, borderRadius: 22, borderWidth: 1, borderColor: C.border, padding: 18, gap: 13 }, businessCard: { backgroundColor: C.pale, borderRadius: 22, padding: 19, gap: 7 }, sectionTitle: { color: C.ink, fontWeight: "700", fontSize: 19, letterSpacing: -0.25 }, cardTitle: { color: C.ink, fontWeight: "700", fontSize: 14 }, rowCards: { flexDirection: "row", gap: 10 }, miniCard: { flex: 1, backgroundColor: C.white, padding: 15, borderRadius: 19, borderWidth: 1, borderColor: C.border, gap: 8 },
  button: { minHeight: 49, backgroundColor: C.green, borderRadius: 15, paddingHorizontal: 17, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 }, buttonSecondary: { backgroundColor: C.pale, borderWidth: 1, borderColor: "#dce8d9" }, buttonDisabled: { opacity: 0.42 }, buttonPressed: { opacity: 0.82, transform: [{ scale: 0.99 }] }, buttonText: { color: C.white, fontWeight: "700", fontSize: 14 }, buttonTextSecondary: { color: C.green },
  field: { gap: 6, flex: 1 }, label: { color: "#345c4a", fontSize: 12, fontWeight: "700", marginTop: 4 }, input: { minHeight: 47, borderWidth: 1, borderColor: C.border, borderRadius: 13, backgroundColor: C.white, paddingHorizontal: 13, paddingVertical: 10, color: C.ink, fontSize: 14 }, multiline: { minHeight: 90, textAlignVertical: "top" }, formRow: { flexDirection: "row", gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, chip: { paddingVertical: 10, paddingHorizontal: 13, borderRadius: 99, borderWidth: 1, borderColor: C.border, backgroundColor: C.white }, chipSelected: { backgroundColor: C.green, borderColor: C.green }, chipText: { color: "#42624e", fontSize: 12, fontWeight: "600" }, chipTextSelected: { color: C.white }, dateStrip: { gap: 8, paddingVertical: 3 },
  back: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 4 }, backText: { color: C.green, fontWeight: "700", fontSize: 14 }, link: { textAlign: "center", color: C.green, fontSize: 13, fontWeight: "700", padding: 6 }, inline: { flexDirection: "row", gap: 6, alignItems: "center" }, spaceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }, pill: { borderRadius: 99, backgroundColor: "#f3f6ef", alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5 }, pillText: { fontSize: 10, color: C.green, fontWeight: "700" }, empty: { alignItems: "center", paddingVertical: 24, gap: 5 }, sectionGap: { marginTop: 6 }, payBox: { padding: 14, borderRadius: 16, backgroundColor: "#f5f8f2", gap: 10 }, proofPreview: { flexDirection: "row", gap: 10, alignItems: "center" }, proofImage: { width: 58, height: 58, borderRadius: 10 }, token: { color: C.muted, fontSize: 10, letterSpacing: 1 }, bottomNav: { borderTopWidth: 1, borderColor: C.border, paddingVertical: 8, paddingBottom: Platform.OS === "ios" ? 22 : 9, backgroundColor: C.white, flexDirection: "row", justifyContent: "space-around" }, navItem: { alignItems: "center", gap: 3 }, navIcon: { width: 36, height: 28, alignItems: "center", justifyContent: "center" }, navIconActive: { backgroundColor: C.pale, borderRadius: 99 }, navText: { fontSize: 10, color: C.muted }, navTextActive: { color: C.green, fontWeight: "700" },
});
