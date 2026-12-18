-- Sign-up welcome coins (two standard boosters at default 150 each; see docs/economy.md).

alter type public.currency_movement_type add value if not exists 'signup_bonus';