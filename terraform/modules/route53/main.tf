# Data source to get the existing hosted zone
data "aws_route53_zone" "main" {
  name         = "chinicz.com"
  private_zone = false
}

# A record for the custom domain pointing to CloudFront
resource "aws_route53_record" "app_domain" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = var.domain_name
  type    = "A"

  alias {
    name                   = var.cloudfront_domain_name
    zone_id                = var.cloudfront_hosted_zone_id
    evaluate_target_health = false
  }

  depends_on = [data.aws_route53_zone.main]
}

# AAAA record for IPv6 support
resource "aws_route53_record" "app_domain_ipv6" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = var.domain_name
  type    = "AAAA"

  alias {
    name                   = var.cloudfront_domain_name
    zone_id                = var.cloudfront_hosted_zone_id
    evaluate_target_health = false
  }

  depends_on = [data.aws_route53_zone.main]
}