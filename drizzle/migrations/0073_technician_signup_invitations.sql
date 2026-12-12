CREATE TABLE public.technician_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 agreement_id uuid NOT NULL REFERENCES public.technician_agreements(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 invited_email text NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
 revoked_at timestamptz,
 redeemed_by uuid,
 redeemed_at timestamptz
);
GRANT SELECT ON public.technician_invitations TO authenticated;
GRANT ALL ON public.technician_invitations TO service_role;
ALTER TABLE public.technician_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner admins read technician invitations" ON public.technician_invitations FOR SELECT TO authenticated
 USING ((select public.has_role((select auth.uid()),'owner')) OR (select public.has_role((select auth.uid()),'admin')));
CREATE INDEX technician_invitations_agreement_idx ON public.technician_invitations(agreement_id);
CREATE INDEX technician_invitations_creator_idx ON public.technician_invitations(created_by);
CREATE INDEX technician_invitations_redeemed_idx ON public.technician_invitations(redeemed_by);

CREATE FUNCTION public.issue_technician_invitation(_agreement_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.technician_agreements; t text;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin')) THEN RAISE EXCEPTION 'Owner/admin access required'; END IF;
 SELECT * INTO a FROM public.technician_agreements WHERE id=_agreement_id FOR UPDATE;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Agreement not found'; END IF;
 IF coalesce(trim(a.tech_email),'') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Add the contractor email before issuing an invitation'; END IF;
 IF a.agreement_version <> 2 OR a.payment_method IS NULL OR a.payment_method NOT IN ('Cash App','Venmo') OR coalesce(trim(a.payment_handle),'')='' OR a.payment_day IS NULL OR a.payment_day NOT IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday') OR coalesce(trim(a.pay_period),'')='' THEN RAISE EXCEPTION 'Complete the current agreement and weekly payment schedule first'; END IF;
 UPDATE public.technician_invitations SET revoked_at=now() WHERE agreement_id=a.id AND revoked_at IS NULL AND redeemed_at IS NULL;
 t:=encode(extensions.gen_random_bytes(32),'hex');
 INSERT INTO public.technician_invitations(agreement_id,token_hash,invited_email,created_by) VALUES(a.id,encode(extensions.digest(t,'sha256'),'hex'),lower(trim(a.tech_email)),auth.uid());
 RETURN t;
END $$;

CREATE FUNCTION public.revoke_technician_invitations(_agreement_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin')) THEN RAISE EXCEPTION 'Owner/admin access required'; END IF;
 UPDATE public.technician_invitations SET revoked_at=now() WHERE agreement_id=_agreement_id AND revoked_at IS NULL AND redeemed_at IS NULL;
END $$;

CREATE FUNCTION public.check_technician_invitation(_token text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT length(_token)=64 AND EXISTS(SELECT 1 FROM public.technician_invitations i JOIN public.technician_agreements a ON a.id=i.agreement_id
 WHERE i.token_hash=encode(extensions.digest(_token,'sha256'),'hex') AND i.revoked_at IS NULL AND i.expires_at>now() AND lower(trim(a.tech_email))=i.invited_email);
$$;

CREATE FUNCTION public.redeem_technician_invitation(_token text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE i public.technician_invitations; a public.technician_agreements; u uuid:=auth.uid(); e text; confirmed timestamptz; emp public.employees;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Sign in to accept this invitation'; END IF;
 IF length(_token)<>64 THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
 SELECT * INTO i FROM public.technician_invitations WHERE token_hash=encode(extensions.digest(_token,'sha256'),'hex') FOR UPDATE;
 IF i.id IS NULL OR i.revoked_at IS NOT NULL OR i.expires_at<=now() THEN RAISE EXCEPTION 'Invitation expired or revoked; ask Mike for a new link'; END IF;
 SELECT lower(trim(email)),email_confirmed_at INTO e,confirmed FROM auth.users WHERE id=u;
 IF confirmed IS NULL THEN RAISE EXCEPTION 'Confirm your email before accepting the invitation'; END IF;
 IF e IS DISTINCT FROM i.invited_email THEN RAISE EXCEPTION 'Sign in with the email Mike invited'; END IF;
 IF i.redeemed_by IS NOT NULL AND i.redeemed_by<>u THEN RAISE EXCEPTION 'Invitation already accepted by another account'; END IF;
 SELECT * INTO a FROM public.technician_agreements WHERE id=i.agreement_id FOR UPDATE;
 IF a.id IS NULL OR lower(trim(a.tech_email)) IS DISTINCT FROM e THEN RAISE EXCEPTION 'Agreement email changed; ask Mike for a new invitation'; END IF;
 IF a.tech_user_id IS NOT NULL AND a.tech_user_id<>u THEN RAISE EXCEPTION 'Agreement already linked to another account'; END IF;
 IF a.employee_id IS NOT NULL THEN SELECT * INTO emp FROM public.employees WHERE id=a.employee_id FOR UPDATE;
 ELSE
  SELECT * INTO emp FROM public.employees WHERE user_id=u OR lower(trim(email))=e ORDER BY (user_id=u) DESC NULLS LAST,created_at LIMIT 1 FOR UPDATE;
 END IF;
 IF emp.id IS NOT NULL AND ((emp.user_id IS NOT NULL AND emp.user_id<>u) OR (emp.email IS NOT NULL AND lower(trim(emp.email))<>e) OR emp.employee_type<>'technician' OR NOT emp.is_active) THEN RAISE EXCEPTION 'Contractor record requires Mike to review the account link'; END IF;
 IF emp.id IS NULL THEN
  INSERT INTO public.employees(full_name,email,phone,user_id,employee_type) VALUES(a.tech_name,e,a.tech_phone,u,'technician') RETURNING * INTO emp;
 ELSE UPDATE public.employees SET user_id=u WHERE id=emp.id;
 END IF;
 UPDATE public.technician_agreements SET tech_user_id=u,employee_id=emp.id WHERE id=a.id;
 INSERT INTO public.user_roles(user_id,role) VALUES(u,'technician') ON CONFLICT(user_id,role) DO NOTHING;
 UPDATE public.technician_invitations SET redeemed_by=u,redeemed_at=coalesce(redeemed_at,now()) WHERE id=i.id;
 RETURN jsonb_build_object('token',a.token,'signed',a.tech_signed_at IS NOT NULL);
END $$;
REVOKE ALL ON FUNCTION public.issue_technician_invitation(uuid),public.revoke_technician_invitations(uuid),public.redeem_technician_invitation(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.issue_technician_invitation(uuid),public.revoke_technician_invitations(uuid),public.redeem_technician_invitation(text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.check_technician_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_technician_invitation(text) TO anon,authenticated,service_role;
