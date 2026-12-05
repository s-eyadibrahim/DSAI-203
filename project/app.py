import os
from datetime import datetime
from flask import Flask, jsonify, render_template, request
import queries
app = Flask(__name__)
app.json.sort_keys = False

def read_filters():
    f ={}
    f["date_from"]=request.args.get("date_from", "2020-01-01")
    f["date_to"]=request.args.get("date_to","2024-12-31")
    f["country"]=request.args.get("country","All")
    f["category"]=request.args.get("category","All")
    return f
def date_is_ok(text):
    # must be a real calendar date written as YYYY-MM-DD (so 2023-13-45 is rejected)
    if (len(text) != 10):
        return False
    try:
        datetime.strptime(text, "%Y-%m-%d")
    except ValueError:
        return False
    return True
def filter_error(f):
    if (date_is_ok(f["date_from"])==False):
        return "date_from must look like YYYY-MM-DD"
    if (date_is_ok(f["date_to"]) ==False):
        return "date_to must look like YYYY-MM-DD"
    if (f["date_from"] > f["date_to"]):
        return "date_from must not be after date_to"
    return ""
@app.route("/")
def index():
    if (os.path.exists(os.path.join(app.root_path, "templates", "index.html"))):
        return render_template("index.html")
    return "The dashboard page is not built yet. Try /api/kpis"

@app.route("/api/filter-options")
def api_filter_options():
    result = queries.get_filter_options()
    return jsonify(result)
@app.route("/api/kpis")
def api_kpis():
    f= read_filters()
    error =filter_error(f)
    if (error !=""):
        return jsonify({"error": error}), 400
    result=queries.get_kpis(f)
    return jsonify(result)
@app.route("/api/revenue-by-country")
def api_revenue_by_country():

    f=read_filters()
    error=filter_error(f)
    if (error !=""):
        return jsonify({"error": error}), 400
    result=queries.get_revenue_by_country(f)
    return jsonify(result)
@app.route("/api/monthly-revenue")
def api_monthly_revenue():
    f=read_filters()
    error=filter_error(f)
    if (error !=""):
        return jsonify({"error": error}), 400
    result=queries.get_monthly_revenue(f)
    return jsonify(result)
@app.route("/api/category-performance")
def api_category_performance():
    f =read_filters()
    error= filter_error(f)
    if (error !=""):
        return jsonify({"error": error}), 400
    result =queries.get_category_performance(f)
    return jsonify(result)
@app.route("/api/top-products")
def api_top_products():
    view=request.args.get("view", "products")
    if (view !="products" and view !="brands"):
        return jsonify({"error": "view must be products or brands"}), 400
    f=read_filters()
    error=filter_error(f)
    if (error !=""):
        return jsonify({"error": error}), 400
    result=queries.get_top_products(f, view)
    return jsonify(result)
@app.route("/api/discount-rate")
def api_discount_rate():
    f =read_filters()
    error=filter_error(f)
    if (error !=""):
        return jsonify({"error": error}), 400
    result =queries.get_discount_rate(f)
    return jsonify(result)
@app.route("/api/status-payment")
def api_status_payment():
    view=request.args.get("view", "status")
    if (view !="status" and view !="payment"):
        return jsonify({"error": "view must be status or payment"}), 400
    f= read_filters()
    error= filter_error(f)
    if (error !=""):
        return jsonify({"error": error}), 400
    result=queries.get_status_payment(f, view)
    return jsonify(result)
if __name__ == "__main__":

    # debug mode is for development only; set FLASK_DEBUG=0 when presenting
    app.run(debug=os.environ.get("FLASK_DEBUG", "1") == "1")
