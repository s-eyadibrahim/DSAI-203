import os
import sqlite3
base_folder=os.path.dirname(os.path.abspath(__file__))
db_path=os.path.join(base_folder, "database", "amazon.db")
status_list=["Delivered","Shipped", "Pending","Returned", "Cancelled"]
payment_list=["Credit Card","Debit Card", "UPI","Amazon Pay", "Net Banking", "Cash on Delivery"]
from_part =" FROM Orders o JOIN Locations l ON o.location_id = l.location_id "
discount_formula= "100.0 * SUM(o.quantity * o.unit_price * o.discount) / SUM(o.quantity * o.unit_price)"
def run_query(sql, args):
    conn =sqlite3.connect(db_path)
    cursor =conn.cursor() 
    cursor.execute(sql, args)
    rows=cursor.fetchall()
    conn.close()
    return rows
def clean(value):
    if value is None:
        return 0
    return round(value, 2)
def build_where(f, use_country, use_category):
    where= "o.order_date BETWEEN ? AND ?"
    args =[f["date_from"], f["date_to"]]
    if use_country == True:
        if f["country"] != "All":
            where = where + " AND l.country = ?"
            args.append(f["country"])

    if use_category == True:
        if f["category"] != "All":
            where = where + " AND o.category = ?"
            args.append(f["category"])
    return where, args
def get_kpis(f):
    where, args =build_where(f, True, True)
    sql = """
    SELECT SUM(o.total_amount), COUNT(*), SUM(o.quantity),
           AVG(o.total_amount),
           SUM(o.quantity * o.unit_price * o.discount),
           100.0 * SUM(CASE WHEN o.order_status = 'Returned'
                            THEN 1 ELSE 0 END) / COUNT(*)
    """
    sql=sql+from_part+" WHERE " +where
    rows=run_query(sql, args)
    row= rows[0]
    result ={}
    result["total_revenue"]= clean(row[0])
    result["orders"]=row[1]
    result["units_sold"]=int(row[2] or 0)
    result["avg_order_value"] =clean(row[3])
    result["total_discount"]= clean(row[4])
    result["return_rate"]=clean(row[5])
    return result
def get_revenue_by_country(f):
    where, args=build_where(f, False, True)
    sql="SELECT l.country, SUM(o.total_amount) AS revenue"
    sql= sql+from_part + " WHERE "+ where
    sql =sql+" GROUP BY l.country ORDER BY revenue DESC"
    rows =run_query(sql, args)
    result= []
    for row in rows:
        item ={}
        item["country"] =row[0]
        item["revenue"]= clean(row[1])
        result.append(item)
    return result
def get_monthly_revenue(f):
    where, args=build_where(f, True, True)
    sql= "SELECT substr(o.order_date, 1, 7) AS month, SUM(o.total_amount)"
    sql =sql+from_part + " WHERE " + where
    sql = sql+" GROUP BY month ORDER BY month"
    rows =run_query(sql, args)
    result=[]
    for row in rows:
        item= {}
        item["month"] =row[0]
        item["revenue"]=clean(row[1])
        result.append(item)
    return result
def get_category_performance(f):
    where, args =build_where(f, True,False)
    sql = "SELECT o.category, SUM(o.total_amount), SUM(o.quantity)"
    sql= sql +from_part + " WHERE " +where
    sql =sql+ " GROUP BY o.category ORDER BY SUM(o.total_amount) DESC"
    rows=run_query(sql, args)
    result=[]
    for row in rows:
        item ={}
        item["category"] = row[0]
        item["revenue"]=clean(row[1])
        item["units"] =row[2]
        result.append(item)
    return result
