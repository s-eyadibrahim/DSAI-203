# API Contract - Amazon Sales Dashboard

Base URL (local): `http://127.0.0.1:5000`
All endpoints are `GET` and return JSON. Real example responses (full, unfiltered) are in the `sample_json/` folder - **same shape as what the API returns**.

## Shared filters (query string)

| Param | Default | Notes |
|---|---|---|
| `date_from` | `2020-01-01` | format `YYYY-MM-DD` |
| `date_to` | `2024-12-31` | format `YYYY-MM-DD` |
| `country` | `All` | one of the countries from `/api/filter-options`, or `All` |
| `category` | `All` | one of the categories from `/api/filter-options`, or `All` |

Example: `/api/kpis?date_from=2023-01-01&date_to=2023-12-31&country=India&category=Books`

A bad or impossible date returns HTTP 400 with `{"error": "date_from must look like YYYY-MM-DD"}`. `date_from` after `date_to` also returns 400 (`date_from must not be after date_to`).
Money values are USD, rounded to 2 decimals. Percentages are already multiplied by 100 (7.45 means 7.45%).

## Which filter changes which endpoint (matches Part B, section 9)

| Endpoint | Date | Country | Category | Note |
|---|---|---|---|---|
| `/api/kpis` | filters | filters | filters | |
| `/api/revenue-by-country` | filters | **ignored** | filters | always returns all countries; front-end highlights the selected one |
| `/api/monthly-revenue` | filters | filters | filters | |
| `/api/category-performance` | filters | filters | **ignored** | always returns all categories; front-end highlights the selected one |
| `/api/top-products` | filters | filters | filters | |
| `/api/discount-rate` | filters | see note | see note | `by_category` ignores Category (uses Country); `by_country` ignores Country (uses Category); `overall_pct` uses both |
| `/api/status-payment` | filters | **ignored** | filters | always returns all countries; front-end outlines the selected one |

"Ignored" means the API still accepts the parameter but does not filter by it, so the comparison stays on screen.

---

## 1. `GET /api/filter-options`  (fills the 3 dropdowns)
```json
{
  "countries": [
    "Australia",
    "Canada",
    "India",
    "United Kingdom",
    "United States"
  ],
  "categories": [
    "Books",
    "Clothing",
    "Electronics",
    "Home & Kitchen",
    "Sports & Outdoors",
    "Toys & Games"
  ],
  "date_min": "2020-01-01",
  "date_max": "2024-12-29"
}
```
Use `date_min` / `date_max` as the limits of the Date Range control. Add an "All" option yourself for Country and Category.

## 2. `GET /api/kpis`  (6 KPI cards)
```json
{
  "total_revenue": 91825647.92,
  "orders": 100000,
  "units_sold": 300140,
  "avg_order_value": 918.26,
  "total_discount": 6783119.19,
  "return_rate": 3.05
}
```
`total_revenue`, `avg_order_value`, `total_discount` are USD; `return_rate` is %; `orders` and `units_sold` are integers.
With filters that match no orders, every value is `0`.

## 3. `GET /api/revenue-by-country`  (Chart 1)
Sorted from highest to lowest revenue.
```json
[
  {
    "country": "United States",
    "revenue": 64310048.5
  },
  {
    "country": "India",
    "revenue": 13875839.12
  },
  {
    "country": "Canada",
    "revenue": 5323757.0
  },
  {
    "country": "United Kingdom",
    "revenue": 4526896.86
  },
  {
    "country": "Australia",
    "revenue": 3789106.44
  }
]
```

## 4. `GET /api/monthly-revenue`  (Chart 2)
Sorted by month. `month` is `YYYY-MM`. Months with no orders are not returned (with default filters: 60 items).
```json
[
  {
    "month": "2020-01",
    "revenue": 1637069.4
  },
  {
    "month": "2020-02",
    "revenue": 1339388.21
  },
  {
    "month": "2020-03",
    "revenue": 1587125.66
  }
  ...
]
```

## 5. `GET /api/category-performance`  (Chart 3)
Sorted by revenue, highest first. Both panels use this one response.
```json
[
  {
    "category": "Electronics",
    "revenue": 15584217.18,
    "units": 50696
  },
  {
    "category": "Sports & Outdoors",
    "revenue": 15345571.88,
    "units": 50543
  },
  {
    "category": "Books",
    "revenue": 15261837.01,
    "units": 49981
  },
  {
    "category": "Clothing",
    "revenue": 15253397.5,
    "units": 49523
  },
  {
    "category": "Toys & Games",
    "revenue": 15216684.99,
    "units": 49773
  },
  {
    "category": "Home & Kitchen",
    "revenue": 15163939.36,
    "units": 49624
  }
]
```

