import type { SupabaseClient } from "@supabase/supabase-js";
import { toNumber } from "@/lib/format";

// ── Types the admin panel works with ─────────────────────────────────────────

export interface AdminOverview {
  users: number;
  pending_deposits: number;
  pending_withdrawals: number;
  active_investments: number;
  total_balance: number | string;
  total_deposited: number | string;
  total_withdrawn: number | string;
  total_invested: number | string;
}

export interface AdminUserRow {
  id: string;
  member_no: number | string | null;
  display_name: string | null;
  email: string | null;
  mobile: string | null;
  referral_code: string;
  created_at: string;
  balance: number | string;
  invested: number | string;
  reserved: number | string;
  referrals: number | string;
}

export type RequestStatus = "pending" | "approved" | "rejected" | "paid";

interface EmbeddedProfile {
  display_name: string | null;
  email: string | null;
  member_no: number | string | null;
}

export interface AdminDepositRow {
  id: string;
  user_id: string;
  amount: number | string;
  asset: string;
  network: string;
  tx_hash: string | null;
  status: RequestStatus;
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  destination_type: string | null;
  destination_value: string | null;
  member_no: number | string | null;
  user_name: string | null;
  user_email: string | null;
}

export interface AdminWithdrawalRow {
  id: string;
  user_id: string;
  amount: number | string;
  method: string;
  destination: string;
  status: RequestStatus;
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  member_no: number | string | null;
  user_name: string | null;
  user_email: string | null;
}

export interface AdminInvestmentRow {
  id: string;
  user_id: string;
  plan_id: string | null;
  status: string;
  price_paid: number | string | null;
  daily_return: number | string | null;
  duration_days: number | string | null;
  days_credited: number | string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  member_no: number | string | null;
  user_name: string | null;
  plan_name: string | null;
}

export interface AdminPlanRow {
  id: string;
  slug: string | null;
  name: string;
  description: string | null;
  price: number | string | null;
  daily_return: number | string | null;
  duration_days: number | string | null;
  currency: string | null;
  sort_order: number | string | null;
  is_published: boolean;
}

export interface AdminLedgerRow {
  id: string;
  kind: string;
  amount: number | string;
  currency: string;
  status: string;
  note: string | null;
  created_at: string;
}

export interface AdminDepositMethodRow {
  id: string;
  label: string;
  asset: string;
  network: string;
  address: string;
  instructions: string | null;
  min_amount: number | string;
  max_amount: number | string | null;
  is_active: boolean;
  sort_order: number | string;
  created_at: string;
  method_type: "crypto" | "binance";
  binance_id: string | null;
  binance_email: string | null;
}

export interface AdminRosterRow {
  user_id: string;
  email: string | null;
  display_name: string | null;
  member_no: number | string | null;
  added_at: string;
}

// ── Fetchers ─────────────────────────────────────────────────────────────────

export async function fetchAdminOverview(supabase: SupabaseClient): Promise<AdminOverview> {
  const { data, error } = await supabase.rpc("admin_overview");
  if (error) throw error;
  return data as AdminOverview;
}

export async function fetchAdminUsers(supabase: SupabaseClient): Promise<AdminUserRow[]> {
  const { data, error } = await supabase.rpc("admin_user_list");
  if (error) throw error;
  return (data ?? []) as AdminUserRow[];
}

function normalizeRequest<T extends { profiles?: EmbeddedProfile | null }>(row: T) {
  return {
    member_no: row.profiles?.member_no ?? null,
    user_name: row.profiles?.display_name ?? null,
    user_email: row.profiles?.email ?? null,
  };
}

