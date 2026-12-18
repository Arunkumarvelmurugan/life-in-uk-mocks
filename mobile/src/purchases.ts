import { Capacitor } from "@capacitor/core";
import { Purchases, PURCHASES_ERROR_CODE, type PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { api } from "./api";
import { REVENUECAT_ANDROID_KEY } from "./config";

// In RevenueCat the "default" offering holds two packages: the monthly subscription
// ($rc_monthly) and the one-time Lifetime purchase ($rc_lifetime).

export const purchasesAvailable = () => Capacitor.getPlatform() === "android" && !!REVENUECAT_ANDROID_KEY;

export interface Plans {
  premium: PurchasesPackage | null;
  lifetime: PurchasesPackage | null;
}

export interface SyncedPlan {
  plan: string;
  hasAccess: boolean;
}

let configuredFor: string | null = null;

/** RevenueCat knows each member by their account id, so purchases follow the account, not the phone. */
async function connect(userId: string) {
  if (configuredFor === userId) return;
  const { isConfigured } = await Purchases.isConfigured();
  if (!isConfigured) await Purchases.configure({ apiKey: REVENUECAT_ANDROID_KEY, appUserID: userId });
  else await Purchases.logIn({ appUserID: userId });
  configuredFor = userId;
}

export async function disconnectPurchases() {
  if (!configuredFor) return;
  configuredFor = null;
  try {
    await Purchases.logOut();
  } catch {
    // Already anonymous.
  }
}

export async function loadPlans(userId: string): Promise<Plans> {
  await connect(userId);
  const { current } = await Purchases.getOfferings();
  return {
    premium: current?.monthly ?? null,
    lifetime: current?.lifetime ?? null,
  };
}

/** Asks our server to bring the member's plan in line with what they own. Only the server decides. */
export function syncPurchases() {
  return api<SyncedPlan>("/api/mobile/purchase/sync", { method: "POST" });
}

/** Opens Google Play's purchase sheet. Returns false if the member backed out. */
export async function buy(userId: string, pkg: PurchasesPackage): Promise<boolean> {
  await connect(userId);
  try {
    await Purchases.purchasePackage({ aPackage: pkg });
    return true;
  } catch (err) {
    if ((err as { code?: string }).code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return false;
    throw err;
  }
}

/** Finds purchases made earlier with this Google account (new phone, reinstall). */
export async function restore(userId: string) {
  await connect(userId);
  await Purchases.restorePurchases();
}

export const MANAGE_SUBSCRIPTIONS_URL = "https://play.google.com/store/account/subscriptions";
