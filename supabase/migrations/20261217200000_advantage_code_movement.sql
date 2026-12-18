-- The journal movement of a Code avantage.
-- Enum value must be committed before it can be referenced (separate migration):
-- 20261217210000_advantage_codes.sql writes it.

alter type public.currency_movement_type add value 'advantage_code';
