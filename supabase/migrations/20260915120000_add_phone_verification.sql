-- Migration: add_phone_verification
-- Tracks which phone number on a profile has actually been confirmed via
-- Supabase's native phone-change OTP flow (auth.verifyOtp / phone_change).
-- `verified_phone` stores the exact number that passed verification — if it
-- no longer matches `phone`, the UI treats the current number as unverified
-- again (e.g. after the designer edits it).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone              TEXT,
  ADD COLUMN IF NOT EXISTS verified_phone     TEXT,
  ADD COLUMN IF NOT EXISTS phone_verified_at  TIMESTAMPTZ;
