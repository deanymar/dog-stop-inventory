-- seed_qa_data.sql   [P7, Dec 13 2026]
-- WHAT:  Creates 100 fake QA orders in a known mix, so every dashboard card, alert status and drill-down has something to show.
-- TAGS:  orders QA-001..QA-100, suppliers "QA Supplier A-E", SKUs QA-SKU-01..08, sites qa-s1..qa-s3. Nothing else is touched.
-- UNDO:  run tests/qa-data/cleanup_qa_data.sql
-- BASELINES: 12 supplier+SKU pairs get a FIXED baseline (sku_baseline_overrides) of 10/12/14/16/18 days for suppliers A..E, so the
--        expected alert for every order is known in advance. 4 pairs have NO override: they test the "average of the last 3" rule.
-- DATES: relative to today (current_date), so the mix is the same whenever you run it. Grace days = app_settings.alert_grace_days (2).
-- SCENARIOS (count, expected alert on the dashboard / Slack):
--   ontime 12 none | late 12 arrived late | edge_ok_arr 2 none (lead = baseline+2) | edge_late_arr 1 arrived late (baseline+3)
--   edge_ok_tr 2 none (waiting = baseline+2) | edge_late_tr 1 in transit overdue (baseline+3) | notdue 11 none
--   overdue 10 in transit overdue | long 8 long overdue (more than 14 days past baseline+grace) | partial_ok 4 none
--   partial_over 6 partial overdue | closed 8 none (closed) | arr_closed 3 none (closed) | multi_ship 5 none (two deliveries, complete)
--   plus 15 orders on pairs with no override: 3 pairs x (3 history + 1 test) and 1 pair with only 2 history (no baseline, no alert).
-- Some "ontime" and "overdue" orders get a second line (a second SKU from the same supplier).
-- Also 60 usage events across the 3 QA sites.

do $$
declare
  today date := current_date;
  sup bigint[] := '{}'; sk bigint[] := '{}'; st bigint[] := '{}';
  pairs int[][] := array[[1,1],[1,2],[2,1],[2,3],[3,2],[3,4],[4,3],[4,5],[5,4],[5,6],[2,5],[3,7]];
  npairs int[][] := array[[1,7],[2,8],[4,8],[5,7]];
  codes text[] := array['ontime','late','edge_ok_arr','edge_late_arr','edge_ok_tr','edge_late_tr','notdue','overdue','long','partial_ok','partial_over','closed','arr_closed','multi_ship'];
  counts int[] := array[12,12,2,1,2,1,11,10,8,4,6,8,3,5];
  reasons text[] := array['Cancelled, no longer needed','Supplier could not ship','Duplicate order','Wrong item ordered'];
  seq int := 0; s int; i int; p int; b int; supi int; ski int; sku2 int;
  lead int; wait int; gap int; qty numeric; oid bigint; odate date; code text; two boolean;
  n int; h int; k int; hist_leads int[] := array[8,10,12];
  r record;
