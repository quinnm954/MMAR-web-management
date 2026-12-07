CREATE OR REPLACE FUNCTION public.is_oil_change_request(_text text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ SELECT regexp_replace(coalesce(_text, ''),
  '\m(no|not|without|never|don[''’]?t|doesn[''’]?t|didn[''’]?t|isn[''’]?t|sin)\M[^.,;!?\n]{0,20}?\m(oil[[:space:]-]*((and|n|&|\+|/)[[:space:]]*filter[[:space:]-]*)?change|oil[[:space:]]*(and|n|&|\+|/)[[:space:]]*filter|change[[:space:]]+(the[[:space:]]+|my[[:space:]]+)?oil|cambio[[:space:]]+de[[:space:]]+aceite)\M',
  ' ', 'gi')
  ~* '(\moil[[:space:]-]*((and|n|&|\+|/)[[:space:]]*filter[[:space:]-]*)?change\M|\moil[[:space:]]*(and|n|&|\+|/)[[:space:]]*filter\M|\mchange[[:space:]]+(the[[:space:]]+|my[[:space:]]+)?oil\M|\mcambio[[:space:]]+de[[:space:]]+aceite\M)' $function$;