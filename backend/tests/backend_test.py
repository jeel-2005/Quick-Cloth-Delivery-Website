"""
Backend tests for 10-Minute Try-On Marketplace.
Covers: auth (OTP), catalog, orders lifecycle, payments (Stripe hold),
        SOS, admin, role enforcement, and WebSocket ping/pong.
"""
import asyncio
import json
import os
import pytest
import requests
import websockets
from urllib.parse import urlparse

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://wear-now-pay.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


# --------------- Auth helpers ---------------
def _login(email: str, role: str) -> tuple[str, dict]:
    """Request OTP -> verify -> return (token, user)."""
    r = requests.post(f"{API}/auth/request-otp", json={"email": email, "role": role}, timeout=30)
    assert r.status_code == 200, f"request-otp failed: {r.status_code} {r.text}"
    otp = r.json().get("dev_otp")
    assert otp, "dev_otp not exposed"
    v = requests.post(f"{API}/auth/verify-otp", json={"email": email, "otp_code": otp}, timeout=30)
    assert v.status_code == 200, f"verify failed: {v.status_code} {v.text}"
    j = v.json()
    return j["access_token"], j["user"]


@pytest.fixture(scope="session")
def tokens():
    """Login all seeded users."""
    creds = {
        "admin": ("admin@tryon.dev", "admin"),
        "customer": ("customer@tryon.dev", "customer"),
        "customer2": ("customer2@tryon.dev", "customer"),
        "shop": ("shop@tryon.dev", "shop"),
        "shop2": ("shop2@tryon.dev", "shop"),
        "agent": ("agent@tryon.dev", "agent"),
        "agent2": ("agent2@tryon.dev", "agent"),
    }
    out = {}
    for key, (email, role) in creds.items():
        tok, user = _login(email, role)
        out[key] = {"token": tok, "user": user, "headers": {"Authorization": f"Bearer {tok}"}}
    return out


# ---------------- Root ----------------
class TestRoot:
    def test_api_root(self):
        r = requests.get(f"{API}/", timeout=15)
        assert r.status_code == 200
        j = r.json()
        assert j.get("ok") is True
        assert "message" in j


