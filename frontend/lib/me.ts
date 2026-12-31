import { cookies } from "next/headers";
import { cache } from "react";

import { api } from "./api/client";
import type { components } from "./api/schema.gen";

export type Me = components["schemas"]["Me"];

// readAt은 읽은 시각(ms)이다. 머리글이 여러 화면에서 온 값 중 나중 것을 고른다.
export type Account = { me: Me | null; readAt: number };

// 요청의 쿠키를 실어 GET /members/me를 부른다(Server Component 전용). 로그인하지 않았으면 me가 null이다.
// 머리글과 화면이 함께 불러도 요청마다 한 번만 부른다.
export const getAccount = cache(async (): Promise<Account> => {
  const cookie = (await cookies()).toString();
  const { data, response } = await api.GET("/members/me", { headers: { cookie } });
  if (response.status === 401) {
    return { me: null, readAt: Date.now() };
  }
  if (!data) {
    throw new Error(`GET /members/me failed: ${response.status}`);
  }
  return { me: data, readAt: Date.now() };
});
