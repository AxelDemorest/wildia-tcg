-- admin_set_farm_palier is security invoker in 20261222210000, so the service role cannot
-- call private helpers. Run it as definer, still executable by the service role only.

create or replace function public.admin_set_farm_palier(
  p_id smallint,
  p_threshold integer,
  p_factor numeric,
  p_name_fr text,
  p_name_en text,
  p_author_id uuid,
  p_restored_from bigint default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.farm_paliers%rowtype;
  v_name_fr text := btrim(p_name_fr);
  v_name_en text := btrim(p_name_en);
  v_changes integer := 0;
begin
  if p_threshold is null or p_threshold <= 0 or p_threshold <> trunc(p_threshold) then
    raise exception 'out_of_range';
  end if;
  if p_factor is null or p_factor < 0 or p_factor > 1 then
    raise exception 'out_of_range';
  end if;
  if p_factor <> round(p_factor, 2) then
    raise exception 'too_precise';
  end if;
  if v_name_fr is null or char_length(v_name_fr) < 1 or char_length(v_name_fr) > 40 then
    raise exception 'out_of_range';
  end if;
  if v_name_en is null or char_length(v_name_en) < 1 or char_length(v_name_en) > 40 then
    raise exception 'out_of_range';
  end if;

  select * into v_old
  from public.farm_paliers
  where id = p_id
  for update;

  if not found then
    raise exception 'unknown_palier';
  end if;

  perform 1 from public.farm_paliers order by id for update;

  update public.farm_paliers
  set
    threshold_coins_per_hour = p_threshold,
    factor = p_factor,
    name_fr = v_name_fr,
    name_en = v_name_en
  where id = p_id;

  if not private.farm_paliers_are_valid() then
    raise exception 'out_of_range';
  end if;

  if v_old.threshold_coins_per_hour is distinct from p_threshold then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'threshold_coins_per_hour',
      to_jsonb(v_old.threshold_coins_per_hour), to_jsonb(p_threshold),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  if v_old.factor is distinct from p_factor then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'factor',
      to_jsonb(trim_scale(v_old.factor)), to_jsonb(trim_scale(p_factor)),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  if v_old.name_fr is distinct from v_name_fr then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'name_fr',
      to_jsonb(v_old.name_fr), to_jsonb(v_name_fr),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  if v_old.name_en is distinct from v_name_en then
    insert into public.admin_setting_changes
      (scope, target, field, old_value, new_value, author_id, restored_from)
    values (
      'farm_palier', p_id::text, 'name_en',
      to_jsonb(v_old.name_en), to_jsonb(v_name_en),
      p_author_id, p_restored_from
    );
    v_changes := v_changes + 1;
  end if;

  perform private.clear_unheld_palier_tags();

  return v_changes;
end;
$$;

revoke execute on function public.admin_set_farm_palier(smallint, integer, numeric, text, text, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.admin_set_farm_palier(smallint, integer, numeric, text, text, uuid, bigint)
  to service_role;
