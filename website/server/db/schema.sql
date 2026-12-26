-- Public sign-up and staff access share one identity per email.
CREATE TABLE account (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email)) AND email LIKE '_%@_%._%'),
  password_hash TEXT NOT NULL CHECK (password_hash GLOB 'scrypt$*$*$*$*$*'),
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','staff','manager','owner')),
  first_name TEXT NOT NULL CHECK (length(first_name) BETWEEN 2 AND 50),
  last_name TEXT NOT NULL CHECK (length(last_name) BETWEEN 2 AND 50),
  phone TEXT CHECK (phone GLOB '+20 1[0125][0-9] [0-9][0-9][0-9] [0-9][0-9][0-9][0-9]'),
  street TEXT CHECK (length(street) BETWEEN 5 AND 120),
  city TEXT CHECK (trim(city) <> ''),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','blocked')),
  created_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',created_at) IS created_at),
  last_login_at TEXT CHECK (strftime('%FT%H:%M:%fZ',last_login_at) IS last_login_at),
  CHECK (role <> 'customer' OR (phone IS NOT NULL AND street IS NOT NULL AND city IS NOT NULL))
) STRICT;

CREATE TABLE session (
  token_hash TEXT PRIMARY KEY CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^a-f0-9]*'),
  account_id INTEGER NOT NULL REFERENCES account ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',created_at) IS created_at),
  expires_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',expires_at) IS expires_at),
  CHECK (expires_at > created_at)
) STRICT;
CREATE INDEX session_account ON session(account_id);
CREATE INDEX session_expiry ON session(expires_at);

-- Catalogue data can change without rewriting past sales.
CREATE TABLE category (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (trim(slug) <> ''),
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  blurb TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0 CHECK (sort >= 0)
) STRICT;

CREATE TABLE product (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE CHECK (trim(slug) <> ''),
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  maker TEXT NOT NULL DEFAULT '',
  category_id INTEGER NOT NULL REFERENCES category,
  audience TEXT NOT NULL,
  short TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  was INTEGER CHECK (was > price),
  specs TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(specs) AND json_type(specs) = 'array'),
  model TEXT CHECK (model IS NULL OR json_valid(model)),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','live','archived')),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0,1)),
  popularity INTEGER NOT NULL DEFAULT 0 CHECK (popularity >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',created_at) IS created_at),
  updated_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',updated_at) IS updated_at)
) STRICT;
CREATE INDEX product_category ON product(category_id, status);

CREATE TABLE product_image (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES product ON DELETE CASCADE,
  file TEXT NOT NULL CHECK (file GLOB '/?*' AND file NOT LIKE '//%' AND instr(file, '\') = 0
                            AND instr(file, '/..') = 0),
  alt TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('main','alt','detail')),
  colour_name TEXT,
  sort INTEGER NOT NULL DEFAULT 0 CHECK (sort >= 0)
) STRICT;
CREATE INDEX image_order ON product_image(product_id, sort);

