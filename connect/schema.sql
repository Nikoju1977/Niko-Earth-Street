CREATE TABLE IF NOT EXISTS rooms (id text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '2 hours');
CREATE TABLE IF NOT EXISTS members (id text PRIMARY KEY, room text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, token_hash text NOT NULL UNIQUE, nick text NOT NULL, owner boolean NOT NULL DEFAULT false, last_seen timestamptz NOT NULL DEFAULT now(), lat double precision, lon double precision, heading double precision NOT NULL DEFAULT 0, mode text NOT NULL DEFAULT 'walk', last_chat timestamptz, blocked text[] NOT NULL DEFAULT '{}');
CREATE INDEX IF NOT EXISTS members_room_seen ON members(room,last_seen);
CREATE TABLE IF NOT EXISTS messages (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, room text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, sender text NOT NULL, nick text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS messages_room_id ON messages(room,id DESC);
CREATE TABLE IF NOT EXISTS private_homes (
 id text PRIMARY KEY, owner_hash text NOT NULL UNIQUE, guest_hash text NOT NULL UNIQUE,
 model jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days',
 guest_expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours'
);
