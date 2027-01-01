-- Cap what one booking can store. Before this, a phone padded with spaces or dashes had no limit.
-- Long rows are repaired first (phones keep every digit), because a CHECK that an old row breaks would also block cancelling it.
UPDATE appointments
SET phone = CASE WHEN phone LIKE '+%' THEN '+' ELSE '' END || left(regexp_replace(phone, '\D', '', 'g'), 15)
WHERE length(phone) > 25;
UPDATE appointments SET name = left(name, 80) WHERE length(name) > 80;

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_phone_length;
ALTER TABLE appointments ADD CONSTRAINT appointments_phone_length CHECK (length(phone) <= 25);
ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_name_length;
ALTER TABLE appointments ADD CONSTRAINT appointments_name_length CHECK (length(name) <= 80);