# ---------------- Auth ----------------
class TestAuth:
    def test_request_otp_success_and_dev_otp(self):
        r = requests.post(f"{API}/auth/request-otp", json={"email": "customer@tryon.dev", "role": "customer"})
        assert r.status_code == 200
        assert "dev_otp" in r.json()

    def test_request_otp_wrong_role(self):
        r = requests.post(f"{API}/auth/request-otp", json={"email": "customer@tryon.dev", "role": "admin"})
        assert r.status_code == 403

    def test_request_otp_unknown_email(self):
        r = requests.post(f"{API}/auth/request-otp", json={"email": "nope@tryon.dev", "role": "customer"})
        assert r.status_code == 404

    def test_verify_wrong_code(self):
        # ensure an OTP exists
        requests.post(f"{API}/auth/request-otp", json={"email": "customer2@tryon.dev", "role": "customer"})
        r = requests.post(f"{API}/auth/verify-otp", json={"email": "customer2@tryon.dev", "otp_code": "000000"})
        assert r.status_code == 401

    def test_me_with_token(self, tokens):
        r = requests.get(f"{API}/auth/me", headers=tokens["customer"]["headers"])
        assert r.status_code == 200
        assert r.json()["email"] == "customer@tryon.dev"

    def test_me_without_token(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------------- Catalog ----------------
class TestCatalog:
    def test_list_stores(self):
        r = requests.get(f"{API}/stores")
        assert r.status_code == 200
        assert len(r.json()) == 2

    def test_list_products(self):
        r = requests.get(f"{API}/products")
        assert r.status_code == 200
        prods = r.json()
        assert len(prods) == 6
        assert all("store_name" in p for p in prods)

    def test_products_filter_denim(self):
        r = requests.get(f"{API}/products", params={"category": "denim"})
        assert r.status_code == 200
        prods = r.json()
        assert all(p["category"] == "denim" for p in prods)


# ---------------- Orders ----------------
class TestOrders:
    def _create_order(self, tokens):
        prods = requests.get(f"{API}/products").json()
        # pick a product from Threads & Co. (shop@tryon.dev's store)
        threads = [p for p in prods if p["store_name"] == "Threads & Co."]
        assert threads, "No Threads & Co. products found"
        p = threads[0]
        payload = {
            "items": [{"product_id": p["id"], "quantity": 1}],
            "delivery_address": "TEST Address, Indiranagar",
            "delivery_lat": 12.9718,
            "delivery_lng": 77.6412,
        }
        r = requests.post(f"{API}/orders/create", json=payload, headers=tokens["customer"]["headers"])
        return r, p

    def test_customer_create_order(self, tokens):
        r, p = self._create_order(tokens)
        assert r.status_code == 200, r.text
        o = r.json()
        assert o["state"] == "pending_payment"
        assert o["payment_status"] == "pending"
        assert o["delivery_fee"] == 40.0
        assert o["subtotal"] == p["price"]
        assert o["total_hold"] == round(p["price"] + 40, 2)
        # Persist for other tests
        pytest.customer_order_id = o["id"]
        pytest.customer_order_store_id = o["store_id"]

    def test_get_order_authorization(self, tokens):
        assert hasattr(pytest, "customer_order_id")
        oid = pytest.customer_order_id
        # owner OK
        r = requests.get(f"{API}/orders/{oid}", headers=tokens["customer"]["headers"])
        assert r.status_code == 200
        # different customer -> 403
        r2 = requests.get(f"{API}/orders/{oid}", headers=tokens["customer2"]["headers"])
        assert r2.status_code == 403

    def test_shop_accept_fails_on_pending_payment(self, tokens):
        oid = pytest.customer_order_id
        r = requests.post(f"{API}/orders/{oid}/accept", headers=tokens["shop"]["headers"])
        # this order belongs to Threads & Co. so shop is the correct owner
        assert r.status_code == 400, r.text

    def test_shop_accept_wrong_store(self, tokens):
        oid = pytest.customer_order_id
        # shop2 (Loom Lane) tries to accept Threads order -> 404
        r = requests.post(f"{API}/orders/{oid}/accept", headers=tokens["shop2"]["headers"])
        assert r.status_code == 404

    def test_agent_claim_not_packed(self, tokens):
        oid = pytest.customer_order_id
        r = requests.post(f"{API}/orders/{oid}/claim", headers=tokens["agent"]["headers"])
        assert r.status_code == 400

    def test_order_timer(self, tokens):
        oid = pytest.customer_order_id
        r = requests.get(f"{API}/orders/{oid}/timer", headers=tokens["customer"]["headers"])
        assert r.status_code == 200
        j = r.json()
        assert "server_now" in j
        assert "overtime_minutes" in j
        assert "overtime_fee" in j


# ---------------- Full lifecycle via DB flip (simulate paid) ----------------
class TestOrderLifecycleSimulated:
    """Simulate paid state via mongo direct update, then walk through shop->agent->tryon->decide."""

    @pytest.fixture(scope="class")
    def paid_order_id(self, tokens):
        # create a new order to keep isolation
        prods = requests.get(f"{API}/products").json()
        threads = [p for p in prods if p["store_name"] == "Threads & Co."]
        p = threads[0]
        payload = {
            "items": [{"product_id": p["id"], "quantity": 1}],
            "delivery_address": "TEST 2, HSR Layout",
            "delivery_lat": 12.9081,
            "delivery_lng": 77.6476,
        }
        r = requests.post(f"{API}/orders/create", json=payload, headers=tokens["customer"]["headers"])
        assert r.status_code == 200
        oid = r.json()["id"]

        # Flip to paid via mongo
        try:
            from pymongo import MongoClient
            mc = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
            db = mc[os.environ.get("DB_NAME", "tryon_marketplace")]
            db.orders.update_one({"id": oid}, {"$set": {"state": "paid", "payment_status": "held"}})
            mc.close()
        except Exception as e:
            pytest.skip(f"cannot flip order to paid via mongo: {e}")
        return oid

    def test_shop_accept_paid(self, tokens, paid_order_id):
        r = requests.post(f"{API}/orders/{paid_order_id}/accept", headers=tokens["shop"]["headers"])
        assert r.status_code == 200, r.text

    def test_shop_pack(self, tokens, paid_order_id):
        r = requests.post(f"{API}/orders/{paid_order_id}/pack", headers=tokens["shop"]["headers"])
        assert r.status_code == 200, r.text

    def test_agent_claim(self, tokens, paid_order_id):
        r = requests.post(f"{API}/orders/{paid_order_id}/claim", headers=tokens["agent"]["headers"])
        assert r.status_code == 200, r.text
        # verify state is en_route via GET
        g = requests.get(f"{API}/orders/{paid_order_id}", headers=tokens["agent"]["headers"])
        assert g.status_code == 200
        assert g.json()["state"] == "en_route"

    def test_agent_arrived(self, tokens, paid_order_id):
        r = requests.post(f"{API}/orders/{paid_order_id}/arrived", headers=tokens["agent"]["headers"])
        assert r.status_code == 200, r.text

    def test_start_tryon(self, tokens, paid_order_id):
        r = requests.post(f"{API}/orders/{paid_order_id}/start-tryon", headers=tokens["agent"]["headers"])
        assert r.status_code == 200, r.text
        assert "try_on_ends_at" in r.json()

    def test_timer_after_tryon(self, tokens, paid_order_id):
        r = requests.get(f"{API}/orders/{paid_order_id}/timer", headers=tokens["customer"]["headers"])
        assert r.status_code == 200
        j = r.json()
        assert j["state"] == "try_on"
        assert j["try_on_ends_at"] is not None

    def test_decide_keep(self, tokens, paid_order_id):
        r = requests.post(
            f"{API}/orders/{paid_order_id}/decide",
            json={"decision": "keep"},
            headers=tokens["customer"]["headers"],
        )
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["decision"] == "keep"
        assert j["shop_payout"] > 0
        assert j["agent_payout"] >= 40.0
        # verify via GET
        g = requests.get(f"{API}/orders/{paid_order_id}", headers=tokens["customer"]["headers"])
        assert g.json()["state"] == "kept"
        assert g.json()["payment_status"] == "captured"


# ---------------- Payments ----------------
class TestPayments:
    def test_create_hold(self, tokens):
        # create fresh order
        prods = requests.get(f"{API}/products").json()
        p = prods[0]
        create = requests.post(
            f"{API}/orders/create",
            json={
                "items": [{"product_id": p["id"], "quantity": 1}],
                "delivery_address": "TEST Payment addr",
                "delivery_lat": 12.97,
                "delivery_lng": 77.6,
            },
            headers=tokens["customer"]["headers"],
        )
        assert create.status_code == 200
        oid = create.json()["id"]

        r = requests.post(
            f"{API}/payments/create-hold",
            json={"order_id": oid, "origin_url": BASE_URL},
            headers=tokens["customer"]["headers"],
        )
        assert r.status_code == 200, r.text
        j = r.json()
        assert "url" in j and "session_id" in j
        # verify Stripe URL structure
        u = urlparse(j["url"])
        assert u.scheme == "https"
        assert "stripe.com" in u.netloc or "checkout" in j["url"]
        pytest.session_id = j["session_id"]

    def test_payment_status(self, tokens):
        assert hasattr(pytest, "session_id")
        r = requests.get(
            f"{API}/payments/status/{pytest.session_id}",
            headers=tokens["customer"]["headers"],
        )
        assert r.status_code == 200, r.text
        j = r.json()
        assert "internal_status" in j
        assert "payment_status" in j


# ---------------- SOS ----------------
class TestSOS:
    def test_customer_trigger_sos(self, tokens):
        r = requests.post(
            f"{API}/sos/trigger",
            json={"lat": 12.97, "lng": 77.6, "message": "TEST sos"},
            headers=tokens["customer"]["headers"],
        )
        assert r.status_code == 200
        j = r.json()
        assert j["status"] == "active"
        pytest.sos_id = j["id"]

    def test_shop_cannot_trigger_sos(self, tokens):
        r = requests.post(
            f"{API}/sos/trigger",
            json={"lat": 12.97, "lng": 77.6},
            headers=tokens["shop"]["headers"],
        )
        assert r.status_code == 403

    def test_admin_list_sos(self, tokens):
        r = requests.get(f"{API}/sos", headers=tokens["admin"]["headers"])
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_non_admin_list_sos(self, tokens):
        r = requests.get(f"{API}/sos", headers=tokens["customer"]["headers"])
        assert r.status_code == 403

    def test_agent_cannot_resolve(self, tokens):
        assert hasattr(pytest, "sos_id")
        r = requests.post(f"{API}/sos/{pytest.sos_id}/resolve", headers=tokens["agent"]["headers"])
        assert r.status_code == 403

    def test_admin_resolve(self, tokens):
        r = requests.post(f"{API}/sos/{pytest.sos_id}/resolve", headers=tokens["admin"]["headers"])
        assert r.status_code == 200


# ---------------- Admin ----------------
class TestAdmin:
    def test_stats(self, tokens):
        r = requests.get(f"{API}/admin/stats", headers=tokens["admin"]["headers"])
        assert r.status_code == 200
        j = r.json()
        assert j["users"] >= 7
        assert j["stores"] == 2
        assert j["products"] >= 6

    def test_list_users(self, tokens):
        r = requests.get(f"{API}/admin/users", headers=tokens["admin"]["headers"])
        assert r.status_code == 200
        assert len(r.json()) >= 7

    def test_admin_orders(self, tokens):
        r = requests.get(f"{API}/admin/orders", headers=tokens["admin"]["headers"])
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_escrow(self, tokens):
        r = requests.get(f"{API}/admin/escrow", headers=tokens["admin"]["headers"])
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_price_override(self, tokens):
        prods = requests.get(f"{API}/products").json()
        pid = prods[0]["id"]
        r = requests.post(
            f"{API}/admin/products/{pid}/override-price",
            json={"admin_override_price": 9999.0},
            headers=tokens["admin"]["headers"],
        )
        assert r.status_code == 200
        # verify persistence
        g = requests.get(f"{API}/products/{pid}")
        assert g.json()["admin_override_price"] == 9999.0
        # cleanup
        requests.post(
            f"{API}/admin/products/{pid}/override-price",
            json={"admin_override_price": None},
            headers=tokens["admin"]["headers"],
        )

    def test_customer_cannot_access_admin(self, tokens):
        r = requests.get(f"{API}/admin/stats", headers=tokens["customer"]["headers"])
        assert r.status_code == 403


# ---------------- Role enforcement ----------------
class TestRoleEnforcement:
    def test_customer_cannot_accept_order(self, tokens):
        oid = pytest.customer_order_id
        r = requests.post(f"{API}/orders/{oid}/accept", headers=tokens["customer"]["headers"])
        assert r.status_code == 403

    def test_shop_cannot_admin(self, tokens):
        r = requests.get(f"{API}/admin/users", headers=tokens["shop"]["headers"])
        assert r.status_code == 403


# ---------------- WebSocket ----------------
class TestWebSocket:
    def test_ws_ping_pong(self):
        ws_base = BASE_URL.replace("https://", "wss://").replace("http://", "ws://")
        url = f"{ws_base}/api/ws/order:testchan"

        async def run():
            async with websockets.connect(url, open_timeout=15) as ws:
                await ws.send("ping")
                resp = await asyncio.wait_for(ws.recv(), timeout=5)
                return resp

        resp = asyncio.get_event_loop().run_until_complete(run())
        assert resp == "pong"
