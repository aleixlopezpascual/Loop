// Single-file version for Supabase Dashboard. Copy this entire file into the Dashboard Edge Function editor.

import { createClient } from "npm:@supabase/supabase-js@2";
import * as jose from "jsr:@panva/jose@6";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function getAuthToken(req: Request): string {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) throw new Error("Missing authorization header");
  const [bearer, token] = authHeader.split(" ");
  if (bearer !== "Bearer" || !token) throw new Error("Auth header is not 'Bearer {token}'");
  return token;
}

async function getUserIdFromToken(token: string): Promise<string> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const issuer = Deno.env.get("SB_JWT_ISSUER") ?? supabaseUrl + "/auth/v1";
  const jwks = jose.createRemoteJWKSet(new URL(supabaseUrl + "/auth/v1/.well-known/jwks.json"));
  const { payload } = await jose.jwtVerify(token, jwks, { issuer });
  const sub = payload.sub;
  if (!sub) throw new Error("JWT has no sub");
  return sub;
}

interface Body {
  studentId: string;
  email?: string;
  password?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const token = getAuthToken(req);
    const parentId = await getUserIdFromToken(token);

    const body = (await req.json()) as Body;
    const { studentId, email, password } = body;
    if (!studentId || typeof studentId !== "string") {
      return Response.json(
        { error: "studentId is required" },
        { status: 400, headers: corsHeaders }
      );
    }
    if (!email && !password) {
      return Response.json(
        { error: "email or password is required" },
        { status: 400, headers: corsHeaders }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY");
    if (!serviceRoleKey) {
      return Response.json(
        { error: "Server configuration error" },
        { status: 500, headers: corsHeaders }
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: link, error: linkError } = await admin
      .from("parent_students")
      .select("parent_id")
      .eq("parent_id", parentId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (linkError || !link) {
      return Response.json(
        { error: "Student is not linked to this parent" },
        { status: 403, headers: corsHeaders }
      );
    }

    const authUpdates: { email?: string; password?: string } = {};
    if (email !== undefined && email !== "") authUpdates.email = email.trim();
    if (password !== undefined && password !== "") authUpdates.password = password;

    if (Object.keys(authUpdates).length > 0) {
      const { error: authError } = await admin.auth.admin.updateUserById(studentId, authUpdates);
      if (authError) {
        return Response.json({ error: authError.message }, { status: 400, headers: corsHeaders });
      }
    }

    if (email !== undefined && email !== "") {
      await admin.from("users").update({ email: email.trim() }).eq("id", studentId);
    }

    return Response.json({ ok: true }, { headers: corsHeaders });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return Response.json({ error: msg }, { status: 401, headers: corsHeaders });
  }
});
