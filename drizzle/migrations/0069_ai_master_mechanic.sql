ALTER TABLE public.appointments ADD COLUMN fault_codes text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.guard_appointment_fault_codes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.fault_codes IS DISTINCT FROM OLD.fault_codes
     AND auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Only staff can change fault codes';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_appointment_fault_codes BEFORE UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.guard_appointment_fault_codes();

CREATE TABLE public.ai_mechanic_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ai_mechanic_threads_appointment_key ON public.ai_mechanic_threads (appointment_id) WHERE appointment_id IS NOT NULL;
CREATE UNIQUE INDEX ai_mechanic_threads_general_key ON public.ai_mechanic_threads (created_by) WHERE appointment_id IS NULL;
GRANT SELECT ON public.ai_mechanic_threads TO authenticated;
GRANT ALL ON public.ai_mechanic_threads TO service_role;
ALTER TABLE public.ai_mechanic_threads ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ai_mechanic_thread_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id FROM public.ai_mechanic_threads t
  LEFT JOIN public.appointments a ON a.id = t.appointment_id
  WHERE (t.appointment_id IS NULL AND t.created_by = auth.uid())
     OR (t.appointment_id IS NOT NULL AND (
          public.is_office_staff(auth.uid())
          OR (a.assigned_technician_id = auth.uid() AND public.has_role(auth.uid(), 'technician'))))
$$;
REVOKE EXECUTE ON FUNCTION public.ai_mechanic_thread_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ai_mechanic_thread_ids() TO authenticated, service_role;

CREATE POLICY "Staff read permitted mechanic threads" ON public.ai_mechanic_threads
FOR SELECT TO authenticated USING (id IN (SELECT public.ai_mechanic_thread_ids()));

CREATE TABLE public.ai_mechanic_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.ai_mechanic_threads(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  mode text NOT NULL CHECK (mode IN ('technician','admin')),
  content text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_mechanic_messages_thread_idx ON public.ai_mechanic_messages (thread_id, created_at);
GRANT SELECT ON public.ai_mechanic_messages TO authenticated;
GRANT ALL ON public.ai_mechanic_messages TO service_role;
ALTER TABLE public.ai_mechanic_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read permitted mechanic messages" ON public.ai_mechanic_messages
FOR SELECT TO authenticated USING (thread_id IN (SELECT public.ai_mechanic_thread_ids()));

CREATE TABLE public.ai_mechanic_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.ai_mechanic_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  rating text NOT NULL CHECK (rating IN ('up','down')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id)
);
CREATE INDEX ai_mechanic_feedback_user_idx ON public.ai_mechanic_feedback (user_id);
GRANT SELECT, INSERT, UPDATE ON public.ai_mechanic_feedback TO authenticated;
GRANT ALL ON public.ai_mechanic_feedback TO service_role;
ALTER TABLE public.ai_mechanic_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or office mechanic feedback" ON public.ai_mechanic_feedback
FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_office_staff((SELECT auth.uid()))));
CREATE POLICY "Rate readable mechanic replies" ON public.ai_mechanic_feedback
FOR INSERT TO authenticated WITH CHECK (
  user_id = (SELECT auth.uid())
  AND message_id IN (SELECT m.id FROM public.ai_mechanic_messages m WHERE m.role = 'assistant' AND m.thread_id IN (SELECT public.ai_mechanic_thread_ids())));
CREATE POLICY "Change own mechanic feedback" ON public.ai_mechanic_feedback
FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));