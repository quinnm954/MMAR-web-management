ALTER TABLE public.booking_requests ADD COLUMN fault_codes text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.extract_fault_codes(_text text)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(array_agg(DISTINCT c ORDER BY c), '{}')
  FROM (
    SELECT m[1] || m[2] AS c
    FROM regexp_matches(upper(coalesce(_text, '')), '\m([PBCU])-?([0-3][0-9A-F]{3})\M', 'g') AS m
  ) s
  WHERE c !~ '^(C[123]500|B2[0235]00|B2600|B3000|B(16|17|18|20)[ABCZ][0-9])$'
$$;

CREATE OR REPLACE FUNCTION public.record_fault_codes()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  found text[];
  prior text[] := '{}';
BEGIN
  IF TG_TABLE_NAME = 'appointments' THEN
    found := public.extract_fault_codes(concat_ws(' ', NEW.description, NEW.technician_notes));
    IF TG_OP = 'UPDATE' THEN
      prior := public.extract_fault_codes(concat_ws(' ', OLD.description, OLD.technician_notes));
    END IF;
  ELSE
    found := public.extract_fault_codes(concat_ws(' ', NEW.description, NEW.notes));
    IF TG_OP = 'UPDATE' THEN
      prior := public.extract_fault_codes(concat_ws(' ', OLD.description, OLD.notes));
    END IF;
  END IF;
  NEW.fault_codes := COALESCE(NEW.fault_codes, '{}') || ARRAY(
    SELECT c FROM unnest(found) AS c
    WHERE c <> ALL(prior) AND c <> ALL(COALESCE(NEW.fault_codes, '{}'))
  );
  RETURN NEW;
END $$;

CREATE TRIGGER record_appointment_fault_codes
BEFORE INSERT OR UPDATE OF description, technician_notes ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.record_fault_codes();

CREATE TRIGGER record_booking_fault_codes
BEFORE INSERT OR UPDATE OF description, notes ON public.booking_requests
FOR EACH ROW EXECUTE FUNCTION public.record_fault_codes();

CREATE OR REPLACE FUNCTION public.copy_booking_fault_codes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.converted_appointment_id IS NOT NULL AND cardinality(NEW.fault_codes) > 0 THEN
    UPDATE public.appointments a
    SET fault_codes = a.fault_codes || ARRAY(SELECT c FROM unnest(NEW.fault_codes) AS c WHERE c <> ALL(a.fault_codes))
    WHERE a.id = NEW.converted_appointment_id AND NOT (a.fault_codes @> NEW.fault_codes);
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER copy_booking_fault_codes
AFTER INSERT OR UPDATE OF converted_appointment_id, fault_codes ON public.booking_requests
FOR EACH ROW EXECUTE FUNCTION public.copy_booking_fault_codes();

REVOKE EXECUTE ON FUNCTION public.record_fault_codes() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.copy_booking_fault_codes() FROM PUBLIC, anon, authenticated;