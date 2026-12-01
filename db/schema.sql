-- Tickmark — PostgreSQL 16 + TimescaleDB schema (target for Milestone 3).
-- Conventions: UTC timestamps (timestamptz / epoch ms for bars), IST only at the display edge.
-- Prices are NUMERIC(18,4) to avoid float drift; the client uses doubles for rendering only.
-- See docs/03-database-schema.md for rationale.

CREATE EXTENSION IF NOT EXISTS timescaledb;

-- ---------------------------------------------------------------- reference data

CREATE TYPE exchange_t AS ENUM ('NSE', 'BSE');
CREATE TYPE segment_t AS ENUM ('EQ', 'INDEX', 'FUT', 'OPT');
CREATE TYPE option_type_t AS ENUM ('CE', 'PE');

CREATE TABLE instrument (
  id            text PRIMARY KEY,                -- canonical: NSE:EQ:RELIANCE, NSE:OPT:NIFTY:2026-12-29:24000:CE
  exchange      exchange_t NOT NULL,
  segment       segment_t NOT NULL,
  symbol        text NOT NULL,
  name          text NOT NULL,
  currency      char(3) NOT NULL DEFAULT 'INR',
  tick_size     numeric(12,4) NOT NULL CHECK (tick_size > 0),
  lot_size      integer NOT NULL DEFAULT 1 CHECK (lot_size > 0),
  underlying_id text REFERENCES instrument(id),  -- derivatives
  expiry        date,
  strike        numeric(14,4),
  option_type   option_type_t,
  valid_from    date NOT NULL,
  valid_to      date,
  CHECK ((segment IN ('FUT', 'OPT')) = (expiry IS NOT NULL)),
  CHECK ((segment = 'OPT') = (strike IS NOT NULL AND option_type IS NOT NULL)),
  CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE INDEX instrument_symbol_idx ON instrument (exchange, segment, symbol);
CREATE INDEX instrument_underlying_expiry_idx ON instrument (underlying_id, expiry) WHERE underlying_id IS NOT NULL;

-- Vendor symbol ↔ canonical id, with validity windows to survive renames and re-listings.
CREATE TABLE symbol_mapping (
  provider      text NOT NULL,
  provider_symbol text NOT NULL,
  instrument_id text NOT NULL REFERENCES instrument(id),
  valid_from    date NOT NULL,
  valid_to      date,
  PRIMARY KEY (provider, provider_symbol, valid_from)
);
CREATE INDEX symbol_mapping_instrument_idx ON symbol_mapping (instrument_id);

-- Symbol changes / mergers: lets the chart stitch history across a rename.
CREATE TABLE symbol_change (
  id             bigserial PRIMARY KEY,
  old_instrument text NOT NULL REFERENCES instrument(id),
  new_instrument text NOT NULL REFERENCES instrument(id),
  effective_date date NOT NULL
);

-- Official exchange calendar, loaded from exchange circulars. Never hardcoded in application code.
CREATE TABLE trading_calendar (
  exchange     exchange_t NOT NULL,
  segment      segment_t NOT NULL,
  day          date NOT NULL,
  is_trading   boolean NOT NULL,
  open_time    time,                 -- IST wall clock; special sessions (e.g. Muhurat) override
  close_time   time,
  note         text,
  PRIMARY KEY (exchange, segment, day)
);

CREATE TYPE corporate_action_t AS ENUM ('SPLIT', 'BONUS', 'DIVIDEND', 'RIGHTS', 'MERGER', 'DEMERGER');
CREATE TABLE corporate_action (
  id            bigserial PRIMARY KEY,
  instrument_id text NOT NULL REFERENCES instrument(id),
  kind          corporate_action_t NOT NULL,
  ex_date       date NOT NULL,
  ratio_num     numeric(18,8),       -- price factor = ratio_den / ratio_num for split/bonus
  ratio_den     numeric(18,8),
  amount        numeric(18,4),       -- dividend per share
  source        text NOT NULL,
  UNIQUE (instrument_id, kind, ex_date)
);

-- ---------------------------------------------------------------- time series

-- Raw (unadjusted) bars as received, with provenance. 1-minute is the base timeframe;
-- higher timeframes are derived (continuous aggregates) so they can never disagree with 1m.
CREATE TABLE bar_1m (
  instrument_id text NOT NULL REFERENCES instrument(id),
  ts            timestamptz NOT NULL,           -- bar OPEN time, UTC
  open          numeric(18,4) NOT NULL,
  high          numeric(18,4) NOT NULL,
  low           numeric(18,4) NOT NULL,
  close         numeric(18,4) NOT NULL,
  volume        bigint NOT NULL CHECK (volume >= 0),
  open_interest bigint,
  source        text NOT NULL,                  -- provider adapter id
  quality       smallint NOT NULL DEFAULT 0,    -- bitmask: 1=late, 2=revised, 4=gap-adjacent, 8=provider-flagged
  ingested_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (instrument_id, ts),
  CHECK (high >= greatest(open, close, low) AND low <= least(open, close, high))
);
SELECT create_hypertable('bar_1m', 'ts', chunk_time_interval => interval '7 days');
ALTER TABLE bar_1m SET (timescaledb.compress, timescaledb.compress_segmentby = 'instrument_id');
SELECT add_compression_policy('bar_1m', interval '30 days');

-- Daily bars from the exchange EOD feed (authoritative for daily history; intraday aggregation
-- is used only when the EOD record is missing).
CREATE TABLE bar_1d (
  instrument_id text NOT NULL REFERENCES instrument(id),
  day           date NOT NULL,
  open          numeric(18,4) NOT NULL,
  high          numeric(18,4) NOT NULL,
  low           numeric(18,4) NOT NULL,
  close         numeric(18,4) NOT NULL,
  volume        bigint NOT NULL CHECK (volume >= 0),
  open_interest bigint,
  source        text NOT NULL,
  PRIMARY KEY (instrument_id, day)
);

-- Data-quality ledger: detected, never auto-repaired.
CREATE TABLE data_issue (
  id            bigserial PRIMARY KEY,
  instrument_id text NOT NULL REFERENCES instrument(id),
  kind          text NOT NULL CHECK (kind IN ('malformed','duplicate','out_of_order','outside_session','non_trading_day','gap')),
  ts            timestamptz NOT NULL,
  detail        text,
  detected_at   timestamptz NOT NULL DEFAULT now(),
  resolved_at   timestamptz
);
CREATE INDEX data_issue_open_idx ON data_issue (instrument_id, ts) WHERE resolved_at IS NULL;

-- ---------------------------------------------------------------- users & workspaces

CREATE TABLE app_user (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL UNIQUE,
  display_name text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Entitlements: which datasets/features a user may access (licensing is enforced server-side).
CREATE TABLE entitlement (
  user_id     uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  key         text NOT NULL,                   -- e.g. 'data:nse-eq:delayed', 'data:nse-fo:realtime'
  granted_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz,
  PRIMARY KEY (user_id, key)
);

-- Workspace documents are versioned JSON validated by @tickmark/domain schemas on read AND write.
CREATE TABLE workspace (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  name        text NOT NULL,
  schema_version integer NOT NULL,
  state       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE TABLE watchlist (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  name        text NOT NULL,
  UNIQUE (user_id, name)
);
CREATE TABLE watchlist_item (
  watchlist_id  uuid NOT NULL REFERENCES watchlist(id) ON DELETE CASCADE,
  instrument_id text NOT NULL REFERENCES instrument(id),
  position      integer NOT NULL,
  PRIMARY KEY (watchlist_id, instrument_id)
);

-- Drawings are stored per user/instrument (M2), independent of workspace layouts.
CREATE TABLE drawing (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  instrument_id text NOT NULL REFERENCES instrument(id),
  kind          text NOT NULL,
  schema_version integer NOT NULL,
  payload       jsonb NOT NULL,                -- anchors as (ts, price) pairs, never pixel/index values
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX drawing_user_instrument_idx ON drawing (user_id, instrument_id);

-- ---------------------------------------------------------------- later milestones (declared now to fix boundaries)

CREATE TABLE script (                          -- M5: user indicators/strategies
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  name        text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('indicator','strategy')),
  source      text NOT NULL,
  language_version integer NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE alert (                           -- M7
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  instrument_id text NOT NULL REFERENCES instrument(id),
  condition     jsonb NOT NULL,
  status        text NOT NULL CHECK (status IN ('active','triggered','paused','expired')),
  expires_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE alert_event (
  id          bigserial PRIMARY KEY,
  alert_id    uuid NOT NULL REFERENCES alert(id) ON DELETE CASCADE,
  fired_at    timestamptz NOT NULL DEFAULT now(),
  payload     jsonb NOT NULL
);

CREATE TABLE audit_event (                     -- append-only
  id          bigserial PRIMARY KEY,
  user_id     uuid,
  action      text NOT NULL,
  subject     text,
  at          timestamptz NOT NULL DEFAULT now(),
  meta        jsonb
);
