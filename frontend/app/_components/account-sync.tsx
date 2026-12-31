import { Suspense } from "react";

import { getAccount } from "@/lib/me";

import { SetAccount } from "./account";

// 링크로 연 화면이 지금 로그인 상태를 머리글에 알린다(member-auth plan.md 3절 "머리글"). 모든 page.tsx와 not-found.tsx에 둔다.
export function AccountSync() {
  return (
    <Suspense>
      <ReadAccount />
    </Suspense>
  );
}

async function ReadAccount() {
  return <SetAccount account={await getAccount()} />;
}
