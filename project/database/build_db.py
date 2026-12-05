import os
import sqlite3
import pandas as pd

BASE_DIR=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV_PATH =os.path.join(BASE_DIR, "data","Amazon.csv")
DB_PATH= os.path.join(BASE_DIR,"database","amazon.db")
SCHEMA = """
CREATE TABLE Customers (
    customer_id   TEXT PRIMARY KEY,
    customer_name TEXT NOT NULL
);

CREATE TABLE Products (
    product_id   TEXT PRIMARY KEY,
    product_name TEXT NOT NULL
); 

CREATE TABLE Sellers (
    seller_id TEXT PRIMARY KEY
);

CREATE TABLE Locations (
    location_id INTEGER PRIMARY KEY,
    city        TEXT NOT NULL,
    state       TEXT NOT NULL,
    country     TEXT NOT NULL
);

CREATE TABLE Orders (
    order_id       TEXT PRIMARY KEY,
    order_date     TEXT NOT NULL,
    customer_id    TEXT NOT NULL REFERENCES Customers(customer_id),
    product_id     TEXT NOT NULL REFERENCES Products(product_id),
    seller_id      TEXT NOT NULL REFERENCES Sellers(seller_id),
    location_id    INTEGER NOT NULL REFERENCES Locations(location_id),
    category       TEXT NOT NULL,
    brand          TEXT NOT NULL,
    quantity       INTEGER NOT NULL,
    unit_price     REAL NOT NULL,
    discount       REAL NOT NULL,
    tax            REAL NOT NULL,
    shipping_cost  REAL NOT NULL,
    total_amount   REAL NOT NULL,
    payment_method TEXT NOT NULL,
    order_status   TEXT NOT NULL
);

CREATE INDEX idx_orders_date     ON Orders(order_date);
CREATE INDEX idx_orders_location ON Orders(location_id);
CREATE INDEX idx_orders_category ON Orders(category);
CREATE INDEX idx_orders_status   ON Orders(order_status);
CREATE INDEX idx_orders_payment  ON Orders(payment_method);
"""
def load_csv():
    df=pd.read_csv(CSV_PATH, parse_dates=["OrderDate"])
    df["OrderDate"] = df["OrderDate"].dt.strftime("%Y-%m-%d")
    return df
def split_into_tables(df):
    customers=df[["CustomerID", "CustomerName"]].drop_duplicates(subset="CustomerID")
    customers.columns =["customer_id", "customer_name"]
    products=df[["ProductID", "ProductName"]].drop_duplicates(subset="ProductID")
    products.columns =["product_id", "product_name"]
    sellers= df[["SellerID"]].drop_duplicates()
    sellers.columns=["seller_id"]
    loc=df[["City", "State", "Country"]].drop_duplicates().reset_index(drop=True)
    loc["location_id"] =loc.index+1
    locations=loc[["location_id", "City", "State", "Country"]].copy()
    locations.columns =["location_id", "city", "state", "country"]
    df= df.merge(loc,on=["City", "State", "Country"], how="left")
    orders =df[[
        "OrderID", "OrderDate", "CustomerID", "ProductID", "SellerID", "location_id",
        "Category", "Brand", "Quantity", "UnitPrice", "Discount", "Tax",
        "ShippingCost", "TotalAmount", "PaymentMethod", "OrderStatus",
    ]].copy()
    orders.columns=[
        "order_id", "order_date", "customer_id", "product_id", "seller_id", "location_id",
        "category", "brand", "quantity", "unit_price", "discount", "tax",
        "shipping_cost", "total_amount", "payment_method", "order_status",
    ]
    return {
        "Customers": customers,
        "Products": products,
        "Sellers": sellers,
        "Locations": locations,
        "Orders": orders,
    }
def write_database(tables):
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)  # always rebuild from scratch

    conn=sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")  # make SQLite enforce the REFERENCES rules
    conn.executescript(SCHEMA)
    for name in ["Customers","Products","Sellers","Locations","Orders"]:
        tables[name].to_sql(name, conn, if_exists="append", index=False)
    conn.commit()
    return conn
def verify(conn, df):
    cur =conn.cursor()
    for name in ["Customers","Products","Sellers","Locations","Orders"]:
        count=cur.execute(f"SELECT COUNT(*) FROM {name}").fetchone()[0]
        print(f"{name:10s} rows: {count:,}")
    db_total=cur.execute("SELECT SUM(total_amount) FROM Orders").fetchone()[0]
    csv_total=df["TotalAmount"].sum()
    print(f"Total revenue  DB: {db_total:,.2f}   CSV: {csv_total:,.2f}")
    assert abs(db_total - csv_total) < 0.01, "Revenue does not match the CSV!"

    broken =cur.execute("PRAGMA foreign_key_check").fetchall()
    assert not broken, "Some foreign keys point to missing rows!"
    print("Checks passed: row counts, total revenue, foreign keys.")
def main():
    df=load_csv()
    tables = split_into_tables(df)
    conn =write_database(tables)
    verify(conn, df)
    conn.close()
    print(f"Database created: {DB_PATH}")

if __name__ == "__main__":
    main()