-- Never reuse a deleted variant id: a bag may still refer to it.
CREATE TABLE variant (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES product ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE CHECK (trim(sku) <> ''),
  colour_name TEXT NOT NULL CHECK (trim(colour_name) <> ''),
  colour_hex TEXT NOT NULL CHECK (length(colour_hex) = 7 AND substr(colour_hex,1,1) = '#'
                                  AND substr(colour_hex,2) NOT GLOB '*[^a-fA-F0-9]*'),
  size TEXT NOT NULL CHECK (trim(size) <> ''),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  low_at INTEGER NOT NULL DEFAULT 3 CHECK (low_at >= 0),
  sort INTEGER NOT NULL DEFAULT 0 CHECK (sort >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  UNIQUE (product_id, colour_name, size)
) STRICT;
CREATE INDEX variant_order ON variant(product_id, active, sort);

CREATE TABLE extra (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (trim(slug) <> ''),
  group_name TEXT NOT NULL CHECK (trim(group_name) <> ''),
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  detail TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  needs TEXT NOT NULL DEFAULT 'none' CHECK (needs IN ('none','text','rx')),
  category_slug TEXT REFERENCES category(slug),
  sort INTEGER NOT NULL DEFAULT 0 CHECK (sort >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
) STRICT;

CREATE TABLE promo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 3 AND 20 AND code NOT GLOB '*[^A-Z0-9]*'),
  kind TEXT NOT NULL CHECK (kind IN ('percent','fixed','delivery')),
  value INTEGER NOT NULL DEFAULT 0,
  min_subtotal INTEGER NOT NULL DEFAULT 0 CHECK (min_subtotal >= 0),
  starts_at TEXT CHECK (strftime('%FT%H:%M:%fZ',starts_at) IS starts_at),
  ends_at TEXT CHECK (strftime('%FT%H:%M:%fZ',ends_at) IS ends_at),
  max_uses INTEGER CHECK (max_uses > 0),
  once_per_customer INTEGER NOT NULL DEFAULT 0 CHECK (once_per_customer IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  note TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES account,
  created_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',created_at) IS created_at),
  CHECK (starts_at < ends_at),
  CHECK ((kind = 'percent' AND value BETWEEN 1 AND 100)
      OR (kind = 'fixed' AND value > 0)
      OR (kind = 'delivery' AND value = 0))
) STRICT;

-- Store the price and shipping address as they were at checkout.
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  number TEXT NOT NULL UNIQUE CHECK (number GLOB '?*-[0-9][0-9][0-9][0-9][0-9]*'),
  account_id INTEGER REFERENCES account,
  email TEXT NOT NULL CHECK (email = lower(trim(email)) AND email LIKE '_%@_%._%'),
  first_name TEXT NOT NULL CHECK (length(first_name) BETWEEN 2 AND 50),
  last_name TEXT NOT NULL CHECK (length(last_name) BETWEEN 2 AND 50),
  phone TEXT NOT NULL CHECK (phone GLOB '+20 1[0125][0-9] [0-9][0-9][0-9] [0-9][0-9][0-9][0-9]'),
  street TEXT NOT NULL CHECK (length(street) BETWEEN 5 AND 120),
  city TEXT NOT NULL CHECK (trim(city) <> ''),
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','packed','shipped','delivered','cancelled','returned')),
  pay_method TEXT NOT NULL CHECK (pay_method IN ('cash','card')),
  pay_status TEXT NOT NULL CHECK (pay_status IN ('due','paid','refunded')),
  card_brand TEXT,
  card_last4 TEXT CHECK (card_last4 GLOB '[0-9][0-9][0-9][0-9]'),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  discount INTEGER NOT NULL DEFAULT 0 CHECK (discount BETWEEN 0 AND subtotal),
  delivery INTEGER NOT NULL CHECK (delivery >= 0),
  total INTEGER NOT NULL CHECK (total = subtotal - discount + delivery),
  promo_id INTEGER REFERENCES promo,
  promo_code TEXT,
  placed_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',placed_at) IS placed_at),
  local_day TEXT NOT NULL CHECK (date(local_day) IS local_day),
  local_hour INTEGER NOT NULL CHECK (local_hour BETWEEN 0 AND 23),
  updated_at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',updated_at) IS updated_at),
  CHECK ((pay_method = 'cash' AND card_brand IS NULL AND card_last4 IS NULL)
      OR (pay_method = 'card' AND card_brand IS NOT NULL AND card_last4 IS NOT NULL))
) STRICT;
CREATE INDEX orders_account ON orders(account_id, placed_at);
CREATE INDEX orders_recent ON orders(placed_at);
CREATE INDEX orders_status ON orders(status, placed_at);
CREATE INDEX orders_reports ON orders(local_day, local_hour);
CREATE INDEX orders_promo ON orders(promo_id, account_id);

