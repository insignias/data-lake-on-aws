#!/usr/bin/env python3
import argparse
import csv
import os
from io import StringIO
import random
import boto3
from faker import Faker

fake = Faker()

def generate_products(count):
    categories = ["Electronics", "Clothing", "Home", "Sports", "Books"]
    products = []
    for i in range(1, count + 1):
        products.append({
            "id": i,
            "name": fake.catch_phrase(),
            "category": random.choice(categories),
            "price": round(random.uniform(10, 500), 2),
            "created_at": fake.date_time_between(start_date="-2y").isoformat()
        })
    return products

def generate_customers(count):
    customers = []
    for i in range(1, count + 1):
        customers.append({
            "id": i,
            "first_name": fake.first_name(),
            "last_name": fake.last_name(),
            "email": fake.email(),
            "created_at": fake.date_time_between(start_date="-2y").isoformat()
        })
    return customers

def generate_orders(count, num_customers, num_products):
    orders = []
    for i in range(1, count + 1):
        quantity = random.randint(1, 5)
        price = round(random.uniform(10, 500), 2)
        orders.append({
            "id": i,
            "customer_id": random.randint(1, num_customers),
            "product_id": random.randint(1, num_products),
            "quantity": quantity,
            "total_amount": round(price * quantity, 2),
            "order_date": fake.date_time_between(start_date="-1y").isoformat()
        })
    return orders

def write_csv_to_s3(bucket, key, data, fieldnames):
    s3 = boto3.client('s3')
    csv_buffer = StringIO()
    writer = csv.DictWriter(csv_buffer, fieldnames=fieldnames)
    writer.writeheader()
    writer.writerows(data)
    s3.put_object(Bucket=bucket, Key=key, Body=csv_buffer.getvalue())
    print(f"✓ Uploaded {len(data)} rows to s3://{bucket}/{key}")

def main():
    parser = argparse.ArgumentParser(description="Generate synthetic ecommerce data")
    parser.add_argument("--products", type=int, default=100)
    parser.add_argument("--customers", type=int, default=500)
    parser.add_argument("--orders", type=int, default=1000)
    parser.add_argument("--bucket", default=os.getenv("RAW_BUCKET"))
    args = parser.parse_args()

    if not args.bucket:
        raise ValueError("Bucket name required via --bucket or RAW_BUCKET env var")

    print(f"Generating data: {args.products} products, {args.customers} customers, {args.orders} orders")
    
    products = generate_products(args.products)
    customers = generate_customers(args.customers)
    orders = generate_orders(args.orders, args.customers, args.products)

    write_csv_to_s3(args.bucket, "raw/ecommerce/products/products.csv", 
                    products, ["id", "name", "category", "price", "created_at"])
    
    write_csv_to_s3(args.bucket, "raw/ecommerce/customers/customers.csv",
                    customers, ["id", "first_name", "last_name", "email", "created_at"])
    
    write_csv_to_s3(args.bucket, "raw/ecommerce/orders/orders.csv",
                    orders, ["id", "customer_id", "product_id", "quantity", "total_amount", "order_date"])

    print("\n✓ All data uploaded successfully!")

if __name__ == "__main__":
    main()
