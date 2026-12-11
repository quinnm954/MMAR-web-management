ALTER TABLE public.phone_settings
  ADD COLUMN IF NOT EXISTS receptionist_off_message text NOT NULL
  DEFAULT 'Thanks for calling Mike''s Mobile Auto Repair. Mike is probably under a car right now. Please send a text to this number with a short description of the problem and your vehicle info, and he''ll call you back as soon as possible. You can also leave a message after the tone.';