## 6. `GET /api/top-products?view=products|brands`  (Chart 4)
`view` defaults to `products`. Top 10 by revenue, highest first. `avg_discount_pct` is the discount rate (% of gross sales) for that item - use it in the tooltip with `units`.
Any other `view` value returns HTTP 400.

`view=products`
```json
[
  {
    "name": "Memory Card 128GB",
    "revenue": 1935138.4,
    "units": 6240,
    "avg_discount_pct": 7.93
  },
  {
    "name": "LED Desk Lamp",
    "revenue": 1921948.41,
    "units": 6344,
    "avg_discount_pct": 7.53
  }
  ...
]
```
`view=brands` (same shape, `name` is the brand)
```json
[
  {
    "name": "CoreTech",
    "revenue": 9343720.59,
    "units": 30430,
    "avg_discount_pct": 7.33
  },
  {
    "name": "KiddoFun",
    "revenue": 9324749.55,
    "units": 30168,
    "avg_discount_pct": 7.42
  }
  ...
]
```

## 7. `GET /api/discount-rate`  (Chart 5)
`overall_pct` is the dashed average line. `by_category` and `by_country` are the two column groups. Values are Discount % = Discount Amount / Gross Sales x 100.
```json
{
  "overall_pct": 7.45,
  "by_category": [
    {
      "name": "Books",
      "discount_pct": 7.49
    },
    {
      "name": "Clothing",
      "discount_pct": 7.45
    },
    {
      "name": "Electronics",
      "discount_pct": 7.41
    },
    {
      "name": "Home & Kitchen",
      "discount_pct": 7.51
    },
    {
      "name": "Sports & Outdoors",
      "discount_pct": 7.44
    },
    {
      "name": "Toys & Games",
      "discount_pct": 7.41
    }
  ],
  "by_country": [
    {
      "name": "Australia",
      "discount_pct": 7.57
    },
    {
      "name": "Canada",
      "discount_pct": 7.53
    },
    {
      "name": "India",
      "discount_pct": 7.35
    },
    {
      "name": "United Kingdom",
      "discount_pct": 7.55
    },
    {
      "name": "United States",
      "discount_pct": 7.45
    }
  ]
}
```

## 8. `GET /api/status-payment?view=status|payment`  (Chart 6)
`view` defaults to `status`. Any other value returns HTTP 400.
`categories` is the stack order and legend order. `values` are **% of that country's orders** (each country adds up to about 100). `orders` is the number of orders in that country. Countries are sorted by revenue.

`view=status`
```json
{
  "view": "status",
  "categories": [
    "Delivered",
    "Shipped",
    "Pending",
    "Returned",
    "Cancelled"
  ],
  "data": [
    {
      "country": "United States",
      "orders": 70058,
      "values": {
        "Delivered": 74.6,
        "Shipped": 15.18,
        "Pending": 4.11,
        "Returned": 3.08,
        "Cancelled": 3.03
      }
    },
    {
      "country": "India",
      "orders": 15051,
      "values": {
        "Delivered": 75.14,
        "Shipped": 14.8,
        "Pending": 4.08,
        "Returned": 3.04,
        "Cancelled": 2.94
      }
    }
  ]
}
(data continues: one item per country, 5 in total)
```
`view=payment` (same shape, `categories` are the 6 payment methods)
```json
{
  "view": "payment",
  "categories": [
    "Credit Card",
    "Debit Card",
    "UPI",
    "Amazon Pay",
    "Net Banking",
    "Cash on Delivery"
  ],
  "data": [
    {
      "country": "United States",
      "orders": 70058,
      "values": {
        "Credit Card": 35.09,
        "Debit Card": 19.99,
        "UPI": 15.03,
        "Amazon Pay": 15.07,
        "Net Banking": 9.96,
        "Cash on Delivery": 4.86
      }
    },
    {
      "country": "India",
      "orders": 15051,
      "values": {
        "Credit Card": 34.7,
        "Debit Card": 19.91,
        "UPI": 15.3,
        "Amazon Pay": 15.0,
        "Net Banking": 9.91,
        "Cash on Delivery": 5.18
      }
    }
  ]
}
(data continues: one item per country, 5 in total)
```
Colors must stay fixed per category (Part B). Use the names in `categories` as the keys.

---

## How to run
```
pip install flask pandas
python database/build_db.py     # only if amazon.db is missing - rebuilds it from data/Amazon.csv
python app.py                   # then open http://127.0.0.1:5000
```
