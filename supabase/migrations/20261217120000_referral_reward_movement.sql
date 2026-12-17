-- CYR-125 — the journal movement of a Parrainage reward.
-- Enum value must be committed before it can be referenced (separate migration):
-- 20261217130000_referral_rewards.sql writes it.

alter type public.currency_movement_type add value 'referral_reward';
