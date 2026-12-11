ALTER TABLE users
  ADD COLUMN google_sub VARCHAR(255) NULL,
  ADD COLUMN full_name VARCHAR(100) NULL,
  ADD UNIQUE INDEX uq_users_google_sub (google_sub);
