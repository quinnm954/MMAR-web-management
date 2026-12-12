-- 1. Role helpers: keep every policy that calls them off anon, then revoke anon execute.
CREATE POLICY "Public can view published tiktok videos" ON public.tiktok_videos FOR SELECT TO anon USING (is_published = true);
CREATE POLICY "Public can view active plans" ON public.membership_plans FOR SELECT TO anon USING (is_active = true);
ALTER POLICY "Admins delete ACH" ON public.ach_authorizations TO authenticated;
ALTER POLICY "Admins manage ACH" ON public.ach_authorizations TO authenticated;
ALTER POLICY "Customers view own ACH" ON public.ach_authorizations TO authenticated;
ALTER POLICY "Admins view ai usage" ON public.ai_usage_log TO authenticated;
ALTER POLICY "Admins delete appts" ON public.appointments TO authenticated;
ALTER POLICY "Customers update own appts" ON public.appointments TO authenticated;
ALTER POLICY "Customers view own appts" ON public.appointments TO authenticated;
ALTER POLICY "Technicians update assigned appts" ON public.appointments TO authenticated;
ALTER POLICY "Technicians view assigned appts" ON public.appointments TO authenticated;
ALTER POLICY "Admins and managers view audit logs" ON public.audit_logs TO authenticated;
ALTER POLICY "Admins can delete comments" ON public.blog_comments TO authenticated;
ALTER POLICY "Admins can update comments" ON public.blog_comments TO authenticated;
ALTER POLICY "Admins can view all comments" ON public.blog_comments TO authenticated;
ALTER POLICY "Admins manage booking requests" ON public.booking_requests TO authenticated;
ALTER POLICY "Admins manage call logs" ON public.call_logs TO authenticated;
ALTER POLICY "Admins manage catalog" ON public.catalog_items TO authenticated;
ALTER POLICY "Staff view catalog" ON public.catalog_items TO authenticated;
ALTER POLICY "Admins manage checklist template items" ON public.checklist_template_items TO authenticated;
ALTER POLICY "Staff view checklist template items" ON public.checklist_template_items TO authenticated;
ALTER POLICY "Admins manage checklist templates" ON public.checklist_templates TO authenticated;
ALTER POLICY "Staff view checklist templates" ON public.checklist_templates TO authenticated;
ALTER POLICY "Admins manage customer shares" ON public.customer_shares TO authenticated;
ALTER POLICY "Staff can view all device tokens" ON public.device_tokens TO authenticated;
ALTER POLICY "Admins manage drafts" ON public.email_drafts TO authenticated;
ALTER POLICY "Admins manage employee pay defaults" ON public.employee_pay_defaults TO authenticated;
ALTER POLICY "Managers view employee pay defaults" ON public.employee_pay_defaults TO authenticated;
ALTER POLICY "Admins manage shifts" ON public.employee_shifts TO authenticated;
ALTER POLICY "Staff manage own shifts" ON public.employee_shifts TO authenticated;
ALTER POLICY "Admins manage employees" ON public.employees TO authenticated;
ALTER POLICY "Managers view employees" ON public.employees TO authenticated;
ALTER POLICY "Admins view decision logs" ON public.estimate_decision_logs TO authenticated;
ALTER POLICY "Admins manage estimates" ON public.estimates TO authenticated;
ALTER POLICY "Customers view own estimates" ON public.estimates TO authenticated;
ALTER POLICY "Admins can delete financing contracts" ON public.financing_contracts TO authenticated;
ALTER POLICY "Admins can update financing contracts" ON public.financing_contracts TO authenticated;
ALTER POLICY "Admins can view all financing contracts" ON public.financing_contracts TO authenticated;
ALTER POLICY "Customers view own financing contracts" ON public.financing_contracts TO authenticated;
ALTER POLICY "Admins manage inbound messages" ON public.inbound_messages TO authenticated;
ALTER POLICY "Admins manage inspection items" ON public.inspection_items TO authenticated;
ALTER POLICY "Customers view own inspection items" ON public.inspection_items TO authenticated;
ALTER POLICY "Technicians manage assigned inspection items" ON public.inspection_items TO authenticated;
ALTER POLICY "Technicians update assigned-appt inspection items" ON public.inspection_items TO authenticated;
ALTER POLICY "Technicians view assigned-appt inspection items" ON public.inspection_items TO authenticated;
ALTER POLICY "Admins manage inspections" ON public.inspections TO authenticated;
ALTER POLICY "Customers view own inspections" ON public.inspections TO authenticated;
ALTER POLICY "Technicians manage own inspections" ON public.inspections TO authenticated;
ALTER POLICY "Technicians update assigned-appt inspections" ON public.inspections TO authenticated;
ALTER POLICY "Technicians view assigned-appt inspections" ON public.inspections TO authenticated;
ALTER POLICY "Admins manage invoices" ON public.invoices TO authenticated;
ALTER POLICY "Customers view own invoices" ON public.invoices TO authenticated;
ALTER POLICY "Admins manage labor rates" ON public.labor_rates TO authenticated;
ALTER POLICY "Staff view labor rates" ON public.labor_rates TO authenticated;
ALTER POLICY "Admins manage plans" ON public.membership_plans TO authenticated;
ALTER POLICY "Plans are publicly viewable" ON public.membership_plans TO authenticated;
ALTER POLICY "Admins delete memberships" ON public.memberships TO authenticated;
ALTER POLICY "Customers update own memberships limited" ON public.memberships TO authenticated;
ALTER POLICY "Customers view own memberships" ON public.memberships TO authenticated;
ALTER POLICY "Staff view mileage tokens" ON public.mileage_update_tokens TO authenticated;
ALTER POLICY "Staff can view all notification preferences" ON public.notification_preferences TO authenticated;
ALTER POLICY "Admins manage phone settings" ON public.phone_settings TO authenticated;
ALTER POLICY "Staff manage ro attachments" ON public.ro_attachments TO authenticated;
ALTER POLICY "Admins manage service checklist items" ON public.service_checklist_items TO authenticated;
ALTER POLICY "Technicians update assigned checklist items" ON public.service_checklist_items TO authenticated;
ALTER POLICY "Technicians view assigned checklist items" ON public.service_checklist_items TO authenticated;
ALTER POLICY "Admins manage service checklists" ON public.service_checklists TO authenticated;
ALTER POLICY "Technicians update assigned checklists" ON public.service_checklists TO authenticated;
ALTER POLICY "Technicians view assigned checklists" ON public.service_checklists TO authenticated;
ALTER POLICY "Admins manage recs" ON public.service_recommendations TO authenticated;
ALTER POLICY "Customers view own recs" ON public.service_recommendations TO authenticated;
ALTER POLICY "Admins manage service" ON public.service_records TO authenticated;
ALTER POLICY "Customers view own service" ON public.service_records TO authenticated;
ALTER POLICY "Technicians log service for assigned appts" ON public.service_records TO authenticated;
ALTER POLICY "Technicians view assigned service records" ON public.service_records TO authenticated;
ALTER POLICY "Admins manage reminders sent" ON public.service_reminders_sent TO authenticated;
ALTER POLICY "Admins manage shop settings" ON public.shop_settings TO authenticated;
ALTER POLICY "Staff view shop settings" ON public.shop_settings TO authenticated;
ALTER POLICY "Admins manage sms messages" ON public.sms_messages TO authenticated;
ALTER POLICY "Admins manage sms threads" ON public.sms_threads TO authenticated;
ALTER POLICY "Anyone can view published tiktok videos" ON public.tiktok_videos TO authenticated;
ALTER POLICY "Admins manage time entries" ON public.time_entries TO authenticated;
ALTER POLICY "Technicians manage own time entries" ON public.time_entries TO authenticated;
ALTER POLICY "Admins manage tracking settings" ON public.tracking_settings TO authenticated;
ALTER POLICY "Customers insert own mileage logs" ON public.vehicle_mileage_logs TO authenticated;
ALTER POLICY "Customers view own mileage logs" ON public.vehicle_mileage_logs TO authenticated;
ALTER POLICY "Staff manage mileage logs" ON public.vehicle_mileage_logs TO authenticated;
ALTER POLICY "Admins manage vehicle parts catalog" ON public.vehicle_parts_catalog TO authenticated;
ALTER POLICY "Admins delete vehicles" ON public.vehicles TO authenticated;
ALTER POLICY "Customers insert own vehicles" ON public.vehicles TO authenticated;
ALTER POLICY "Customers update own vehicles" ON public.vehicles TO authenticated;
ALTER POLICY "Customers view own vehicles" ON public.vehicles TO authenticated;
ALTER POLICY "Admins can delete signatures" ON storage.objects TO authenticated;
ALTER POLICY "Admins delete inspection photos" ON storage.objects TO authenticated;
ALTER POLICY "Staff delete ro-attachments" ON storage.objects TO authenticated;
ALTER POLICY "Staff read inspection photos" ON storage.objects TO authenticated;
ALTER POLICY "Staff read ro-attachments" ON storage.objects TO authenticated;
ALTER POLICY "Staff update ro-attachments" ON storage.objects TO authenticated;
ALTER POLICY "Staff upload inspection photos" ON storage.objects TO authenticated;
ALTER POLICY "Staff upload ro-attachments" ON storage.objects TO authenticated;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_office_staff(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_office_staff(uuid) TO authenticated, service_role;

-- 2. Blog comments cannot be self-approved.
DO $$
DECLARE c text;
BEGIN
  SELECT with_check INTO c FROM pg_policies WHERE schemaname='public' AND tablename='blog_comments' AND policyname='Anyone can post comments';
  IF c IS NULL THEN RAISE EXCEPTION 'comment insert policy missing'; END IF;
  EXECUTE format('ALTER POLICY "Anyone can post comments" ON public.blog_comments WITH CHECK ((%s) AND (is_approved = false))', c);
END $$;

-- 3. Memberships: customers start pending/unpaid and may only attach their own bank authorization.
DROP POLICY "Customers create own memberships" ON public.memberships;
CREATE POLICY "Customers create own memberships" ON public.memberships FOR INSERT TO authenticated
WITH CHECK (
  customer_id = auth.uid()
  AND status = 'pending'
  AND deposit_paid = false
  AND deposit_paid_at IS NULL
  AND stripe_customer_id IS NULL
  AND stripe_subscription_id IS NULL
  AND current_period_end IS NULL
  AND oil_changes_used = 0
  AND (ach_authorization_id IS NULL OR EXISTS (
    SELECT 1 FROM public.ach_authorizations a WHERE a.id = ach_authorization_id AND a.customer_id = auth.uid()))
);

DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.guard_membership_customer_update()'::regprocedure);
  d := replace(d, 'public.is_staff(auth.uid())', 'public.is_office_staff(auth.uid())');
  d := regexp_replace(d, 'IF NEW\.status\s+IS DISTINCT FROM OLD\.status',
    'IF NEW.ach_authorization_id IS DISTINCT FROM OLD.ach_authorization_id OR NEW.oil_changes_used IS DISTINCT FROM OLD.oil_changes_used OR NEW.status IS DISTINCT FROM OLD.status');
  IF position('is_office_staff' in d) = 0 OR position('NEW.ach_authorization_id' in d) = 0 THEN RAISE EXCEPTION 'membership guard patch failed'; END IF;
  EXECUTE d;
END $$;

-- 4. Employees: deactivation ends staff access; only the owner changes their own pay or link.
CREATE OR REPLACE FUNCTION public.revoke_roles_for_inactive_employee()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.is_active = false AND NEW.user_id IS NOT NULL THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.user_id
      AND role IN ('admin','manager','service_advisor','technician','parts');
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.revoke_roles_for_inactive_employee() FROM public, anon, authenticated;
CREATE TRIGGER trg_revoke_roles_for_inactive_employee AFTER INSERT OR UPDATE OF is_active, user_id ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.revoke_roles_for_inactive_employee();

CREATE OR REPLACE FUNCTION public.guard_employee_self_pay()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role = 'owner') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id = _uid THEN RAISE EXCEPTION 'Only the owner can link your own employee record'; END IF;
  ELSIF (NEW.user_id = _uid OR OLD.user_id = _uid) AND (
       NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.hourly_rate IS DISTINCT FROM OLD.hourly_rate
    OR NEW.salary_amount IS DISTINCT FROM OLD.salary_amount
    OR NEW.pay_basis IS DISTINCT FROM OLD.pay_basis) THEN
    RAISE EXCEPTION 'Only the owner can change your own pay or employee link';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_employee_self_pay() FROM public, anon, authenticated;