begin
  if exists (select 1 from public.orders where order_number like 'QA-%') then
    raise exception 'QA data already exists. Run cleanup_qa_data.sql first.';
  end if;

  -- sites, suppliers, SKUs
  for i in 1..3 loop
    insert into public.sites (name, site_code, is_active) values ('QA Site ' || i, 'qa-s' || i, true) returning site_id into oid;
    st := st || oid;
  end loop;
  for i in 1..5 loop
    insert into public.suppliers (name, is_active) values ('QA Supplier ' || chr(64 + i), true) returning supplier_id into oid;
    sup := sup || oid;
  end loop;
  for i in 1..8 loop
    insert into public.skus (sku_code, description, unit_of_measure, is_active) values ('QA-SKU-0' || i, 'QA test item ' || i, 'each', true) returning sku_id into oid;
    sk := sk || oid;
  end loop;

  -- fixed baselines for the 12 override pairs: 10, 12, 14, 16, 18 days for suppliers A..E
  for p in 1..12 loop
    insert into public.sku_baseline_overrides (sku_id, supplier_id, baseline_days)
    values (sk[pairs[p][2]], sup[pairs[p][1]], 8 + 2 * pairs[p][1]);
  end loop;

  -- scenario orders
  for s in 1..array_length(codes, 1) loop
    code := codes[s];
    for i in 1..counts[s] loop
      seq := seq + 1;
      p := ((seq - 1) % 12) + 1;
      supi := pairs[p][1]; ski := pairs[p][2]; b := 8 + 2 * supi;
      gap := 5 + (seq * 3) % 25;
      qty := 20 + (seq % 7) * 5;
      lead := null; wait := null;
      case code
        when 'ontime'        then lead := b + (i % 3) - 1;
        when 'late'          then lead := b + 4 + (i % 5);
        when 'edge_ok_arr'   then lead := b + 2;
        when 'edge_late_arr' then lead := b + 3;
        when 'edge_ok_tr'    then wait := b + 2;
        when 'edge_late_tr'  then wait := b + 3;
        when 'notdue'        then wait := b - 2 - (i % 4);
        when 'overdue'       then wait := b + 4 + (i % 8);
        when 'long'          then wait := b + 20 + 3 * i;
        when 'partial_ok'    then lead := b - 1; wait := b;
        when 'partial_over'  then lead := b - 1; wait := b + 6 + (i % 4);
        when 'closed'        then wait := b + 8;
        when 'arr_closed'    then lead := b + 6;
        when 'multi_ship'    then lead := b - 1; wait := b + 12;
      end case;
      odate := case when wait is not null then today - wait else today - (lead + gap) end;

      insert into public.orders (supplier_id, site_id, order_date, order_number, closed_at, close_reason_id)
      values (sup[supi], st[1 + seq % 3], odate, 'QA-' || lpad(seq::text, 3, '0'),
              case when code = 'closed' then now() - ((seq % 5) || ' days')::interval
                   when code = 'arr_closed' then now() - ((seq % 3) || ' days')::interval end,
              case when code = 'closed' then (select r.close_reason_id from public.close_reason_lkp r where r.reason_text = reasons[1 + i % 4])
                   when code = 'arr_closed' then (select r.close_reason_id from public.close_reason_lkp r where r.reason_text = 'Received, order complete') end)
      returning order_id into oid;

      insert into public.order_lines (order_id, sku_id, quantity_ordered, unit_price, unit_freight, unit_duty, unit_other)
      values (oid, sk[ski], qty, 3 + seq % 9, 0.5, 0, 0);

      two := code in ('ontime', 'overdue') and seq % 3 = 0;
      sku2 := null;
      if two then
        for k in 1..12 loop
          if pairs[k][1] = supi and pairs[k][2] <> ski then sku2 := pairs[k][2]; exit; end if;
        end loop;
        if sku2 is not null then
          insert into public.order_lines (order_id, sku_id, quantity_ordered, unit_price, unit_freight, unit_duty, unit_other)
          values (oid, sk[sku2], qty + 10, 4 + seq % 5, 0.5, 0, 0);
        end if;
      end if;

      -- deliveries
      if code = 'multi_ship' then
        insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received) values (oid, sk[ski], odate + (b - 1), qty / 2);
        insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received) values (oid, sk[ski], odate + (b + 10), qty / 2);
      elsif code = 'partial_ok' or code = 'partial_over' then
        insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received)
        values (oid, sk[ski], odate + lead, round(qty * case when code = 'partial_ok' then 0.5 else 0.6 end));
      elsif lead is not null then
        insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received) values (oid, sk[ski], odate + lead, qty);
        if sku2 is not null then
          insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received) values (oid, sk[sku2], odate + lead, qty + 10);
        end if;
      end if;
    end loop;
  end loop;

  -- pairs with no override: 3 history orders (leads 8, 10, 12 = baseline 10), then one test order. The last pair has only 2 history orders.
  for p in 1..4 loop
    supi := npairs[p][1]; ski := npairs[p][2];
    n := case when p = 4 then 2 else 3 end;
    for h in 1..n loop
      seq := seq + 1;
      odate := today - 150 + p * 3 + h * 12;
      insert into public.orders (supplier_id, site_id, order_date, order_number)
      values (sup[supi], st[1 + seq % 3], odate, 'QA-' || lpad(seq::text, 3, '0')) returning order_id into oid;
      insert into public.order_lines (order_id, sku_id, quantity_ordered, unit_price, unit_freight, unit_duty, unit_other) values (oid, sk[ski], 30, 5, 0.5, 0, 0);
      insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received) values (oid, sk[ski], odate + hist_leads[h], 30);
    end loop;
    seq := seq + 1;
    -- test order: p1 on time (lead 10), p2 arrived late (lead 15), p3 in transit 20 days (overdue), p4 in transit 40 days (no baseline, no alert)
    odate := today - case p when 1 then 40 when 2 then 45 when 3 then 20 else 40 end;
    insert into public.orders (supplier_id, site_id, order_date, order_number)
    values (sup[supi], st[1 + seq % 3], odate, 'QA-' || lpad(seq::text, 3, '0')) returning order_id into oid;
    insert into public.order_lines (order_id, sku_id, quantity_ordered, unit_price, unit_freight, unit_duty, unit_other) values (oid, sk[ski], 30, 5, 0.5, 0, 0);
    if p = 1 then insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received) values (oid, sk[ski], odate + 10, 30); end if;
    if p = 2 then insert into public.inventory_records (order_id, sku_id, arrival_date, quantity_received) values (oid, sk[ski], odate + 15, 30); end if;
  end loop;

  -- usage events: 60 across the QA sites and the first 4 SKUs (use and waste are negative, adjustment may be either)
  for i in 1..60 loop
    insert into public.usage_events (site_id, sku_id, event_type, quantity_change, note, created_at)
    values (st[1 + i % 3], sk[1 + i % 4],
            case when i % 10 = 0 then 'adjustment' when i % 7 = 0 then 'waste' else 'use' end,
            case when i % 10 = 0 then (case when i % 20 = 0 then -2 else 3 end) else -1 * (1 + i % 4) end,
            'QA usage ' || i, now() - ((i % 30) || ' days')::interval);
  end loop;

  raise notice 'QA data created: % orders in the plan', seq;
end $$;
