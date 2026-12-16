import seed from "../data/seed.json" with { type: "json" };
const KEY = "vuelvecliente.demo.v1";
export const apiMode = import.meta.env?.MODE === "api";
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function initialClients() {
  return seed.map(({ offset, services, ...c }) => ({
    ...c,
    next_contact: day(offset),
    created_at: day(-20),
    services: services.map(({ offset, ...s }) => ({
      ...s,
      service_date: day(offset),
    })),
  }));
}
export function dashboard(clients) {
  const today = day();
  return {
    clients: clients.length,
    services: clients.reduce((n, c) => n + c.services.length, 0),
    revenue: clients.reduce(
      (n, c) => n + c.services.reduce((a, s) => a + s.price, 0),
      0,
    ),
    pending: clients.filter((c) => c.next_contact && c.next_contact <= today)
      .length,
  };
}
let fallback;
function load() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return fallback ?? initialClients();
}
function save(clients) {
  fallback = clients;
  try {
    localStorage.setItem(KEY, JSON.stringify(clients));
  } catch {}
}
function validateClient(c) {
  if (c.name.trim().length < 2 || c.name.length > 120)
    throw new Error("El nombre debe tener entre 2 y 120 caracteres.");
  return { ...c, name: c.name.trim() };
}
function validateService(s) {
  if (s.service_type.trim().length < 2 || s.service_type.length > 120)
    throw new Error("Escribe un nombre de servicio válido.");
  const price = Number(s.price);
  if (
    !Number.isFinite(price) ||
    price < 0 ||
    price > 1000000 ||
    !s.service_date
  )
    throw new Error("Revisa la fecha y el importe.");
  return { ...s, service_type: s.service_type.trim(), price };
}
async function request(path, method = "GET", body) {
  const r = await fetch("/api" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(
      typeof e.detail === "string"
        ? e.detail
        : "No se pudo completar la operación.",
    );
  }
  return r.json();
}
function local(path, method, body) {
  let clients = load();
  if (path === "/clients" && method === "GET") return clients;
  if (path === "/dashboard") return dashboard(clients);
  if (path === "/demo/reset") {
    clients = initialClients();
    save(clients);
    return { ok: true };
  }
  if (path === "/clients" && method === "POST") {
    if (clients.length >= 100)
      throw new Error("Límite de 100 clientes en demo.");
    const c = {
      ...validateClient(body),
      id: crypto.randomUUID(),
      created_at: day(),
      services: [],
      contacts: [],
    };
    save([...clients, c]);
    return c;
  }
  const [, , id, sub, sid] = path.split("/");
  const c = clients.find((x) => x.id === id);
  if (!c) throw new Error("Cliente no encontrado.");
  if (!sub) {
    if (method === "DELETE") {
      save(clients.filter((x) => x.id !== id));
      return { ok: true };
    }
    if (method === "PUT") {
      Object.assign(c, validateClient(body));
      save(clients);
      return c;
    }
  }
  if (sub === "services") {
    if (method === "POST") {
      if (c.services.length >= 100)
        throw new Error("Límite de 100 servicios por cliente.");
      const s = { ...validateService(body), id: crypto.randomUUID() };
      c.services.push(s);
      if (body.next_contact) c.next_contact = body.next_contact;
      save(clients);
      return s;
    }
    const s = c.services.find((x) => x.id === sid);
    if (!s) throw new Error("Servicio no encontrado.");
    if (method === "PUT") {
      Object.assign(s, validateService(body));
      if (body.next_contact) c.next_contact = body.next_contact;
      save(clients);
      return s;
    }
    if (method === "DELETE") {
      c.services = c.services.filter((x) => x.id !== sid);
      save(clients);
      return { ok: true };
    }
  }
  if (sub === "contacts" && method === "POST") {
    if (c.contacts.length >= 100)
      throw new Error("Límite de 100 seguimientos por cliente.");
    const contact = { ...body, id: crypto.randomUUID() };
    c.contacts.push(contact);
    c.next_contact = body.next_contact || "";
    save(clients);
    return contact;
  }
  throw new Error("Operación no disponible.");
}
export function call(path, method = "GET", body) {
  return apiMode
    ? request(path, method, body)
    : Promise.resolve().then(() => local(path, method, body));
}