def get_top_products(f, view):
    where, args =build_where(f, True, True)
    join_part=""
    name_column= "o.brand"
    if view == "products":
        join_part = " JOIN Products p ON o.product_id = p.product_id "
        name_column ="p.product_name"
    sql = "SELECT "+name_column + " AS name, "
    sql =sql+ "SUM(o.total_amount), SUM(o.quantity), "
    sql= sql+ discount_formula
    sql =sql +from_part + join_part + " WHERE " + where
    sql=sql+" GROUP BY name ORDER BY SUM(o.total_amount) DESC LIMIT 10"

    rows= run_query(sql, args)
    result =[]
    for row in rows:
        item= {}
        item["name"] =row[0]
        item["revenue"]= clean(row[1])
        item["units"] =row[2]
        item["avg_discount_pct"]= clean(row[3])
        result.append(item)
    return result
def get_discount_rate(f):
    where, args =build_where(f, True, True)
    sql ="SELECT " + discount_formula +from_part+" WHERE " + where
    rows= run_query(sql, args)
    overall= rows[0][0]
    where, args =build_where(f,True, False)
    sql ="SELECT o.category, " + discount_formula
    sql=sql +from_part+" WHERE " + where
    sql =sql+" GROUP BY o.category ORDER BY o.category"
    category_rows=run_query(sql, args)
    by_category=[]
    for row in category_rows:
        item ={}
        item["name"]= row[0]
        item["discount_pct"]=clean(row[1])
        by_category.append(item)
    where, args = build_where(f, False, True)
    sql = "SELECT l.country, " + discount_formula
    sql =sql+ from_part+" WHERE " + where
    sql =sql + " GROUP BY l.country ORDER BY l.country"
    country_rows= run_query(sql, args)
    by_country =[]
    for row in country_rows:
        item ={}
        item["name"] =row[0]
        item["discount_pct"]= clean(row[1])
        by_country.append(item)
    result = {}
    result["overall_pct"] =clean(overall)
    result["by_category"] =by_category
    result["by_country"] = by_country
    return result
def get_status_payment(f, view):
    column ="o.payment_method"
    labels =payment_list
    if view== "status":
        column="o.order_status"
        labels=status_list
    where, args=build_where(f, False, True)
    sql= "SELECT l.country, "+ column+", COUNT(*)"
    sql=sql + from_part+" WHERE "+where
    sql =sql+ " GROUP BY l.country, " + column
    count_rows=run_query(sql, args)

    sql= "SELECT l.country, SUM(o.total_amount) AS revenue"
    sql =sql +from_part + " WHERE " + where
    sql =sql +" GROUP BY l.country ORDER BY revenue DESC"
    revenue_rows =run_query(sql, args)
    country_rows = run_query(
        "SELECT DISTINCT country FROM Locations ORDER BY country", []
    )
    countries=[]
    for row in revenue_rows:
        countries.append(row[0])
    for row in country_rows:
        if row[0] not in countries:
            countries.append(row[0])
    counts ={}

    for row in count_rows:
        key=row[0] +"|" + row[1]
        counts[key] =row[2]
    data = []
    for country in countries:
        total =0
        for label in labels:
            key =country + "|"+label
            if key in counts:
                total = total +counts[key]
        values ={}
        for label in labels:
            key =country+"|" +label
            n = 0
            if key in counts:
                n= counts[key]
            if total >0:
                values[label] =round(100.0 * n / total, 2)
            else:
                values[label] = 0
        item = {}
        item["country"]=country
        item["orders"] =total
        item["values"] =values
        data.append(item)
    result= {}
    result["view"] =view
    result["categories"]=labels
    result["data"] =data
    return result
def get_filter_options():
    country_rows = run_query(
        "SELECT DISTINCT country FROM Locations ORDER BY country", []
    )
    countries = []
    for row in country_rows:
        countries.append(row[0])
    category_rows = run_query(
        "SELECT DISTINCT category FROM Orders ORDER BY category", []
    )
    categories = []
    for row in category_rows:
        categories.append(row[0])

    date_rows = run_query(
        "SELECT MIN(order_date), MAX(order_date) FROM Orders", []
    )
    dates =date_rows[0]
    result ={}
    result["countries"]=countries
    result["categories"]=categories
    result["date_min"] =dates[0]
    result["date_max"]= dates[1]
    return result
