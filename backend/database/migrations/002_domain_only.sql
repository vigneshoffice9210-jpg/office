-- Joining needs only a work email. The email domain is kept (to hide colleagues and to block abuse); company details are not.
UPDATE company_domains d JOIN companies c ON c.id = d.company_id SET d.verification_status = 'suspended' WHERE c.status = 'suspended';
ALTER TABLE company_domains DROP FOREIGN KEY fk_domain_company;
ALTER TABLE company_domains DROP KEY ix_domain_company, DROP COLUMN company_id, DROP COLUMN ownership_verified_at, DROP COLUMN approved_at,
  ADD COLUMN created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
ALTER TABLE profiles DROP COLUMN company_visible;
DROP TABLE domain_requests;
DROP TABLE companies;
