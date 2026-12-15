-- Run once in phpMyAdmin after selecting pinoyreel_db.
ALTER TABLE movies ADD COLUMN poster_url VARCHAR(255) NULL;
-- Existing movie records remain intact. No poster is required for old entries.
