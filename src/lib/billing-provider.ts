import "server-only";
import { supabaseAdmin } from "@/lib/supabase";

/**
 * Who bills this member: "google_play", or null for Stripe or never paid.
 * Tolerates the database not having the column yet (scripts/add-google-play-billing.sql
 * not run), so nothing that merely displays this can break.
 */
export async function getBillingProvider(userId: string): Promise<"google_play" | null> {
  const { data, error } = await supabaseAdmin.from("users").select("billing_provider").eq("id", userId).maybeSingle();
  if (error) return null;
  return data?.billing_provider === "google_play" ? "google_play" : null;
}
