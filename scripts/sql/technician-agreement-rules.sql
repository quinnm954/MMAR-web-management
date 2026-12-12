-- Rollback-only contract rules check: the inner block deliberately rolls back all sample rows.
DO $test$
DECLARE r public.technician_agreements; sig text := 'data:image/png;base64,' || repeat('a',160); initials jsonb;
BEGIN
  BEGIN
    INSERT INTO public.technician_agreements(tech_name,payment_method,payment_handle,payment_day,pay_period)
    VALUES ('Rollback-only contract rule test','Cash App','$test','Friday','Previous Monday through Sunday') RETURNING * INTO r;
    IF r.hourly_rate <> 50 OR r.agreement_version <> 3 THEN RAISE EXCEPTION 'New contract rate/version failed'; END IF;
    IF r.agreement_snapshot->'compensation'->>'frequency' <> 'weekly'
      OR r.agreement_snapshot->'compensation'->>'withholdingAllowed' <> 'false'
      OR r.agreement_snapshot->'compensation'->>'basis' <> 'assigned_job_approved_labor_hours' THEN
      RAISE EXCEPTION 'Payment policy failed';
    END IF;
    BEGIN
      UPDATE public.technician_agreements SET hourly_rate=40 WHERE id=r.id;
      RAISE EXCEPTION 'Invalid rate was accepted';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Current contractor agreements use $50%' THEN RAISE; END IF;
    END;
    BEGIN
      UPDATE public.technician_agreements SET payment_day=NULL,company_signature=sig,company_signer_name='Test',company_signed_at=now() WHERE id=r.id;
      RAISE EXCEPTION 'Incomplete schedule was accepted';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Complete the weekly payment method%' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.sign_technician_agreement_versioned(r.token,'Test',sig,'{}','test','{}');
      RAISE EXCEPTION 'Stale terms were accepted';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Agreement terms changed.%' THEN RAISE; END IF;
    END;
    SELECT jsonb_object_agg(key,'TT') INTO initials FROM jsonb_object_keys(r.agreement_snapshot->'initialLabels') key;
    BEGIN
      PERFORM public.sign_technician_agreement_versioned(r.token,'Test',sig,'{}','test',public.technician_agreement_signing_terms(r));
      RAISE EXCEPTION 'Missing initials were accepted';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Initial every required section%' THEN RAISE; END IF;
    END;
    PERFORM public.sign_technician_agreement_versioned(r.token,'Test',sig,initials,'test',public.technician_agreement_signing_terms(r));
    BEGIN
      UPDATE public.technician_agreements SET payment_day='Monday' WHERE id=r.id;
      RAISE EXCEPTION 'Signed terms were editable';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Signed agreement terms cannot be changed%' THEN RAISE; END IF;
    END;
    BEGIN
      DELETE FROM public.technician_agreements WHERE id=r.id;
      RAISE EXCEPTION 'Signed record was deleted';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'Signed agreements are retained%' THEN RAISE; END IF;
    END;
    RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='contract checks passed; rollback samples';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'All contract database checks passed; sample data rolled back'; END;
END $test$;