CREATE TRIGGER trg_guard_employee_self_pay BEFORE INSERT OR UPDATE ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.guard_employee_self_pay();

-- 5. Technicians complete jobs only through tech_finish_job.
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.guard_appointment_customer_update()'::regprocedure);
  d := replace(d, 'IF auth.uid() IS NULL OR public.is_staff(auth.uid()) THEN',
    'IF auth.uid() IS NOT NULL AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status = ''completed''
     AND NOT public.is_office_staff(auth.uid()) AND public.has_role(auth.uid(), ''technician'')
     AND COALESCE(current_setting(''app.tech_finish'', true), ''0'') <> ''1'' THEN
    RAISE EXCEPTION ''Use Finish Job to complete this job'';
  END IF;
  IF auth.uid() IS NULL OR public.is_staff(auth.uid()) THEN');
  IF position('app.tech_finish' in d) = 0 THEN RAISE EXCEPTION 'appointment guard patch failed'; END IF;
  EXECUTE d;

  d := pg_get_functiondef('public.tech_finish_job(uuid,integer,text)'::regprocedure);
  d := replace(d, 'UPDATE public.appointments SET status = ''completed'',',
    'PERFORM set_config(''app.tech_finish'', ''1'', true);
  UPDATE public.appointments SET status = ''completed'',');
  d := replace(d, 'IF _mileage IS NOT NULL AND _mileage > 0',
    'PERFORM set_config(''app.tech_finish'', ''0'', true);
  IF _mileage IS NOT NULL AND _mileage > 0');
  IF position('''app.tech_finish'', ''1''' in d) = 0 OR position('''app.tech_finish'', ''0''' in d) = 0 THEN RAISE EXCEPTION 'finish job patch failed'; END IF;
  EXECUTE d;

  -- 6. Recommendations only for the caller's assigned work.
  d := pg_get_functiondef('public.recommend_checklist_item(uuid,numeric,numeric,text)'::regprocedure);
  d := replace(d, 'IF NOT FOUND THEN RAISE EXCEPTION ''Checklist not found''; END IF;',
    'IF NOT FOUND THEN RAISE EXCEPTION ''Checklist not found''; END IF;
  IF NOT has_role(auth.uid(), ''admin'') AND NOT (
       v_cl.assigned_technician_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.appointments a WHERE a.id = v_cl.appointment_id AND a.assigned_technician_id = auth.uid())
  ) THEN
    RAISE EXCEPTION ''Not authorized'';
  END IF;');
  IF position('v_cl.assigned_technician_id = auth.uid()' in d) = 0 THEN RAISE EXCEPTION 'recommend patch failed'; END IF;
  EXECUTE d;

  -- 7. Agreements link only through the office-linked account, never an email claim.
  d := pg_get_functiondef('public.my_tech_agreement()'::regprocedure);
  d := replace(d, 'WHERE user_id=_uid OR (email IS NOT NULL AND lower(email)=lower(_email))', 'WHERE user_id=_uid');
  d := replace(d, ' OR (tech_email IS NOT NULL AND lower(tech_email)=lower(_email))', '');
  IF position('lower(' in d) > 0 THEN RAISE EXCEPTION 'agreement patch failed'; END IF;
  EXECUTE d;
END $$;
REVOKE EXECUTE ON FUNCTION public.recommend_checklist_item(uuid,numeric,numeric,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.recommend_checklist_item(uuid,numeric,numeric,text) TO authenticated, service_role;

-- 8. Scheduled reminder jobs authenticate with the private dispatch token.
DO $$
DECLARE j record;
BEGIN
  FOR j IN SELECT jobid, jobname FROM cron.job WHERE jobname IN ('send-service-reminders-hourly','mmar-care-appointment-reminders','send-mileage-update-requests-weekly') LOOP
    PERFORM cron.alter_job(j.jobid, command := format(
      'SELECT net.http_post(url := %L, headers := public.internal_dispatch_headers(), body := ''{}''::jsonb);',
      'https://owgpxujfytskdfmrhjgk.supabase.co/functions/v1/' || CASE j.jobname
        WHEN 'send-service-reminders-hourly' THEN 'send-service-reminders'
        WHEN 'mmar-care-appointment-reminders' THEN 'send-appointment-reminders'
        ELSE 'send-mileage-update-requests' END));
  END LOOP;
END $$;
