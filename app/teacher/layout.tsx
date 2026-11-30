// 선생님 화면 공통 틀: 머리글 + 로그아웃. 담당: 희찬
import RoleHeader from "@/components/RoleHeader";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RoleHeader home="/teacher" label="선생님" />
      <main className="flex-1">{children}</main>
    </>
  );
}
