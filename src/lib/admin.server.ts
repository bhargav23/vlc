import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Throws unless the signed-in user has the admin role. */
export async function requireAdmin({
  supabase,
  userId,
}: {
  supabase: SupabaseClient<Database>;
  userId: string;
}): Promise<void> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) {
    console.error("[requireAdmin] role lookup failed", error);
    throw new Error("Role check failed");
  }
  if (!data) throw new Error("Admin access required");
}