export async function fetchAdminDeposits(supabase: SupabaseClient): Promise<AdminDepositRow[]> {
  const { data, error } = await supabase
    .from("deposit_requests")
    .select(
      "id, user_id, amount, asset, network, tx_hash, status, admin_note, reviewed_at, created_at, destination_type, destination_value, profiles(display_name, email, member_no)"
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return ((data ?? []) as unknown as (Omit<AdminDepositRow, "member_no" | "user_name" | "user_email"> & {
    profiles?: EmbeddedProfile | null;
  })[]).map((row) => ({
    id: row.id,
    user_id: row.user_id,
    amount: row.amount,
    asset: row.asset,
    network: row.network,
    tx_hash: row.tx_hash,
    status: row.status,
    admin_note: row.admin_note,
    reviewed_at: row.reviewed_at,
    created_at: row.created_at,
    destination_type: row.destination_type,
    destination_value: row.destination_value,
    ...normalizeRequest(row),
  }));
}

export async function fetchAdminWithdrawals(
  supabase: SupabaseClient
): Promise<AdminWithdrawalRow[]> {
  const { data, error } = await supabase
    .from("withdrawal_requests")
    .select(
      "id, user_id, amount, method, destination, status, admin_note, reviewed_at, created_at, profiles(display_name, email, member_no)"
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return ((data ?? []) as unknown as (Omit<AdminWithdrawalRow, "member_no" | "user_name" | "user_email"> & {
    profiles?: EmbeddedProfile | null;
  })[]).map((row) => ({
    id: row.id,
    user_id: row.user_id,
    amount: row.amount,
    method: row.method,
    destination: row.destination,
    status: row.status,
    admin_note: row.admin_note,
    reviewed_at: row.reviewed_at,
    created_at: row.created_at,
    ...normalizeRequest(row),
  }));
}

export async function fetchAdminInvestments(
  supabase: SupabaseClient
): Promise<AdminInvestmentRow[]> {
  const { data, error } = await supabase
    .from("user_investments")
    .select(
      "id, user_id, plan_id, status, price_paid, daily_return, duration_days, days_credited, starts_at, ends_at, created_at, profiles(display_name, email, member_no), plans(name)"
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return ((data ?? []) as unknown as (Omit<AdminInvestmentRow, "member_no" | "user_name" | "plan_name"> & {
    profiles?: EmbeddedProfile | null;
    plans?: { name: string | null } | null;
  })[]).map((row) => ({
    id: row.id,
    user_id: row.user_id,
    plan_id: row.plan_id,
    status: row.status,
    price_paid: row.price_paid,
    daily_return: row.daily_return,
    duration_days: row.duration_days,
    days_credited: row.days_credited,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    created_at: row.created_at,
    member_no: row.profiles?.member_no ?? null,
    user_name: row.profiles?.display_name ?? null,
    plan_name: row.plans?.name ?? null,
  }));
}

export async function fetchAdminPlans(supabase: SupabaseClient): Promise<AdminPlanRow[]> {
  const { data, error } = await supabase
    .from("plans")
    .select("id, slug, name, description, price, daily_return, duration_days, currency, sort_order, is_published")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as AdminPlanRow[];
}

export async function fetchAdminLedger(
  supabase: SupabaseClient,
  userId: string,
  limit = 12
): Promise<AdminLedgerRow[]> {
  const { data, error } = await supabase
    .from("ledger_entries")
    .select("id, kind, amount, currency, status, note, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as AdminLedgerRow[];
}

// ── Actions (all validated again inside the database) ────────────────────────

export async function adminReviewDeposit(
  supabase: SupabaseClient,
  requestId: string,
  approve: boolean,
  note?: string
): Promise<string> {
  const { data, error } = await supabase.rpc("admin_review_deposit", {
    p_request_id: requestId,
    p_approve: approve,
    p_note: note?.trim() || null,
  });
  if (error) throw error;
  return String(data);
}

export async function adminReviewWithdrawal(
  supabase: SupabaseClient,
  requestId: string,
  action: "approve" | "reject" | "paid",
  note?: string
): Promise<string> {
  const { data, error } = await supabase.rpc("admin_review_withdrawal", {
    p_request_id: requestId,
    p_action: action,
    p_note: note?.trim() || null,
  });
  if (error) throw error;
  return String(data);
}

export async function adminAdjustBalance(
  supabase: SupabaseClient,
  userId: string,
  amount: number,
  note?: string
): Promise<number> {
  const { data, error } = await supabase.rpc("admin_adjust_balance", {
    p_user_id: userId,
    p_amount: amount,
    p_note: note?.trim() || null,
  });
  if (error) throw error;
  return toNumber(data as number | string);
}

export async function adminSetPlan(
  supabase: SupabaseClient,
  plan: { id: string; price: number; dailyReturn: number; durationDays: number; published: boolean }
): Promise<void> {
  const { error } = await supabase.rpc("admin_set_plan", {
    p_plan_id: plan.id,
    p_price: plan.price,
    p_daily_return: plan.dailyReturn,
    p_duration_days: plan.durationDays,
    p_is_published: plan.published,
  });
  if (error) throw error;
}

export async function fetchAdminRoster(supabase: SupabaseClient): Promise<AdminRosterRow[]> {
  const { data, error } = await supabase.rpc("admin_list_admins");
  if (error) throw error;
  return (data ?? []) as AdminRosterRow[];
}

export async function adminAddAdmin(supabase: SupabaseClient, email: string): Promise<void> {
  const { error } = await supabase.rpc("admin_add_admin", { p_email: email.trim() });
  if (error) throw error;
}

export async function adminRemoveAdmin(supabase: SupabaseClient, userId: string): Promise<void> {
  const { error } = await supabase.rpc("admin_remove_admin", { p_user_id: userId });
  if (error) throw error;
}

// ── Rewards and platform settings (migration 016) ───────────────────────────

export interface AdminRewardRow {
  id: string;
  name: string;
  description: string | null;
  amount: number | string;
  link: string | null;
  is_active: boolean;
  sort_order: number | string;
  created_at: string;
}

export interface RewardInput {
  name: string;
  description: string | null;
  amount: number;
  link: string | null;
  isActive: boolean;
  sortOrder: number;
}

export async function fetchAllRewards(supabase: SupabaseClient): Promise<AdminRewardRow[]> {
  const { data, error } = await supabase
    .from("rewards")
    .select("id, name, description, amount, link, is_active, sort_order, created_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as AdminRewardRow[];
}

function rewardPayload(input: RewardInput) {
  return {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    amount: input.amount,
    link: input.link?.trim() || null,
    is_active: input.isActive,
    sort_order: input.sortOrder,
    updated_at: new Date().toISOString(),
  };
}

export async function createReward(
  supabase: SupabaseClient,
  input: RewardInput
): Promise<void> {
  const { error } = await supabase.from("rewards").insert(rewardPayload(input));
  if (error) throw error;
}

export async function updateReward(
  supabase: SupabaseClient,
  id: string,
  input: RewardInput
): Promise<void> {
  const { error } = await supabase.from("rewards").update(rewardPayload(input)).eq("id", id);
  if (error) throw error;
}

export async function deleteReward(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.from("rewards").delete().eq("id", id);
  if (error) throw error;
}

export interface AdGateSettingsRow {
  adUrl: string;
  seconds: string;
}

export async function fetchAdGateSettings(
  supabase: SupabaseClient
): Promise<AdGateSettingsRow> {
  const { data, error } = await supabase
    .from("platform_settings")
    .select("key, value")
    .in("key", ["ad_gate_url", "ad_gate_seconds"]);
  if (error) throw error;
  const map = Object.fromEntries((data ?? []).map((row) => [row.key, row.value]));
  return { adUrl: map.ad_gate_url ?? "", seconds: map.ad_gate_seconds ?? "10" };
}

export async function saveAdGateSettings(
  supabase: SupabaseClient,
  input: { adUrl: string; seconds: number }
): Promise<void> {
  const now = new Date().toISOString();
  const rows = [
    { key: "ad_gate_url", value: input.adUrl.trim(), updated_at: now },
    { key: "ad_gate_seconds", value: String(input.seconds), updated_at: now },
  ];
  const { error } = await supabase.from("platform_settings").upsert(rows, { onConflict: "key" });
  if (error) throw error;
}

// ── Deposit methods (configuration, protected by admin RLS) ─────────────────

export async function fetchAllDepositMethods(
  supabase: SupabaseClient
): Promise<AdminDepositMethodRow[]> {
  const { data, error } = await supabase
    .from("deposit_methods")
    .select(
      "id, label, asset, network, address, instructions, min_amount, max_amount, is_active, sort_order, created_at, method_type, binance_id, binance_email"
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as AdminDepositMethodRow[];
}

export interface DepositMethodInput {
  label: string;
  asset: string;
  network: string;
  address: string;
  instructions: string | null;
  minAmount: number;
  maxAmount: number | null;
  isActive: boolean;
  sortOrder: number;
  methodType: "crypto" | "binance";
  binanceId: string | null;
  binanceEmail: string | null;
}

function methodPayload(input: DepositMethodInput) {
  return {
    label: input.label.trim(),
    asset: input.asset.trim(),
    network: input.network.trim(),
    address: input.address.trim(),
    instructions: input.instructions?.trim() || null,
    min_amount: input.minAmount,
    max_amount: input.maxAmount,
    is_active: input.isActive,
    sort_order: input.sortOrder,
    method_type: input.methodType,
    binance_id: input.binanceId?.trim() || null,
    binance_email: input.binanceEmail?.trim() || null,
  };
}

export async function createDepositMethod(
  supabase: SupabaseClient,
  input: DepositMethodInput
): Promise<void> {
  const { error } = await supabase.from("deposit_methods").insert(methodPayload(input));
  if (error) throw error;
}

export async function updateDepositMethod(
  supabase: SupabaseClient,
  id: string,
  input: DepositMethodInput
): Promise<void> {
  const { error } = await supabase
    .from("deposit_methods")
    .update({ ...methodPayload(input), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteDepositMethod(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase.from("deposit_methods").delete().eq("id", id);
  if (error) throw error;
}
