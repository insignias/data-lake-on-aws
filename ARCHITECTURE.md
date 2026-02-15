# AWS Data Lake Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Data Lake Flow                            │
└─────────────────────────────────────────────────────────────────┘

  ┌──────────────────┐
  │  Python Script   │
  │  (generate_data) │
  └────────┬─────────┘
           │ uploads CSV
           ▼
  ┌──────────────────┐         ┌──────────────────┐
  │   S3 Raw Bucket  │────────▶│  Glue Crawler    │
  │  (CSV Files)     │ crawls  │                  │
  └──────────────────┘         └────────┬─────────┘
                                        │ discovers schema
                                        ▼
                               ┌──────────────────┐
                               │  Glue Database   │
                               │  (ecommerce_db)  │
                               └────────┬─────────┘
                                        │ metadata
                                        ▼
                               ┌──────────────────┐
                               │     Athena       │
                               │   (Workgroup)    │
                               └────────┬─────────┘
                                        │ query results
                                        ▼
                               ┌──────────────────┐
                               │ S3 Results Bucket│
                               │                  │
                               └──────────────────┘

  ┌──────────────────┐
  │    IAM Role      │──────────▶ Provides permissions to Glue Crawler
  └──────────────────┘

Tables Created:
  • products (id, name, category, price, created_at)
  • customers (id, first_name, last_name, email, created_at)
  • orders (id, customer_id, product_id, quantity, total_amount, order_date)
```
