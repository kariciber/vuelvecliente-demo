import { test } from "node:test";
import assert from "node:assert/strict";
import { initialClients, dashboard, call, day } from "./demoApi.js";

test("Datos iniciales y métricas de ejemplo", () => {
  const c = initialClients();
  assert.deepEqual(dashboard(c), {
    clients: 5,
    services: 4,
    revenue: 945,
    pending: 2,
  });
});
test("CRUD de cliente y servicio, seguimiento, aislamiento de la semilla y reset", async () => {
  await call("/demo/reset", "POST");
  const client = await call("/clients", "POST", {
    name: "Ejemplo nuevo",
    email: "",
    phone: "",
    notes: "",
    next_contact: "",
  });
  const path = "/clients/" + client.id;
  await call(path, "PUT", {
    name: "Ejemplo modificado",
    email: "",
    phone: "",
    notes: "",
    next_contact: "",
  });
  const s = await call(path + "/services", "POST", {
    service_type: "Revisión",
    service_date: day(),
    price: 45,
    description: "",
  });
  await call(path + "/services/" + s.id, "PUT", {
    service_type: "Revisión 2",
    service_date: day(),
    price: 50,
    description: "",
  });
  await call(path + "/contacts", "POST", {
    contact_date: day(),
    status: "Realizado",
    channel: "Llamada",
    notes: "Ejemplo",
    next_contact: day(3),
  });
  let saved = (await call("/clients")).find((c) => c.id === client.id);
  assert.equal(saved.services[0].price, 50);
  assert.equal(saved.next_contact, day(3));
  await call(path + "/services/" + s.id, "DELETE");
  saved = (await call("/clients")).find((c) => c.id === client.id);
  assert.equal(saved.services.length, 0);
  assert.equal(saved.name, "Ejemplo modificado");
  await call(path, "DELETE");
  assert.equal((await call("/clients")).length, 5);
  await call("/demo/reset", "POST");
  assert.equal(initialClients().length, 5);
});
test("Rechaza datos inválidos", async () => {
  await assert.rejects(call("/clients", "POST", { name: "x" }));
  await assert.rejects(
    call("/clients/demo-1/services", "POST", {
      service_type: "Prueba",
      price: -1,
      service_date: day(),
    }),
  );
});
