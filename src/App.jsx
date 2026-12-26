import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Code2,
  Plus,
  Search,
  ArrowRight,
  ChevronLeft,
  Edit3,
  Trash2,
  RotateCcw,
  Menu,
  X,
  BriefcaseBusiness,
  Euro,
  Clock3,
  CheckCircle2,
  ShieldCheck,
  ArrowUpRight,
  Layers,
  Database,
  Server,
  Mail,
} from "lucide-react";
import { call, day, dashboard, apiMode } from "./demoApi.js";
import PixelConsent from "./PixelConsent.jsx";
import { trackDemoEvent } from "./demoAnalytics.js";

const contactEmail = "info.laguiadeterapias@gmail.com";
const contactSubject = "Solicitud de información sobre VuelveCliente";
const contactMessage = "Hola, he probado la demo de VuelveCliente y me gustaría recibir más información sobre el software.\n\nGracias.";
const contactUrl = `mailto:${contactEmail}?subject=${encodeURIComponent(contactSubject)}&body=${encodeURIComponent(contactMessage)}`;
const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contactEmail)}&su=${encodeURIComponent(contactSubject)}&body=${encodeURIComponent(contactMessage)}`;

const money = (n) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(
    n,
  );
const date = (d) =>
  d
    ? new Date(d + "T12:00:00").toLocaleDateString("es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Sin programar";
const clientBlank = {
  name: "",
  email: "",
  phone: "",
  notes: "",
  next_contact: "",
};
const serviceBlank = {
  service_type: "",
  service_date: day(),
  price: "",
  description: "",
};
const nav = [
  ["home", "Resumen", LayoutDashboard],
  ["clients", "Clientes", Users],
  ["followups", "Seguimientos", CalendarDays],
  ["tech", "Ficha técnica", Code2],
];
const initials = (n) =>
  n
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
function App() {
  const [page, setPage] = useState("home"),
    [clients, setClients] = useState([]),
    [selected, setSelected] = useState(null),
    [search, setSearch] = useState(""),
    [modal, setModal] = useState(null),
    [form, setForm] = useState({}),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [mobile, setMobile] = useState(false),
    [inquiryOpen, setInquiryOpen] = useState(false),
    [copyStatus, setCopyStatus] = useState("");
  async function copyContactEmail() {
    trackDemoEvent("demo_contact_click", "copy_email");
    try {
      await navigator.clipboard.writeText(contactEmail);
      setCopyStatus("Correo copiado. Pégalo en tu aplicación de correo.");
    } catch {
      setCopyStatus("Selecciona y copia manualmente la dirección de correo.");
    }
  }
  const active = clients.find((c) => c.id === selected),
    stats = dashboard(clients),
    followups = clients
      .filter((c) => c.next_contact)
      .sort((a, b) => a.next_contact.localeCompare(b.next_contact));
  async function refresh() {
    setClients(await call("/clients"));
  }
  useEffect(() => {
    refresh()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!modal) return;
    function onKey(e) {
      if (e.key === "Escape" && !saving) setModal(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modal, saving]);
  function go(p) {
    trackDemoEvent("demo_section_view", p);
    setPage(p);
    setSelected(null);
    setSearch("");
    setMobile(false);
    setError("");
  }
  function openClient(c) {
    trackDemoEvent("demo_section_view", "detail");
    setSelected(c.id);
    setPage("detail");
    setMobile(false);
  }
  function open(type, record) {
    setError("");
    setModal({ type, record });
    setForm(
      type === "client"
        ? { ...clientBlank, ...(record || {}) }
        : type === "service"
          ? { ...serviceBlank, ...(record || {}) }
          : type === "contact"
            ? {
                contact_date: day(),
                status: "Realizado",
                channel: "Llamada",
                notes: "",
                next_contact: "",
              }
            : {},
    );
  }
  const change = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  async function mutate(e) {
    e?.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { type, record } = modal;
      if (type === "client") {
        const body = Object.fromEntries(
          Object.keys(clientBlank).map((k) => [k, form[k]]),
        );
        await call(
          "/clients" + (record ? "/" + record.id : ""),
          record ? "PUT" : "POST",
          body,
        );
      } else if (type === "service") {
        const body = {
          ...Object.fromEntries(
            Object.keys(serviceBlank).map((k) => [k, form[k]]),
          ),
          price: Number(form.price),
        };
        await call(
          "/clients/" +
            selected +
            "/services" +
            (record ? "/" + record.id : ""),
          record ? "PUT" : "POST",
          body,
        );
      } else if (type === "contact") {
        await call("/clients/" + selected + "/contacts", "POST", form);
      } else if (type === "deleteClient") {
        await call("/clients/" + record.id, "DELETE");
        go("clients");
      } else if (type === "deleteService") {
        await call("/clients/" + selected + "/services/" + record.id, "DELETE");
      } else if (type === "reset") {
        await call("/demo/reset", "POST");
        go("home");
      }
      await refresh();
      setModal(null);
      setToast(
        type === "reset"
          ? "Datos de demostración restaurados."
          : type.startsWith("delete")
            ? "Registro eliminado."
            : "Cambios guardados.",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }
  function status(c) {
    return c.next_contact < day()
      ? "Vencido"
      : c.next_contact === day()
        ? "Hoy"
        : "Programado";
  }
  function person(c) {
    return (
      <div className="person">
        <span className="avatar">{initials(c.name)}</span>
        <div>
          <strong>{c.name}</strong>
          <small>
            {c.services.length}{" "}
            {c.services.length === 1 ? "servicio" : "servicios"}
          </small>
        </div>
      </div>
    );
  }
  function following(items) {
    return items.length ? (
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Próximo contacto</th>
              <th>Estado</th>
              <th>
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td>{person(c)}</td>
                <td data-label="Próximo contacto">{date(c.next_contact)}</td>
                <td data-label="Estado">
                  <span
                    className={
                      "status " +
                      (status(c) === "Programado"
                        ? "green"
                        : status(c) === "Hoy"
                          ? "amber"
                          : "red")
                    }
                  >
                    {status(c)}
                  </span>
                </td>
                <td>
                  <button
                    className="icon-btn"
                    title="Ver cliente"
                    onClick={() => openClient(c)}
                  >
                    <ArrowRight size={17} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <div className="empty">No hay seguimientos programados.</div>
    );
  }
  return (
    <div className="app">
      <aside className={"sidebar " + (mobile ? "show" : "")}>
        <div className="brand">
          <div className="brand-icon">
            <RotateCcw size={23} />
          </div>
          <div>
            Vuelve<span>Cliente</span>
            <small>DEMO INTERACTIVA</small>
          </div>
          <button
            className="mobile-close icon-btn"
            onClick={() => setMobile(false)}
            aria-label="Cerrar menú"
          >
            <X />
          </button>
        </div>
        <nav>
          {nav.map(([key, label, Icon]) => (
            <button
              key={key}
              className={
                page === key || (page === "detail" && key === "clients")
                  ? "nav active"
                  : "nav"
              }
              onClick={() => go(key)}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="side-note">
            <ShieldCheck size={18} />
            <span>
              Entorno independiente
              <br />
              <small>Datos ficticios, sin cobros</small>
            </span>
          </div>
          <button className="nav reset" onClick={() => open("reset")}>
            <RotateCcw size={17} /> Restablecer demo
          </button>
        </div>
      </aside>
      <div className="main">
        <header>
          <button
            className="icon-btn mobile-toggle"
            aria-label="Abrir menú"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            Espacio de trabajo <span>/</span>{" "}
            {page === "detail"
              ? "Clientes"
              : nav.find((n) => n[0] === page)?.[1]}
          </div>
          <div className="header-right">
            <span className="badge">
              <span className="dot" /> Modo demo
            </span>
            <div className="user-avatar">VC</div>
          </div>
        </header>
        <main>
          <div className="notice">
            <ShieldCheck size={19} />
            <span>
              Explora libremente con datos de ejemplo. No introduzcas datos
              personales reales. {!apiMode && "Tus cambios se guardan solo en este navegador."}
            </span>
          </div>
          {loading ? (
            <div className="empty">Cargando demostración…</div>
          ) : (
            <>
              {error && !modal && (
                <div role="alert" className="error">
                  {error}
                </div>
              )}
              {page === "home" && (
                <>
                  {!apiMode && (
                    <section className="panel demo-welcome" aria-labelledby="demo-welcome-title">
                      <div className="demo-welcome-copy">
                        <p className="demo-kicker">Demo interactiva gratuita</p>
                        <h2 id="demo-welcome-title">Haz que tus clientes vuelvan.</h2>
                        <p>Organiza tus clientes, registra sus servicios y programa el próximo contacto desde un único lugar.</p>
                        <p className="demo-status">Producto en preparación · Sin registro, contratación ni cobros</p>
                      </div>
                      <div className="demo-contact">
                        <button
                          className="primary"
                          type="button"
                          aria-expanded={inquiryOpen}
                          aria-controls="demo-inquiry"
                          onClick={() => {
                            if (!inquiryOpen) trackDemoEvent("demo_inquiry_open");
                            setInquiryOpen((open) => !open);
                            setCopyStatus("");
                          }}
                        >
                          <Mail size={18} aria-hidden="true" /> Solicitar información
                        </button>
                        <small>Suport KHARB IA</small>
                        <span className="demo-email">{contactEmail}</span>
                      </div>
                      <div className="demo-inquiry" id="demo-inquiry" hidden={!inquiryOpen}>
                        <h3>Contacta con Suport KHARB IA</h3>
                        <p>Envíanos tu consulta sin compromiso desde el servicio de correo que prefieras.</p>
                        <label htmlFor="inquiry-email">Dirección de correo</label>
                        <input
                          id="inquiry-email"
                          type="email"
                          readOnly
                          value={contactEmail}
                          onFocus={(event) => event.target.select()}
                        />
                        <div className="demo-inquiry-actions">
                          <button className="primary" type="button" onClick={copyContactEmail}>Copiar correo</button>
                          <a className="secondary" href={gmailUrl} onClick={() => trackDemoEvent("demo_contact_click", "gmail")} target="_blank" rel="noopener noreferrer">Abrir en Gmail</a>
                          <a className="secondary" href={contactUrl} onClick={() => trackDemoEvent("demo_contact_click", "mail_app")}>Otra aplicación de correo</a>
                        </div>
                        <p className="demo-inquiry-help">Si no tienes sesión iniciada, copia la dirección y escribe desde tu correo habitual. La demo no envía mensajes automáticamente. Consulta la <a href="./legal/privacidad.html">política de privacidad</a> antes de contactar.</p>
                        <p role="status" className="demo-copy-status">{copyStatus}</p>
                      </div>
                    </section>
                  )}
                  <div className="page-heading">
                    <div>
                      <h1>Resumen de actividad</h1>
                      <p>
                        Gestiona tus clientes y mantén el contacto con ellos.
                      </p>
                    </div>
                    <button className="primary" onClick={() => open("client")}>
                      <Plus size={19} /> Nuevo cliente
                    </button>
                  </div>
                  <div className="stats">
                    {[
                      [
                        Users,
                        "Clientes",
                        stats.clients,
                        "Clientes registrados",
                      ],
                      [
                        BriefcaseBusiness,
                        "Servicios",
                        stats.services,
                        "Servicios registrados",
                      ],
                      [
                        Euro,
                        "Valor de servicios",
                        money(stats.revenue),
                        "Importe de ejemplo",
                      ],
                      [
                        Clock3,
                        "Seguimientos pendientes",
                        stats.pending,
                        "Para hoy o vencidos",
                      ],
                    ].map(([Icon, label, value, caption]) => (
                      <article className="stat" key={label}>
                        <div className="stat-top">
                          <span>{label}</span>
                          <Icon size={20} />
                        </div>
                        <strong>{value}</strong>
                        <small>{caption}</small>
                      </article>
                    ))}
                  </div>
                  <section className="panel">
                    <div className="panel-head">
                      <div>
                        <h2>Próximos seguimientos</h2>
                        <p>No pierdas de vista el próximo contacto.</p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => go("followups")}
                      >
                        Ver todos <ArrowRight size={16} />
                      </button>
                    </div>
                    {following(followups.slice(0, 4))}
                  </section>
                  <section className="panel">
                    <div className="panel-head">
                      <div>
                        <h2>Clientes recientes</h2>
                        <p>Accede a sus fichas de servicio.</p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => go("clients")}
                      >
                        Ver clientes <ArrowRight size={16} />
                      </button>
                    </div>
                    <div className="client-grid">
                      {clients
                        .slice(-4)
                        .reverse()
                        .map((c) => (
                          <button
                            className="quick-client"
                            key={c.id}
                            onClick={() => openClient(c)}
                          >
                            {person(c)}
                            <ArrowUpRight size={17} />
                          </button>
                        ))}
                    </div>
                    {!clients.length && (
                      <div className="empty">Añade tu primer cliente.</div>
                    )}
                  </section>
                </>
              )}
              {page === "clients" && (
                <>
                  <div className="page-heading">
                    <div>
                      <h1>Clientes</h1>
                      <p>Consulta, edita y organiza tus fichas.</p>
                    </div>
                    <button className="primary" onClick={() => open("client")}>
                      <Plus size={19} /> Nuevo cliente
                    </button>
                  </div>
                  <section className="panel">
                    <div className="panel-head">
                      <label className="search">
                        <Search size={18} />
                        <input
                          aria-label="Buscar clientes"
                          placeholder="Buscar por nombre..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </label>
                      <span className="subtle">
                        {
                          clients.filter((c) =>
                            c.name.toLowerCase().includes(search.toLowerCase()),
                          ).length
                        }{" "}
                        clientes
                      </span>
                    </div>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Cliente</th>
                            <th>Próximo contacto</th>
                            <th>Valor de servicios</th>
                            <th>Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clients
                            .filter((c) =>
                              c.name
                                .toLowerCase()
                                .includes(search.toLowerCase()),
                            )
                            .map((c) => (
                              <tr key={c.id}>
                                <td>
                                  <button
                                    className="plain"
                                    onClick={() => openClient(c)}
                                  >
                                    {person(c)}
                                  </button>
                                </td>
                                <td data-label="Próximo contacto">
                                  {date(c.next_contact)}
                                </td>
                                <td data-label="Valor de servicios">
                                  {money(
                                    c.services.reduce((n, s) => n + s.price, 0),
                                  )}
                                </td>
                                <td>
                                  <div className="actions">
                                    <button
                                      className="icon-btn"
                                      aria-label={"Editar " + c.name}
                                      onClick={() => open("client", c)}
                                    >
                                      <Edit3 size={17} />
                                    </button>
                                    <button
                                      className="icon-btn danger"
                                      aria-label={"Eliminar " + c.name}
                                      onClick={() => open("deleteClient", c)}
                                    >
                                      <Trash2 size={17} />
                                    </button>
                                    <button
                                      className="icon-btn"
                                      aria-label={"Ver " + c.name}
                                      onClick={() => openClient(c)}
                                    >
                                      <ArrowRight size={17} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    {!clients.filter((c) =>
                      c.name.toLowerCase().includes(search.toLowerCase()),
                    ).length && (
                      <div className="empty">No se encontraron clientes.</div>
                    )}
                  </section>
                </>
              )}
              {page === "followups" && (
                <>
                  <div className="page-heading">
                    <div>
                      <h1>Seguimientos</h1>
                      <p>
                        Organiza los próximos contactos de todos tus clientes.
                      </p>
                    </div>
                  </div>
                  <section className="panel">
                    <div className="panel-head">
                      <h2>Agenda de contactos</h2>
                      <span className="subtle">
                        {followups.length} programados
                      </span>
                    </div>
                    {following(followups)}
                  </section>
                </>
              )}
              {page === "detail" && active && (
                <>
                  <button
                    className="text-button back"
                    onClick={() => go("clients")}
                  >
                    <ChevronLeft size={17} /> Volver a clientes
                  </button>
                  <div className="page-heading">
                    <div>
                      <h1>{active.name}</h1>
                      <p>
                        Ficha de cliente · {active.services.length} servicios
                      </p>
                    </div>
                    <button
                      className="secondary"
                      onClick={() => open("client", active)}
                    >
                      <Edit3 size={17} /> Editar cliente
                    </button>
                  </div>
                  <div className="detail-grid">
                    <section className="panel info">
                      <h2>Información</h2>
                      <dl>
                        <dt>Correo ficticio</dt>
                        <dd>{active.email || "No registrado"}</dd>
                        <dt>Teléfono ficticio</dt>
                        <dd>{active.phone || "No registrado"}</dd>
                        <dt>Notas</dt>
                        <dd>{active.notes || "Sin notas"}</dd>
                      </dl>
                    </section>
                    <section className="panel info">
                      <h2>Seguimiento</h2>
                      <dl>
                        <dt>Próximo contacto</dt>
                        <dd>{date(active.next_contact)}</dd>
                        <dt>Valor de servicios</dt>
                        <dd>
                          {money(
                            active.services.reduce((n, s) => n + s.price, 0),
                          )}
                        </dd>
                      </dl>
                      <button
                        className="secondary"
                        onClick={() => open("contact")}
                      >
                        <CalendarDays size={17} /> Registrar contacto
                      </button>
                    </section>
                  </div>
                  <section className="panel">
                    <div className="panel-head">
                      <div>
                        <h2>Historial de servicios</h2>
                        <p>Registra y actualiza trabajos realizados.</p>
                      </div>
                      <button
                        className="primary"
                        onClick={() => open("service")}
                      >
                        <Plus size={17} /> Añadir servicio
                      </button>
                    </div>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Servicio</th>
                            <th>Fecha</th>
                            <th>Importe</th>
                            <th>Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {active.services.map((s) => (
                            <tr key={s.id}>
                              <td>
                                <strong>{s.service_type}</strong>
                                <small className="block">{s.description}</small>
                              </td>
                              <td data-label="Fecha">{date(s.service_date)}</td>
                              <td data-label="Importe">{money(s.price)}</td>
                              <td>
                                <div className="actions">
                                  <button
                                    className="icon-btn"
                                    aria-label={"Editar " + s.service_type}
                                    onClick={() => open("service", s)}
                                  >
                                    <Edit3 size={17} />
                                  </button>
                                  <button
                                    className="icon-btn danger"
                                    aria-label={"Eliminar " + s.service_type}
                                    onClick={() => open("deleteService", s)}
                                  >
                                    <Trash2 size={17} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {!active.services.length && (
                      <div className="empty">Todavía no hay servicios.</div>
                    )}
                  </section>
                  <section className="panel">
                    <div className="panel-head">
                      <h2>Historial de contactos</h2>
                    </div>
                    {active.contacts.length ? (
                      active.contacts
                        .slice()
                        .reverse()
                        .map((c) => (
                          <div className="contact" key={c.id}>
                            <CheckCircle2 size={18} />
                            <div>
                              <strong>
                                {c.status} · {c.channel}
                              </strong>
                              <small className="block">
                                {date(c.contact_date)} —{" "}
                                {c.notes || "Sin notas"}
                              </small>
                            </div>
                          </div>
                        ))
                    ) : (
                      <div className="empty">
                        Aún no se han registrado contactos.
                      </div>
                    )}
                  </section>
                </>
              )}
              {page === "tech" && (
                <>
                  <div className="page-heading">
                    <div>
                      <h1>Ficha técnica</h1>
                      <p>
                        VuelveCliente · proyecto propio de desarrollo full stack
                      </p>
                    </div>
                  </div>
                  <section className="panel info">
                    <h2>Arquitectura de la demostración</h2>
                    <p className="subtle">
                      Esta versión independiente reproduce los flujos
                      principales, sin acceso a los servicios comerciales.
                    </p>
                    <div className="architecture">
                      <div>
                        <Layers />
                        <strong>React + Vite</strong>
                        <small>Componentes, formularios y estado</small>
                      </div>
                      <ArrowRight />
                      <div>
                        <Server />
                        <strong>
                          {apiMode
                            ? "API REST · FastAPI"
                            : "Adaptador de datos"}
                        </strong>
                        <small>
                          {apiMode
                            ? "Pydantic · validación"
                            : "Modo navegador / API local opcional"}
                        </small>
                      </div>
                      <ArrowRight />
                      <div>
                        <Database />
                        <strong>
                          {apiMode ? "Memoria aislada" : "Almacenamiento local"}
                        </strong>
                        <small>Solo ejemplos ficticios</small>
                      </div>
                    </div>
                    <p className="subtle">
                      Modo activo:{" "}
                      {apiMode
                        ? "API local FastAPI, aislada por sesión."
                        : "Demo estática, datos locales de este navegador."}
                    </p>
                  </section>
                  <section className="panel info">
                    <h2>Proyecto original y migración</h2>
                    <p className="subtle">
                      El proyecto propio trabaja con React, Python/FastAPI y un
                      entorno de migración a Firebase Auth, Firestore, Cloud Run
                      y Cloudflare Pages. La demo no conecta con esos sistemas.
                    </p>
                    <ul className="tech-list">
                      <li>
                        Gestión de clientes y servicios con contratos REST.
                      </li>
                      <li>
                        Validación de formularios, relaciones y actualización de
                        seguimientos.
                      </li>
                      <li>
                        Separación del frontend, la capa de acceso a datos y el
                        backend.
                      </li>
                      <li>
                        Entorno de migración: resolución de CORS, verificación
                        de correo y validación de sesiones.
                      </li>
                    </ul>
                  </section>
                  <section className="panel info">
                    <h2>API de ejemplo</h2>
                    <p className="subtle">
                      El repositorio incluye un servidor FastAPI local para
                      reproducir estas operaciones y pruebas automatizadas.
                    </p>
                    <div className="endpoints">
                      {[
                        ["GET", "/api/clients"],
                        ["POST", "/api/clients"],
                        ["PUT · DELETE", "/api/clients/:id"],
                        ["POST", "/api/clients/:id/services"],
                        [
                          "PUT · DELETE",
                          "/api/clients/:id/services/:service_id",
                        ],
                        ["POST", "/api/clients/:id/contacts"],
                        ["GET", "/api/dashboard"],
                        ["POST", "/api/demo/reset"],
                      ].map(([m, p]) => (
                        <div key={m + p}>
                          <span>{m}</span>
                          <code>{p}</code>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="panel info">
                    <h2>Alcance y seguridad</h2>
                    <p className="subtle">
                      Sin autenticación real, sin facturación, sin correo real
                      ni integración de IA. Los ejemplos no representan
                      clientes, ingresos ni métricas reales. El acceso a
                      producción permanece separado.
                    </p>
                  </section>
                </>
              )}
            </>
          )}
          <footer>
            VuelveCliente · demostración independiente · datos ficticios
            {!apiMode && (
              <nav className="demo-legal-nav" aria-label="Información legal">
                <a href="./legal/aviso.html">Aviso legal</a>
                <a href="./legal/privacidad.html">Privacidad</a>
                <a href="./legal/cookies.html">Cookies</a>
                <a href="./legal/condiciones.html">Condiciones de uso</a>
              </nav>
            )}
            {!apiMode && <PixelConsent />}
          </footer>
        </main>
      </div>
      {modal && (
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModal(null);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div className="modal-head">
              <h2 id="modal-title">
                {
                  {
                    client: modal.record ? "Editar cliente" : "Nuevo cliente",
                    service: modal.record
                      ? "Editar servicio"
                      : "Añadir servicio",
                    contact: "Registrar contacto",
                    deleteClient: "Eliminar cliente",
                    deleteService: "Eliminar servicio",
                    reset: "Restablecer demostración",
                  }[modal.type]
                }
              </h2>
              <button
                className="icon-btn"
                aria-label="Cerrar"
                onClick={() => setModal(null)}
                disabled={saving}
              >
                <X />
              </button>
            </div>
            <form onSubmit={mutate}>
              {modal.type === "client" && (
                <>
                  <label>
                    Nombre ficticio
                    <input
                      autoFocus
                      required
                      minLength={2}
                      maxLength={120}
                      name="name"
                      value={form.name}
                      onChange={change}
                    />
                  </label>
                  <div className="form-grid">
                    <label>
                      Correo ficticio
                      <input
                        name="email"
                        type="email"
                        maxLength={160}
                        placeholder="ejemplo@example.invalid"
                        value={form.email}
                        onChange={change}
                      />
                    </label>
                    <label>
                      Teléfono ficticio
                      <input
                        name="phone"
                        maxLength={40}
                        value={form.phone}
                        onChange={change}
                      />
                    </label>
                  </div>
                  <label>
                    Próximo contacto
                    <input
                      type="date"
                      name="next_contact"
                      value={form.next_contact}
                      onChange={change}
                    />
                  </label>
                  <label>
                    Notas
                    <textarea
                      name="notes"
                      maxLength={2000}
                      value={form.notes}
                      onChange={change}
                    />
                  </label>
                </>
              )}
              {modal.type === "service" && (
                <>
                  <label>
                    Nombre del servicio
                    <input
                      autoFocus
                      required
                      minLength={2}
                      maxLength={120}
                      name="service_type"
                      value={form.service_type}
                      onChange={change}
                    />
                  </label>
                  <div className="form-grid">
                    <label>
                      Fecha
                      <input
                        required
                        name="service_date"
                        type="date"
                        value={form.service_date}
                        onChange={change}
                      />
                    </label>
                    <label>
                      Importe (€)
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0"
                        max="1000000"
                        name="price"
                        value={form.price}
                        onChange={change}
                      />
                    </label>
                  </div>
                  <label>
                    Descripción
                    <textarea
                      name="description"
                      maxLength={2000}
                      value={form.description}
                      onChange={change}
                    />
                  </label>
                </>
              )}
              {modal.type === "contact" && (
                <>
                  <div className="form-grid">
                    <label>
                      Fecha
                      <input
                        autoFocus
                        required
                        name="contact_date"
                        type="date"
                        value={form.contact_date}
                        onChange={change}
                      />
                    </label>
                    <label>
                      Canal
                      <select
                        name="channel"
                        value={form.channel}
                        onChange={change}
                      >
                        <option>Llamada</option>
                        <option>Correo</option>
                        <option>Visita</option>
                        <option>Otro</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Estado
                    <select name="status" value={form.status} onChange={change}>
                      <option>Realizado</option>
                      <option>Sin respuesta</option>
                      <option>Pendiente</option>
                    </select>
                  </label>
                  <label>
                    Próximo contacto
                    <input
                      type="date"
                      name="next_contact"
                      value={form.next_contact}
                      onChange={change}
                    />
                  </label>
                  <label>
                    Notas
                    <textarea
                      name="notes"
                      maxLength={2000}
                      value={form.notes}
                      onChange={change}
                    />
                  </label>
                </>
              )}
              {modal.type.startsWith("delete") && (
                <p>
                  ¿Eliminar {modal.record.name || modal.record.service_type}?{" "}
                  {modal.type === "deleteClient"
                    ? "También se eliminarán sus servicios y contactos."
                    : "La ficha del cliente se conservará."}
                </p>
              )}
              {modal.type === "reset" && (
                <p>
                  Se eliminarán los cambios de esta demo y se recuperarán los
                  datos ficticios iniciales.
                </p>
              )}
              {error && (
                <div role="alert" className="error">
                  {error}
                </div>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  disabled={saving}
                  onClick={() => setModal(null)}
                >
                  Cancelar
                </button>
                <button
                  className={
                    modal.type.startsWith("delete")
                      ? "delete-button"
                      : "primary"
                  }
                  disabled={saving}
                  type="submit"
                >
                  {saving
                    ? "Guardando…"
                    : modal.type.startsWith("delete")
                      ? "Eliminar"
                      : modal.type === "reset"
                        ? "Restablecer"
                        : "Guardar"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          <CheckCircle2 size={19} />
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;
