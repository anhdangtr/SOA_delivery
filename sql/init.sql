CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'shipment_status') THEN
    CREATE TYPE shipment_status AS ENUM ('PICKING', 'DELIVERING', 'COMPLETED', 'RETURNED');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS shippers (
  id UUID PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shipments (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL,
  external_order_ref VARCHAR(120) NOT NULL UNIQUE,
  shipper_id UUID NOT NULL REFERENCES shippers(id),
  address TEXT NOT NULL,
  status shipment_status NOT NULL DEFAULT 'PICKING',
  estimated_time TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipments_order_id ON shipments(order_id);
CREATE INDEX IF NOT EXISTS idx_shipments_status ON shipments(status);

INSERT INTO shippers (id, display_name)
VALUES
  ('8c3793ad-3fde-4948-8263-89d65fd6eb0d', 'Minh N.'),
  ('db4d8088-a11d-4fb6-8ca0-7dcce58f7ef8', 'Lan P.'),
  ('e0f95e2b-26d0-4f4b-b44c-a0f7a317f363', 'Hung T.'),
  ('5eeb7b05-0d37-46e0-87be-8ab6d19dff2d', 'Thao V.')
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS shipments_set_updated_at ON shipments;
CREATE TRIGGER shipments_set_updated_at
BEFORE UPDATE ON shipments
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
