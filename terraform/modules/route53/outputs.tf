output "hosted_zone_id" {
  description = "ID of the Route 53 hosted zone"
  value       = data.aws_route53_zone.main.zone_id
}

output "domain_record_name" {
  description = "Name of the created A record"
  value       = aws_route53_record.app_domain.name
}

output "domain_record_fqdn" {
  description = "FQDN of the created A record"
  value       = aws_route53_record.app_domain.fqdn
}