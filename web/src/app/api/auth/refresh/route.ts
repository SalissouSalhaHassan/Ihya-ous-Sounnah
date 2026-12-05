import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const refreshToken = typeof body?.refreshToken === "string" ? body.refreshToken.trim() : "";

    if (!refreshToken) {
      return NextResponse.json(
        { error: "رمز التحديث (refreshToken) مطلوب" },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://your-project.supabase.co";
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "your-anon-key";
    const supabase = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.session || !data.user) {
      return NextResponse.json(
        { error: error?.message || "انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول" },
        { status: 401 }
      );
    }

    return NextResponse.json({
      status: "REFRESHED",
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at || null,
      user: {
        id: data.user.id,
        email: data.user.email,
        fullName: (data.user.user_metadata?.full_name as string) || "",
        role: (data.user.app_metadata?.role as string) || "VIEWER",
        organizationId: (data.user.app_metadata?.organization_id as string) || null,
        village: (data.user.app_metadata?.village as string) || null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: `تعذر تحديث الجلسة: ${String(err)}` },
      { status: 500 }
    );
  }
}