CREATE TABLE order_item (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders,
  product_id INTEGER NOT NULL REFERENCES product,
  variant_id INTEGER NOT NULL REFERENCES variant,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  colour_name TEXT NOT NULL,
  colour_hex TEXT NOT NULL CHECK (length(colour_hex) = 7 AND substr(colour_hex,1,1) = '#'
                                  AND substr(colour_hex,2) NOT GLOB '*[^a-fA-F0-9]*'),
  size TEXT NOT NULL,
  image TEXT,
  qty INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 10),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  extras TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(extras) AND json_type(extras) = 'array'),
  extras_price INTEGER NOT NULL DEFAULT 0 CHECK (extras_price >= 0),
  line_total INTEGER NOT NULL CHECK (line_total = qty * (unit_price + extras_price))
) STRICT;
CREATE INDEX item_order ON order_item(order_id, variant_id);
CREATE INDEX item_variant ON order_item(variant_id);
CREATE INDEX item_product ON order_item(product_id);

CREATE TABLE order_event (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders,
  status TEXT NOT NULL CHECK (status IN ('new','packed','shipped','delivered','cancelled','returned')),
  note TEXT DEFAULT '',
  by_account_id INTEGER REFERENCES account,
  at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',at) IS at)
) STRICT;
CREATE INDEX event_order ON order_event(order_id, id);

CREATE TABLE stock_move (
  id INTEGER PRIMARY KEY,
  variant_id INTEGER NOT NULL REFERENCES variant ON DELETE CASCADE,
  delta INTEGER NOT NULL CHECK (delta <> 0),
  reason TEXT NOT NULL CHECK (reason IN ('opening','order','cancel','return','restock','correction')),
  order_id INTEGER REFERENCES orders,
  by_account_id INTEGER REFERENCES account,
  note TEXT DEFAULT '',
  at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',at) IS at)
) STRICT;
CREATE INDEX move_variant ON stock_move(variant_id, at);
CREATE INDEX move_time ON stock_move(at);

CREATE TABLE saved (
  account_id INTEGER NOT NULL REFERENCES account ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES product ON DELETE CASCADE,
  at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',at) IS at),
  PRIMARY KEY (account_id, product_id)
) STRICT;

CREATE TABLE admin_log (
  id INTEGER PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES account,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id INTEGER,
  summary TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT (strftime('%FT%H:%M:%fZ','now')) CHECK (strftime('%FT%H:%M:%fZ',at) IS at)
) STRICT;
CREATE INDEX log_time ON admin_log(at);

CREATE TABLE setting (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL CHECK (json_valid(value))
) STRICT;

-- Both guard cases cover the only remaining active owner.
CREATE TRIGGER keep_owner BEFORE UPDATE OF role, status ON account
WHEN OLD.role = 'owner' AND OLD.status = 'active'
 AND (NEW.role <> 'owner' OR NEW.status <> 'active')
 AND NOT EXISTS (SELECT 1 FROM account WHERE role = 'owner' AND status = 'active' AND id <> OLD.id)
BEGIN
  SELECT RAISE(ABORT, 'Keep at least one active owner.');
END;
CREATE TRIGGER keep_owner_on_delete BEFORE DELETE ON account
WHEN OLD.role = 'owner' AND OLD.status = 'active'
 AND NOT EXISTS (SELECT 1 FROM account WHERE role = 'owner' AND status = 'active' AND id <> OLD.id)
BEGIN
  SELECT RAISE(ABORT, 'Keep at least one active owner.');
END;

-- Manual adjustments must identify a staff member.
CREATE TRIGGER check_adjustment BEFORE INSERT ON stock_move
WHEN NEW.reason IN ('restock','correction')
 AND NOT EXISTS (SELECT 1 FROM account WHERE id = NEW.by_account_id AND role <> 'customer')
BEGIN
  SELECT RAISE(ABORT, 'Only an administrator can adjust stock.');
END;
CREATE TRIGGER check_adjustment_edit BEFORE UPDATE ON stock_move
WHEN NEW.reason IN ('restock','correction')
 AND NOT EXISTS (SELECT 1 FROM account WHERE id = NEW.by_account_id AND role <> 'customer')
BEGIN
  SELECT RAISE(ABORT, 'Only an administrator can adjust stock.');
END;

