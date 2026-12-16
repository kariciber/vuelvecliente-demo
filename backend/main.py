"""API local de demostración. No conecta con servicios de producción."""
from datetime import date, timedelta
from pathlib import Path
from threading import RLock
import copy
import json
import time
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator

ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="VuelveCliente Demo", version="1.0.0",
              description="Datos ficticios en memoria, separados por sesión. Uso local.")
lock = RLock()
sessions = {}
SESSION_TTL = 3600
MAX_SESSIONS = 100


def initial_clients():
    seed = json.loads((ROOT / "data" / "seed.json").read_text(encoding="utf-8"))
    today = date.today()
    for c in seed:
        c["next_contact"] = (today + timedelta(days=c.pop("offset"))).isoformat()
        c["created_at"] = (today - timedelta(days=20)).isoformat()
        for s in c["services"]:
            s["service_date"] = (today + timedelta(days=s.pop("offset"))).isoformat()
    return seed


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    @field_validator("next_contact", mode="before", check_fields=False)
    @classmethod
    def empty_date(cls, value):
        return None if value == "" else value


class ClientIn(InputModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=40)
    notes: str = Field(default="", max_length=2000)
    next_contact: date | None = None


class ServiceIn(InputModel):
    service_type: str = Field(min_length=2, max_length=120)
    service_date: date
    description: str = Field(default="", max_length=2000)
    price: float = Field(ge=0, le=1_000_000, allow_inf_nan=False)
    next_contact: date | None = None


class ContactIn(InputModel):
    contact_date: date
    status: str = Field(min_length=1, max_length=60)
    channel: str = Field(min_length=1, max_length=60)
    notes: str = Field(default="", max_length=2000)
    next_contact: date | None = None


def serialized(payload):
    data = payload.model_dump(mode="json")
    if "next_contact" in data and data["next_contact"] is None:
        data["next_contact"] = ""
    return data


def session(request: Request, response: Response):
    """Call only under lock. Tokens are issued by this server, not trusted from user input."""
    now = time.monotonic()
    for key, entry in list(sessions.items()):
        if now - entry["last_seen"] > SESSION_TTL:
            del sessions[key]
    sid = request.cookies.get("vc_demo_session")
    if sid not in sessions:
        if len(sessions) >= MAX_SESSIONS:
            oldest = min(sessions, key=lambda x: sessions[x]["last_seen"])
            del sessions[oldest]
        sid = uuid4().hex
        sessions[sid] = {"clients": initial_clients(), "last_seen": now}
        response.set_cookie("vc_demo_session", sid, httponly=True, samesite="strict",
                            secure=False, max_age=SESSION_TTL, path="/api")
    sessions[sid]["last_seen"] = now
    response.headers["Cache-Control"] = "no-store"
    return sessions[sid]


def find(items, item_id):
    for item in items:
        if item["id"] == item_id:
            return item
    raise HTTPException(404, "Registro no encontrado.")


def enforce_limit(items):
    if len(items) >= 100:
        raise HTTPException(409, "Límite de 100 registros en esta demostración.")


@app.get("/api/clients")
def get_clients(request: Request, response: Response):
    with lock:
        return copy.deepcopy(session(request, response)["clients"])


@app.post("/api/clients", status_code=201)
def create_client(body: ClientIn, request: Request, response: Response):
    with lock:
        clients = session(request, response)["clients"]
        enforce_limit(clients)
        client = {**serialized(body), "id": uuid4().hex, "created_at": date.today().isoformat(),
                  "services": [], "contacts": []}
        clients.append(client)
        return copy.deepcopy(client)


@app.put("/api/clients/{client_id}")
def edit_client(client_id: str, body: ClientIn, request: Request, response: Response):
    with lock:
        c = find(session(request, response)["clients"], client_id)
        c.update(serialized(body))
        return copy.deepcopy(c)


@app.delete("/api/clients/{client_id}")
def delete_client(client_id: str, request: Request, response: Response):
    with lock:
        clients = session(request, response)["clients"]
        clients.remove(find(clients, client_id))
        return {"ok": True}


@app.post("/api/clients/{client_id}/services", status_code=201)
def create_service(client_id: str, body: ServiceIn, request: Request, response: Response):
    with lock:
        c = find(session(request, response)["clients"], client_id)
        enforce_limit(c["services"])
        data = serialized(body)
        next_contact = data.pop("next_contact")
        if next_contact:
            c["next_contact"] = next_contact
        service = {**data, "id": uuid4().hex}
        c["services"].append(service)
        return copy.deepcopy(service)


@app.put("/api/clients/{client_id}/services/{service_id}")
def edit_service(client_id: str, service_id: str, body: ServiceIn, request: Request, response: Response):
    with lock:
        c = find(session(request, response)["clients"], client_id)
        service = find(c["services"], service_id)
        data = serialized(body)
        next_contact = data.pop("next_contact")
        if next_contact:
            c["next_contact"] = next_contact
        service.update(data)
        return copy.deepcopy(service)


@app.delete("/api/clients/{client_id}/services/{service_id}")
def delete_service(client_id: str, service_id: str, request: Request, response: Response):
    with lock:
        c = find(session(request, response)["clients"], client_id)
        c["services"].remove(find(c["services"], service_id))
        return {"ok": True}


@app.post("/api/clients/{client_id}/contacts", status_code=201)
def create_contact(client_id: str, body: ContactIn, request: Request, response: Response):
    with lock:
        c = find(session(request, response)["clients"], client_id)
        enforce_limit(c["contacts"])
        contact = {**serialized(body), "id": uuid4().hex}
        c["contacts"].append(contact)
        c["next_contact"] = contact["next_contact"]
        return copy.deepcopy(contact)


@app.get("/api/dashboard")
def get_dashboard(request: Request, response: Response):
    with lock:
        clients = session(request, response)["clients"]
        services = [s for c in clients for s in c["services"]]
        today = date.today().isoformat()
        return {"clients": len(clients), "services": len(services),
                "revenue": round(sum(s["price"] for s in services), 2),
                "pending": sum(bool(c["next_contact"] and c["next_contact"] <= today) for c in clients)}


@app.post("/api/demo/reset")
def reset(request: Request, response: Response):
    with lock:
        session(request, response)["clients"] = initial_clients()
        return {"ok": True}


if (ROOT / "dist").is_dir():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True), name="frontend")
