/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/_lib/credits.js — server-enforced credits + cost-safety, backed by
// the Postgres RPCs in supabase/migrations/20260711_gemini_veo_credits.sql.
// Never trust a client-sent credit balance — every check here re-reads
// from the DB via the service-role client.
import { getSupabase } from './supabase.js';

export const CREDIT_COSTS = { image: 1, video: 1 };

// Real $ cost estimates for the spend kill-switch — not the credit price
// shown to users. Update if Gemini/Veo pricing changes.
export const ESTIMATED_COST_USD = { image: 0.02, video: 0.35 };

export async function deductCredits(identity, type) {
  const amount = CREDIT_COSTS[type] ?? 1;
  const { data, error } = await getSupabase().rpc('deduct_identity_credits', {
    p_identity: identity,
    p_amount: amount,
  });
  if (error) throw error;
  return { success: !!data, amount };
}

export async function refundCredits(identity, amount) {
  const { error } = await getSupabase().rpc('add_identity_credits', {
    p_identity: identity,
    p_amount: amount,
  });
  if (error) throw error;
}

export async function reserveDailyBudget(identity, type) {
  const dailyCap  = parseInt(process.env.DAILY_FREE_GENERATIONS || '200');
  const maxSpend  = parseFloat(process.env.MAX_DAILY_GEMINI_SPEND_USD || '15');
  const estCost   = ESTIMATED_COST_USD[type] ?? 0.1;

  const { data, error } = await getSupabase().rpc('reserve_daily_budget', {
    p_identity: identity,
    p_est_cost: estCost,
    p_user_cap: dailyCap,
    p_max_spend: maxSpend,
  });
  if (error) throw error;
  return { result: data, estCost };
}

export async function releaseDailyBudget(identity, estCost) {
  const { error } = await getSupabase().rpc('release_daily_budget', {
    p_identity: identity,
    p_est_cost: estCost,
  });
  if (error) throw error;
}