-- A negative stock count fails the variant CHECK, aborting the checkout.
CREATE TRIGGER take_stock AFTER INSERT ON order_item
BEGIN
  UPDATE variant SET stock = stock - NEW.qty WHERE id = NEW.variant_id AND product_id = NEW.product_id;
  SELECT RAISE(ABORT, 'Choose a variant of this product.') WHERE changes() <> 1;
  INSERT INTO stock_move (variant_id, delta, reason, order_id, by_account_id, at)
    SELECT NEW.variant_id, -NEW.qty, 'order', id, account_id, placed_at
    FROM orders WHERE id = NEW.order_id;
END;

-- Terminal states are permanent. Repeating the same update cannot credit stock twice.
CREATE TRIGGER final_status BEFORE UPDATE OF status ON orders
WHEN OLD.status IN ('cancelled','returned') AND NEW.status <> OLD.status
BEGIN
  SELECT RAISE(ABORT, 'This order is already closed.');
END;
CREATE TRIGGER restore_stock AFTER UPDATE OF status ON orders
WHEN NEW.status IN ('cancelled','returned') AND NEW.status <> OLD.status
BEGIN
  -- Two lines may have the same variant with different extras.
  UPDATE variant SET stock = stock + (
    SELECT sum(qty) FROM order_item WHERE order_id = NEW.id AND variant_id = variant.id
  ) WHERE id IN (SELECT variant_id FROM order_item WHERE order_id = NEW.id);
  INSERT INTO stock_move (variant_id, delta, reason, order_id, by_account_id, at)
    SELECT variant_id, qty, CASE NEW.status WHEN 'cancelled' THEN 'cancel' ELSE 'return' END, NEW.id,
      (SELECT by_account_id FROM order_event WHERE order_id = NEW.id AND status = NEW.status
       ORDER BY id DESC LIMIT 1), NEW.updated_at
    FROM order_item WHERE order_id = NEW.id;
END;

CREATE TRIGGER keep_item BEFORE UPDATE ON order_item
BEGIN
  SELECT RAISE(ABORT, 'Order items cannot be changed.');
END;
CREATE TRIGGER keep_item_on_delete BEFORE DELETE ON order_item
BEGIN
  SELECT RAISE(ABORT, 'Order items cannot be deleted.');
END;
CREATE TRIGGER keep_amounts BEFORE UPDATE OF subtotal, discount, delivery, total ON orders
BEGIN
  SELECT RAISE(ABORT, 'Order amounts cannot be changed.');
END;
CREATE TRIGGER keep_order BEFORE DELETE ON orders
BEGIN
  SELECT RAISE(ABORT, 'Orders cannot be deleted.');
END;

-- All variants currently share the same product price.
CREATE VIEW v_product_card AS
SELECT p.*, c.slug AS category, c.name AS category_name, p.price AS from_price,
  coalesce((SELECT sum(stock) FROM variant WHERE product_id = p.id AND active),0) AS stock,
  (SELECT json_group_array(DISTINCT colour_name) FROM variant WHERE product_id = p.id AND active) AS colours,
  (SELECT json_group_array(DISTINCT size) FROM variant WHERE product_id = p.id AND active) AS sizes,
  main.file AS image, main.alt AS image_alt,
  (SELECT file FROM product_image WHERE product_id = p.id AND role = 'alt'
   ORDER BY sort, id LIMIT 1) AS image_hover
FROM product p JOIN category c ON c.id = p.category_id
LEFT JOIN product_image main ON main.id = (
  SELECT id FROM product_image WHERE product_id = p.id ORDER BY role = 'main' DESC, sort, id LIMIT 1
);

CREATE VIEW v_low_stock AS
SELECT v.*, p.name, p.image
FROM variant v JOIN v_product_card p ON p.id = v.product_id
WHERE p.status = 'live' AND v.active AND v.stock <= v.low_at;

CREATE VIEW v_promo_use AS
SELECT p.*, count(o.id) AS uses, coalesce(sum(o.discount),0) AS saved
FROM promo p LEFT JOIN orders o ON p.id = o.promo_id
GROUP BY p.id;

PRAGMA user_version = 1;
