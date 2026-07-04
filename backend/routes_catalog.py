"""Stores + Products routes (public discovery + shop management)."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from pydantic import BaseModel

from auth import get_current_user, require_roles
from database import get_db
from models import Role, Store, Product, User

router = APIRouter(tags=["catalog"])


# ---------- Stores (public listing) ----------
@router.get("/stores")
async def list_stores(city: Optional[str] = None):
    db = get_db()
    q = {}
    if city:
        q["city"] = city
    docs = await db.stores.find(q, {"_id": 0}).to_list(200)
    return docs


@router.get("/stores/{store_id}")
async def get_store(store_id: str):
    db = get_db()
    store = await db.stores.find_one({"id": store_id}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    products = await db.products.find(
        {"store_id": store_id, "active": True}, {"_id": 0}
    ).to_list(500)
    return {"store": store, "products": products}


# ---------- Products (unified discovery) ----------
@router.get("/products")
async def list_products(
    category: Optional[str] = None,
    q: Optional[str] = None,
    city: Optional[str] = None,
):
    db = get_db()
    query: dict = {"active": True}
    if category:
        query["category"] = category
    if q:
        query["name"] = {"$regex": q, "$options": "i"}

    if city:
        store_ids = [
            s["id"] for s in await db.stores.find({"city": city}, {"id": 1, "_id": 0}).to_list(500)
        ]
        query["store_id"] = {"$in": store_ids}

    products = await db.products.find(query, {"_id": 0}).to_list(500)
    # attach store name
    store_ids = list({p["store_id"] for p in products})
    stores = {
        s["id"]: s
        for s in await db.stores.find({"id": {"$in": store_ids}}, {"_id": 0}).to_list(200)
    }
    for p in products:
        s = stores.get(p["store_id"], {})
        p["store_name"] = s.get("name")
        p["store_city"] = s.get("city")
    return products


@router.get("/products/{product_id}")
async def get_product(product_id: str):
    db = get_db()
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    store = await db.stores.find_one({"id": p["store_id"]}, {"_id": 0})
    if store:
        p["store_name"] = store.get("name")
        p["store_city"] = store.get("city")
    return p


# ---------- Shop-owner: manage catalog ----------
class ProductCreate(BaseModel):
    name: str
    category: str
    size: str
    color: str
    price: float
    image_url: str
    description: str | None = None


@router.get("/shop/my-store")
async def my_store(user: User = Depends(require_roles(Role.SHOP))):
    db = get_db()
    if not user.store_id:
        raise HTTPException(status_code=404, detail="No store linked to this owner.")
    store = await db.stores.find_one({"id": user.store_id}, {"_id": 0})
    products = await db.products.find({"store_id": user.store_id}, {"_id": 0}).to_list(500)
    return {"store": store, "products": products}


@router.post("/shop/products")
async def add_product(
    payload: ProductCreate, user: User = Depends(require_roles(Role.SHOP))
):
    if not user.store_id:
        raise HTTPException(status_code=400, detail="Shop owner has no store yet.")
    p = Product(store_id=user.store_id, **payload.model_dump())
    # MOCK AI PIPELINE — just flip processed flag
    p.processed = True
    db = get_db()
    await db.products.insert_one(p.model_dump())
    return p.model_dump()


@router.patch("/shop/products/{product_id}")
async def edit_product(
    product_id: str, payload: dict, user: User = Depends(require_roles(Role.SHOP))
):
    db = get_db()
    prod = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not prod or prod["store_id"] != user.store_id:
        raise HTTPException(status_code=404, detail="Product not found.")
    allowed = {"name", "price", "size", "color", "description", "active", "image_url", "category"}
    updates = {k: v for k, v in payload.items() if k in allowed}
    if updates:
        await db.products.update_one({"id": product_id}, {"$set": updates})
    return {"success": True}


@router.delete("/shop/products/{product_id}")
async def delete_product(product_id: str, user: User = Depends(require_roles(Role.SHOP))):
    db = get_db()
    prod = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not prod or prod["store_id"] != user.store_id:
        raise HTTPException(status_code=404, detail="Product not found.")
    await db.products.delete_one({"id": product_id})
    return {"success": True}
