// 모든 화면에 들어가기 전에 먼저 실행되는 문지기 (명세서 4장·10장 화면 이동 규칙, COM-02). 담당: 문기 (공통 파일이라 PR은 휘성이 확인)
// Next.js 16부터 middleware.ts의 이름이 proxy.ts로 바뀌었습니다. 하는 일은 같습니다.
//
// 1. 로그인 세션을 새로 고침 (Supabase 쿠키)
// 2. 로그인 안 했으면 /login으로
// 3. 역할에 맞지 않는 화면이면 내 홈으로 (COM-02)
// 4. 동의를 마치지 않은 학생은 S1(/student/onboarding)으로, 자녀 연결·동의 전인 학부모는 P1(/parent/consent)으로
//
// 서버 API(/api)는 여기서 막지 않고, 각 API가 lib/api/auth.ts로 직접 확인합니다.

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { MyAccess, Role } from "@/types/database";

const HOME: Record<Role, string> = {
  teacher: "/teacher",
  student: "/student",
  parent: "/parent",
};
const PUBLIC_PATHS = ["/", "/login", "/signup"];
const STUDENT_ONBOARDING = "/student/onboarding";
const PARENT_CONSENT = "/parent/consent";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // 주의: createServerClient와 getUser 사이에 다른 코드를 넣지 않습니다 (세션 갱신 문제 방지)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.includes(path);

  // 이동시키면서 새로 고친 로그인 쿠키를 같이 넘김
  const redirectTo = (to: string) => {
    if (path === to) return response;
    const redirect = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  if (!user) {
    return isPublic ? response : redirectTo("/login");
  }

  const { data } = await supabase.rpc("get_my_access");
  const access = data as MyAccess | null;
  if (!access) {
    // 계정은 있는데 profiles가 없는 경우 (가입 트리거 실패 등). 로그인 화면에서 다시 시작
    return isPublic ? response : redirectTo("/login");
  }

  const home = HOME[access.role];

  // 로그인한 사람이 첫 화면·로그인·가입 화면에 오면 내 홈으로
  if (isPublic) return redirectTo(home);

  // 다른 역할의 화면이면 내 홈으로
  if (!path.startsWith(home)) return redirectTo(home);

  // 동의를 마치지 않은 학생 → S1
  if (access.role === "student" && !access.student_unlocked && !path.startsWith(STUDENT_ONBOARDING)) {
    return redirectTo(STUDENT_ONBOARDING);
  }

  // 자녀 연결·동의 전인 학부모 → P1
  if (access.role === "parent" && !access.parent_ready && !path.startsWith(PARENT_CONSENT)) {
    return redirectTo(PARENT_CONSENT);
  }

  return response;
}

export const config = {
  // /api, Next.js 내부 파일, 이미지·아이콘은 건너뜀
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
