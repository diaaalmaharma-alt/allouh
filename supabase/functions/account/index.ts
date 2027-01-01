// عاللوح: إنشاء حساب المعلم، حذفه، وتغيير كلمة السر من حساب الأدمن.
// verify_jwt مغلق: إنشاء الحساب بدون مستخدم، والباقي بتحقق من المستخدم هنا.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, "Content-Type": "application/json" } });
const server = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const phoneOk = (p: unknown) => typeof p === "string" && /^07[789][0-9]{7}$/.test(p);
const passOk = (p: unknown) => typeof p === "string" && p.length >= 6 && p.length <= 72;
const text = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    if (b.action === "signup") {
      if (!phoneOk(b.phone)) return reply({ error: "bad_phone" });
      if (!passOk(b.password)) return reply({ error: "bad_password" });
      if (text(b.name, 50).length < 2) return reply({ error: "bad_name" });
      const allowed = await server.rpc("signup_try", { p_ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() });
      if (allowed.error) throw allowed.error;
      if (!allowed.data) return reply({ error: "too_many" });
      const made = await server.auth.admin.createUser({ email: b.phone + "@allouh.invalid", password: b.password, email_confirm: true });
      if (made.error) {
        if (made.error.code === "email_exists" || made.error.status === 422 && /already/i.test(made.error.message)) return reply({ error: "phone_used" });
        if (made.error.code === "weak_password") return reply({ error: "bad_password" });
        throw made.error;
      }
      const done = await server.rpc("signup_teacher", { p_user: made.data.user.id, p_phone: b.phone, p_name: text(b.name, 50), p_school: text(b.school, 80), p_directorate: text(b.directorate, 80) });
      if (done.error) { await server.auth.admin.deleteUser(made.data.user.id); throw done.error; }
      return reply({ ok: true });
    }
    const user = await server.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""));
    if (user.error || !user.data.user) return reply({ error: "denied" });
    if (b.action === "delete_me") {
      const gone = await server.auth.admin.deleteUser(user.data.user.id);
      if (gone.error) throw gone.error;
      return reply({ ok: true });
    }
    if (b.action === "password") {
      if (!phoneOk(b.phone)) return reply({ error: "bad_phone" });
      if (!passOk(b.password)) return reply({ error: "bad_password" });
      const target = await server.rpc("admin_user", { p_admin: user.data.user.id, p_phone: b.phone });
      if (target.error) throw target.error;
      if (!target.data) return reply({ error: "denied" });
      const done = await server.auth.admin.updateUserById(target.data, { password: b.password });
      if (done.error) throw done.error;
      return reply({ ok: true });
    }
    return reply({ error: "bad_action" });
  } catch (e) { console.error(e); return reply({ error: "server_error" }); }
});
