# 08 · Mumbai cost model

Checked **24 December 2026**. Linux x86 shared On-Demand, 730 h month, existing DNS, one public IPv4, one AZ. No Free Tier, grants, promotional credits, reserved commitments or tax assumptions. A conservative planning model, not a quote.

|Monthly item, USD|4 hours/day, medium|Always on, medium|Heavier research, large|
|---|---:|---:|---:|
|EC2 at $0.0448 or $0.0896/h|120 h × 0.0448 = 5.376|730 h = 32.704|730 h = 65.408|
|gp3 $0.0912/GB-month|30 GB = 2.736|40 = 3.648|60 = 5.472|
|Retained address $0.005/h|3.650|3.650|3.650|
|Incremental snapshots $0.05/GB-month|5 GB = 0.250|10 = 0.500|20 = 1.000|
|S3 Standard $0.025/GB-month|2 GB = 0.050|5 = 0.125|10 = 0.250|
|Private ECR $0.10/GB-month|4 GB = 0.400|6 = 0.600|10 = 1.000|
|CloudWatch logs $0.67 ingest + $0.03 retained per GB|0.25 GB each = 0.175|1 = 0.700|3 = 2.100|
|Internet reserve at assumed $0.11/GB billable|2 GB = 0.220|10 = 1.100|25 = 2.750|
|Small requests and alarm contingency|1.000|1.000|1.000|
|Existing DNS / no hosted zone added|0|0|0|
|**Budget USD**|**13.86**|**44.03**|**82.63**|
|**Indicative PKR**|**3,856**|**12,251**|**22,992**|

Conversion uses unrounded dollars at 278.25 PKR per USD, selling rate in [ECAP closing rates published by SBP, 24 December 2026](https://www.sbp.org.pk/assets/document/open-market-closing-exchange-rates-24-December-2026.pdf). Bank spread, local taxes and settlement rates differ.

All three can include the same small graph, forecast and simulation. The last budgets added memory and use, not an AI service fee. The smaller disk in the first scenario assumes prebuilt images and limited retention. For 40 GB instead add $0.912. Egress is a deliberately billable sensitivity estimate. If the account has sufficient unused included transfer, subtract $0.22, $1.10 or $2.75. Optional Route 53 budget roughly $0.50 per hosted zone plus query fees and separate annual domain registration. No ALB, NAT, RDS, premium monitoring or paid tile fees included. Reprice any external DNS, GitHub runner minutes, custom metrics, managed secrets, backup copies and support. T3 Unlimited surplus Linux CPU credits can cost $0.05/vCPU-hour, e.g. 20 surplus hours add $1. No extra gp3 performance assumed.

## Evidence and uncertainty

AWS public Mumbai offer CSVs were queried without cloud credentials. Verified [EC2/EBS gp3, snapshot and credits](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/ap-south-1/index.csv), [public IPv4](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/ap-south-1/index.csv), [S3](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/ap-south-1/index.csv), [ECR](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECR/current/ap-south-1/index.csv) and [CloudWatch](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonCloudWatch/current/ap-south-1/index.csv) unit rates. See [VPC](https://aws.amazon.com/vpc/pricing/), [Route 53](https://aws.amazon.com/route53/pricing/), [T3 specifications](https://aws.amazon.com/ec2/instance-types/t3/) and [On-Demand pricing](https://aws.amazon.com/ec2/pricing/on-demand/).

The EC2 catalog extraction did not yield matching instance rows. Compute estimates use secondary Mumbai listings for [micro](https://cloud-credits.org/prices/ec2/t3-micro/ap-south-1), [small](https://cloud-credits.org/prices/ec2/t3-small/ap-south-1), [medium](https://cloud-credits.org/prices/ec2/t3-medium/ap-south-1), [large](https://cloud-credits.org/prices/ec2/t3-large/ap-south-1) and [xlarge](https://cloud-credits.org/prices/ec2/t3-xlarge/ap-south-1). Reconfirm flags, tax, regional transfer and rates in the [AWS calculator](https://calculator.aws/) before purchase.

## Cost control

Start with scheduled presenter hours and an approved $20 budget or $55 for always-on medium. Set 50/80/100% actual and forecast alerts and verified billing email. Alerts do not cap spend. Stop compute after sessions using a controlled shutdown, preserve volumes. EBS, retained IP, snapshots, logs, registry and backup storage continue. Restart before demos to verify TLS and dependencies. Keep two known-good releases and currently deployed digests, expire unreferenced layers after rollback window, rotate Docker logs, retain operational logs 7–14 days. Review growth weekly. Apply credits only after confirming eligibility, expiry and covered services.
