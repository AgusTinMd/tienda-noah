-- `activa` pasa a significar "publicada": pueden estar publicadas la edición actual y la
-- siguiente a la vez, así que se saca el índice que permitía una sola activa.
DROP INDEX IF EXISTS "ediciones_mail_club_una_activa";
