"""One-shot demo seed data — idempotent, safe to run on every boot."""
import logging
from database import get_db
from models import Role, User, Store, Product

logger = logging.getLogger(__name__)


SEED_USERS = [
    {"email": "admin@tryon.dev", "name": "Aria Sterling", "role": Role.ADMIN, "city": "Vadodara"},
    {"email": "customer@tryon.dev", "name": "Neha Rao", "role": Role.CUSTOMER, "phone": "+91 98111 22001", "city": "Vadodara"},
    {"email": "customer2@tryon.dev", "name": "Kabir Mehta", "role": Role.CUSTOMER, "phone": "+91 98111 22002", "city": "Vadodara"},
    {"email": "shop@tryon.dev", "name": "Meera (Threads & Co.)", "role": Role.SHOP, "phone": "+91 98111 33001", "city": "Vadodara"},
    {"email": "shop2@tryon.dev", "name": "Rohan (Loom Lane)", "role": Role.SHOP, "phone": "+91 98111 33002", "city": "Vadodara"},
    {"email": "agent@tryon.dev", "name": "Vikram Singh", "role": Role.AGENT, "phone": "+91 98111 44001", "city": "Vadodara"},
    {"email": "agent2@tryon.dev", "name": "Priya Kumar", "role": Role.AGENT, "phone": "+91 98111 44002", "city": "Vadodara"},
]

SEED_STORES = [
    {
        "key": "threads",
        "owner_email": "shop@tryon.dev",
        "name": "Threads & Co.",
        "tagline": "Contemporary Indian minimalism",
        "city": "Vadodara",
        "lat": 22.3072,
        "lng": 73.1812,
        "cover_image": "https://images.unsplash.com/photo-1621261027519-a71ac66d5a68?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
    },
    {
        "key": "loomlane",
        "owner_email": "shop2@tryon.dev",
        "name": "Loom Lane",
        "tagline": "Denim and everyday tailoring",
        "city": "Vadodara",
        "lat": 22.3178,
        "lng": 73.1900,
        "cover_image": "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
    },
]

SEED_PRODUCTS = {
    "threads": [
        {
            "name": "Ivory Linen Overshirt",
            "category": "shirts",
            "size": "M",
            "color": "Ivory",
            "price": 2400.0,
            "image_url": "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
            "description": "Handwoven linen. Loose, structured, unlined.",
        },
        {
            "name": "Charcoal Wide Trouser",
            "category": "trousers",
            "size": "L",
            "color": "Charcoal",
            "price": 3100.0,
            "image_url": "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
            "description": "Wool blend. Pleated front, wide leg.",
        },
        {
            "name": "Alabaster Slip Dress",
            "category": "dresses",
            "size": "S",
            "color": "Alabaster",
            "price": 2900.0,
            "image_url": "https://images.unsplash.com/photo-1595777457583-95e059d581b8?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
            "description": "Bias-cut satin. Adjustable straps.",
        },
    ],
    "loomlane": [
        {
            "name": "Indigo Selvedge Denim",
            "category": "denim",
            "size": "32",
            "color": "Indigo",
            "price": 3800.0,
            "image_url": "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
            "description": "Raw selvedge, tapered leg. Made in Bengaluru.",
        },
        {
            "name": "Oatmeal Crewneck Knit",
            "category": "knits",
            "size": "M",
            "color": "Oatmeal",
            "price": 2200.0,
            "image_url": "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
            "description": "Merino wool crewneck. Ribbed hem.",
        },
        {
            "name": "Field Utility Jacket",
            "category": "outerwear",
            "size": "L",
            "color": "Olive",
            "price": 4200.0,
            "image_url": "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
            "description": "Waxed cotton. Four utility pockets.",
        },
    ],
}


async def run_seed():
    db = get_db()
    # Rebrand migration — force all seeded users/stores to Vadodara
    await db.users.update_many({"city": "Bengaluru"}, {"$set": {"city": "Vadodara"}})
    await db.stores.update_many({"city": "Bengaluru"}, {"$set": {"city": "Vadodara"}})
    # Users
    email_to_id: dict[str, str] = {}
    for u in SEED_USERS:
        existing = await db.users.find_one({"email": u["email"]}, {"_id": 0})
        if existing:
            email_to_id[u["email"]] = existing["id"]
            continue
        user = User(**u)
        await db.users.insert_one(user.model_dump())
        email_to_id[u["email"]] = user.id
        logger.info(f"seed: created user {u['email']}")

    # Stores
    store_key_to_id: dict[str, str] = {}
    for s in SEED_STORES:
        owner_id = email_to_id[s["owner_email"]]
        existing = await db.stores.find_one({"name": s["name"]}, {"_id": 0})
        if existing:
            store_key_to_id[s["key"]] = existing["id"]
            # ensure linkage
            await db.users.update_one(
                {"email": s["owner_email"]}, {"$set": {"store_id": existing["id"]}}
            )
            continue
        store = Store(
            owner_id=owner_id,
            name=s["name"],
            tagline=s["tagline"],
            city=s["city"],
            lat=s["lat"],
            lng=s["lng"],
            cover_image=s["cover_image"],
        )
        await db.stores.insert_one(store.model_dump())
        store_key_to_id[s["key"]] = store.id
        await db.users.update_one(
            {"email": s["owner_email"]}, {"$set": {"store_id": store.id}}
        )
        logger.info(f"seed: created store {s['name']}")

    # Products
    for key, items in SEED_PRODUCTS.items():
        store_id = store_key_to_id[key]
        count = await db.products.count_documents({"store_id": store_id})
        if count > 0:
            continue
        for p in items:
            from models import Product
            prod = Product(store_id=store_id, processed=True, **p)
            await db.products.insert_one(prod.model_dump())
        logger.info(f"seed: created {len(items)} products for store {key}")

    logger.info("seed: done")
