import { cookies } from "next/headers";

import { api } from "./api/client";
import type { components } from "./api/schema.gen";

export type Me = components["schemas"]["Me"];

// 요청의 쿠키를 실어 GET /members/me를 부른다(Server Component 전용). 로그인하지 않았으면 null이다.
export async function getMe(): Promise<Me | null> {
  const cookie = (await cookies()).toString();
  const { data, response } = await api.GET("/members/me", { headers: { cookie } });
  if (response.status === 401) {
    return null;
  }
  if (!data) {
    throw new Error(`GET /members/me failed: ${response.status}`);
  }
  return data;
}
