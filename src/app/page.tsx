import AccountGate from "@/components/AccountGate";
import FitnessApp from "@/components/FitnessApp";

export default function HomePage() {
  // 仅在没有配置云端的本地开发环境保留独立预览。
  if (
    process.env.NODE_ENV === "development" &&
    (!process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  )
    return <FitnessApp />;
  return <AccountGate />;
}
