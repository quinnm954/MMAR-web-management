-- Rollback-only regression check. Requires a temporary verified test account id.
-- Set test.technician_user_id to a temporary verified account before running; all changes roll back.
DO $test$
DECLARE u uuid := nullif(current_setting('test.technician_user_id',true),'')::uuid; e text; a public.technician_agreements; t text; first_token text; r jsonb;
BEGIN
 SELECT email INTO e FROM auth.users WHERE id=u AND email_confirmed_at IS NOT NULL;
 IF e IS NULL THEN RAISE EXCEPTION 'Supply a temporary verified test account id'; END IF;
 BEGIN
  PERFORM set_config('request.jwt.claim.sub',u::text,true);
  DELETE FROM public.user_roles WHERE user_id=u AND role IN ('owner','admin','technician');
  INSERT INTO public.technician_agreements(tech_name,tech_email,payment_method,payment_handle,payment_day,pay_period)
  VALUES('ROLLBACK INVITATION CHECK',e,'Venmo','@test-only','Friday','Previous Monday through Sunday') RETURNING * INTO a;
  BEGIN
   PERFORM public.issue_technician_invitation(a.id);
   RAISE EXCEPTION 'Non-admin issued a staff invitation';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Owner/admin access required' THEN RAISE; END IF; END;
  INSERT INTO public.user_roles(user_id,role) VALUES(u,'admin');
  t := public.issue_technician_invitation(a.id);
  IF length(t)<>64 OR NOT public.check_technician_invitation(t) THEN RAISE EXCEPTION 'Valid invitation failed'; END IF;
  first_token:=t; t:=public.issue_technician_invitation(a.id);
  IF public.check_technician_invitation(first_token) THEN RAISE EXCEPTION 'Replacement kept previous token valid'; END IF;
  UPDATE public.technician_invitations SET expires_at=now()-interval '1 minute' WHERE token_hash=encode(extensions.digest(t,'sha256'),'hex');
  BEGIN PERFORM public.redeem_technician_invitation(t); RAISE EXCEPTION 'Expired invitation accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Invitation expired or revoked%' THEN RAISE; END IF; END;
  t:=public.issue_technician_invitation(a.id);
  PERFORM public.revoke_technician_invitations(a.id);
  BEGIN PERFORM public.redeem_technician_invitation(t); RAISE EXCEPTION 'Revoked invitation accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Invitation expired or revoked%' THEN RAISE; END IF; END;
  t:=public.issue_technician_invitation(a.id);
  UPDATE public.technician_invitations SET invited_email='wrong@example.com' WHERE token_hash=encode(extensions.digest(t,'sha256'),'hex');
  BEGIN PERFORM public.redeem_technician_invitation(t); RAISE EXCEPTION 'Wrong email accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Sign in with the email Mike invited' THEN RAISE; END IF; END;
  t:=public.issue_technician_invitation(a.id);
  UPDATE public.technician_agreements SET tech_user_id=(SELECT id FROM auth.users WHERE id<>u LIMIT 1) WHERE id=a.id;
  BEGIN PERFORM public.redeem_technician_invitation(t); RAISE EXCEPTION 'Another account agreement reassigned';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Agreement already linked to another account' THEN RAISE; END IF; END;
  UPDATE public.technician_agreements SET tech_user_id=NULL WHERE id=a.id;
  DELETE FROM public.user_roles WHERE user_id=u AND role='admin';
  r:=public.redeem_technician_invitation(t);
  IF r->>'token' IS DISTINCT FROM a.token OR NOT public.has_role(u,'technician') OR public.has_role(u,'admin') THEN RAISE EXCEPTION 'Exact contract or technician-only grant failed'; END IF;
  IF public.redeem_technician_invitation(t) IS DISTINCT FROM r THEN RAISE EXCEPTION 'Repeat redemption changed result'; END IF;
  IF EXISTS(SELECT 1 FROM public.technician_invitations WHERE agreement_id=a.id AND token_hash=t) THEN RAISE EXCEPTION 'Raw token stored'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='invitation checks passed; rollback';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'All invitation checks passed; sample changes rolled back'; END;
END $test$;
