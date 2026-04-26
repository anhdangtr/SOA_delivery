import { randomInt } from "node:crypto";
import { pool } from "../db.js";

function mapShipmentRow(row) {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    externalOrderRef: String(row.external_order_ref),
    shipperId: String(row.shipper_id),
    shipperName: String(row.shipper_name),
    address: String(row.address),
    status: row.status,
    estimatedTime: new Date(String(row.estimated_time)),
  };
}

async function healthcheck() {
  await pool.query("SELECT 1");
}

async function pickRandomShipper() {
  const result = await pool.query("SELECT id, display_name FROM shippers ORDER BY display_name ASC");
  if (result.rows.length === 0) {
    throw new Error("No shipper records found. Run sql/init.sql first.");
  }

  return result.rows[randomInt(result.rows.length)];
}

async function findShipmentByOrderRef(orderRef) {
  const result = await pool.query(
    `
      SELECT s.id, s.order_id, s.external_order_ref, s.shipper_id, sh.display_name AS shipper_name,
             s.address, s.status, s.estimated_time
      FROM shipments s
      JOIN shippers sh ON sh.id = s.shipper_id
      WHERE s.external_order_ref = $1 OR s.order_id::text = $1
      LIMIT 1
    `,
    [orderRef],
  );

  return result.rows[0] ? mapShipmentRow(result.rows[0]) : null;
}

async function createShipment(input) {
  const result = await pool.query(
    `
      INSERT INTO shipments (id, order_id, external_order_ref, shipper_id, address, status, estimated_time)
      VALUES ($1, $2, $3, $4, $5, 'DELIVERING', $6)
      RETURNING id, order_id, external_order_ref, shipper_id, address, status, estimated_time
    `,
    [input.id, input.orderId, input.externalOrderRef, input.shipperId, input.address, input.estimatedTime],
  );

  const shipment = result.rows[0];
  const shipper = await pool.query("SELECT id, display_name FROM shippers WHERE id = $1 LIMIT 1", [
    input.shipperId,
  ]);

  return mapShipmentRow({
    ...shipment,
    shipper_name: shipper.rows[0]?.display_name ?? "Unknown Courier",
  });
}

async function updateShipmentStatus(orderRef, status) {
  const result = await pool.query(
    `
      UPDATE shipments s
      SET status = $2
      FROM shippers sh
      WHERE sh.id = s.shipper_id
        AND (s.external_order_ref = $1 OR s.order_id::text = $1)
      RETURNING s.id, s.order_id, s.external_order_ref, s.shipper_id, sh.display_name AS shipper_name,
                s.address, s.status, s.estimated_time
    `,
    [orderRef, status],
  );

  return result.rows[0] ? mapShipmentRow(result.rows[0]) : null;
}

export const shipmentModel = {
  healthcheck,
  pickRandomShipper,
  findShipmentByOrderRef,
  createShipment,
  updateShipmentStatus,
};
