import { AccountView } from "@/app/_components/account";
import { getAccount } from "@/lib/me";

// 머리글 오른쪽. 처음 연 화면의 로그인 상태를 읽고, 그 뒤에는 화면이 알린 값을 쓴다(AccountSync).
export async function HeaderAccount() {
  return <AccountView account={await getAccount()} />;
}
