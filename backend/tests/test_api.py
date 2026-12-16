from datetime import date
import unittest
from fastapi.testclient import TestClient
from backend.main import app


class DemoApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.client.get("/api/clients")

    def test_seed_and_dashboard(self):
        clients = self.client.get("/api/clients").json()
        stats = self.client.get("/api/dashboard").json()
        self.assertEqual(len(clients), 5)
        self.assertEqual(stats["services"], 4)
        self.assertEqual(stats["revenue"], 945)
        self.assertEqual(stats["pending"], 2)

    def test_client_service_crud(self):
        c = self.client.post("/api/clients", json={"name":"Empresa ficticia"}).json()
        url = "/api/clients/" + c["id"]
        self.assertEqual(self.client.put(url, json={"name":"Ejemplo actualizado"}).status_code, 200)
        s = self.client.post(url+"/services", json={"service_type":"Revisión", "service_date":str(date.today()), "price":25}).json()
        su = url+"/services/"+s["id"]
        self.assertEqual(self.client.put(su, json={"service_type":"Revisión 2", "service_date":str(date.today()), "price":30}).json()["price"], 30)
        self.assertEqual(self.client.delete(su).status_code, 200)
        saved = next(x for x in self.client.get("/api/clients").json() if x["id"] == c["id"])
        self.assertEqual(saved["services"], [])
        self.assertEqual(saved["name"], "Ejemplo actualizado")
        self.assertEqual(self.client.delete(url).status_code, 200)
        self.assertEqual(self.client.delete(url).status_code, 404)

    def test_session_isolation(self):
        c = self.client.post("/api/clients", json={"name":"Solo sesión A"}).json()
        other = TestClient(app)
        self.assertNotIn(c["id"], [x["id"] for x in other.get("/api/clients").json()])
        self.assertEqual(other.delete("/api/clients/"+c["id"]).status_code,404)

    def test_validation(self):
        self.assertEqual(self.client.post("/api/clients",json={"name":" "}).status_code,422)
        self.assertEqual(self.client.post("/api/clients/demo-1/services",json={"service_type":"Prueba", "service_date":"2026-02-30", "price":-1}).status_code,422)
        self.assertEqual(self.client.post("/api/clients",json={"name":"Prueba","unexpected":True}).status_code,422)

    def test_contacts(self):
        r = self.client.post("/api/clients/demo-1/contacts",json={"contact_date":str(date.today()),"status":"Realizado","channel":"Llamada","next_contact":"2027-01-03"})
        self.assertEqual(r.status_code,201)
        c = self.client.get("/api/clients").json()[0]
        self.assertEqual(c["next_contact"],"2027-01-03")
        self.assertEqual(len(c["contacts"]),1)

    def test_reset(self):
        self.client.delete("/api/clients/demo-1")
        self.assertEqual(len(self.client.get("/api/clients").json()),4)
        self.assertEqual(self.client.post("/api/demo/reset").status_code,200)
        self.assertEqual(len(self.client.get("/api/clients").json()),5)


if __name__ == "__main__":
    unittest.main()
