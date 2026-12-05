-- Supabase expone el esquema public por su Data API (PostgREST) a quien tenga la anon key.
-- La app accede a la base solo por Prisma (rol postgres, que no pasa por RLS), así que se
-- activa RLS sin políticas en todas las tablas: la Data API no puede leer ni escribir nada.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
