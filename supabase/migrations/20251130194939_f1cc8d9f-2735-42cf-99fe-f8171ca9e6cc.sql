-- Fix function search_path for update_updated_at_column
DROP FUNCTION IF EXISTS public.update_updated_at_column() CASCADE;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Recreate triggers
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_fixed_deposits_updated_at
  BEFORE UPDATE ON public.fixed_deposits
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Fix function search_path for generate_fd_number
DROP FUNCTION IF EXISTS generate_fd_number();

CREATE OR REPLACE FUNCTION generate_fd_number()
RETURNS TEXT 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  fd_num TEXT;
BEGIN
  fd_num := 'FD' || TO_CHAR(NOW(), 'YYYYMMDD') || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
  RETURN fd_num;
END;
$$;