import { redirect } from "next/navigation";

import { AccessScreen } from "@/components/auth/access-screen";
import { getCurrentProfile } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AccessPage() {
  const profile = await getCurrentProfile();
  if (profile) redirect("/rules");
  return <AccessScreen />;
}
