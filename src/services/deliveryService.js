import { validate as isUuid, v4 as uuidv4, v5 as uuidv5 } from "uuid";
import { z } from "zod";
import { config } from "../config.js";
import { shipmentModel } from "../models/shipmentModel.js";

const DELIVERY_NAMESPACE = "3f7f3c17-0f2d-41f8-82d2-1f1ec3c0b51b";

const createDeliverySchema = z.object({
  orderId: z.string().min(1, "orderId is required"),
  address: z.string().min(1, "address is required").default("Address pending confirmation"),
});

function resolveOrderUuid(orderId) {
  return isUuid(orderId) ? orderId : uuidv5(orderId, DELIVERY_NAMESPACE);
}

function mapStatus(status) {
  return status === "COMPLETED" ? "DELIVERED" : "DELIVERING";
}

function toDeliveryResponse(shipment) {
  const etaMinutes = Math.max(0, Math.ceil((shipment.estimatedTime.getTime() - Date.now()) / (1000 * 60)));

  return {
    orderId: shipment.externalOrderRef,
    id: shipment.id,
    etaMinutes,
    courier: shipment.shipperName,
    status: mapStatus(shipment.status),
  };
}

export async function createDelivery(input) {
  const payload = createDeliverySchema.parse(input);
  const existing = await shipmentModel.findShipmentByOrderRef(payload.orderId);
  if (existing) {
    return toDeliveryResponse(existing);
  }

  const shipper = await shipmentModel.pickRandomShipper();
  const estimatedTime = new Date(Date.now() + config.defaultEtaMinutes * 60 * 1000);
  const shipment = await shipmentModel.createShipment({
    id: uuidv4(),
    orderId: resolveOrderUuid(payload.orderId),
    externalOrderRef: payload.orderId,
    shipperId: shipper.id,
    address: payload.address,
    estimatedTime,
  });

  return toDeliveryResponse(shipment);
}

export async function getDeliveryByOrderId(orderId) {
  const shipment = await shipmentModel.findShipmentByOrderRef(orderId);
  return shipment ? toDeliveryResponse(shipment) : null;
}

export async function markDeliveryAsDelivered(orderId) {
  const shipment = await shipmentModel.updateShipmentStatus(orderId, "COMPLETED");
  return shipment ? toDeliveryResponse(shipment) : null;
}
