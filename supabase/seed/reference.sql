-- Reference data only. No member, financial or demonstration records. Run after all migrations.
insert into roles values ('member','Society member'),('staff','Admin: operations'),('accounts','Admin: accounts'),('manager','Admin: approving authority'),('committee','Admin: reports only'),('content','Admin: website content'),('sysadmin','Admin: users and settings') on conflict do nothing;
insert into role_permissions select r::app_role, p from (values
  ('staff', array['accounts.manage','members.read','members.write','nominees.write','grievances.manage','financial.read','loans.process','tasks','correspondence','documents.read','documents.process','claims.process','members.private']),
  ('accounts', array['members.read','financial.read','loans.process','imports.stage','reports','tasks','finance.prepare','rules.propose','documents.financial']),
  ('manager', array['accounts.manage','members.read','members.write','members.approve','nominees.write','nominees.approve','grievances.manage','grievances.approve','financial.read','loans.approve','imports.approve','content.publish','reports','audit.read','tasks','documents.read','documents.approve','finance.approve','claims.approve','rules.approve','members.private']),
  ('committee', array['reports','finance.endorse']),
  ('content', array['content.edit']),
  ('sysadmin', array['users.manage','audit.read','settings.manage'])) x(r, ps), unnest(ps) p on conflict do nothing;
insert into account_types values ('share','Share capital',false,false),('thrift','Regular thrift',false,false),('voluntary','Voluntary thrift',false,false),('mbf','MBF contributions',false,true) on conflict do nothing;
insert into grievance_categories (name, kind, field, sort_order) values
  ('Personal Details Correction','correction','name',1),('Member Photograph Update','correction','photo',2),('Nominee Information Correction','correction',null,3),
  ('Nominee Photograph Update','correction','nominee_photo',4),('Add or Replace Nominee','correction',null,5),('Rank or Posting Correction','correction','rank',6),
  ('Mobile Number Correction','correction','mobile',7),('Address Correction','correction','address',8),('Bank Details Correction','correction','bank',9),
  ('Membership Information Correction','correction',null,10),('Loan Information Discrepancy','financial',null,11),('Savings Balance Discrepancy','financial',null,12),
  ('Monthly Deduction Discrepancy','financial',null,13),('Surety Enquiry','general',null,14),('Retirement or Settlement Request','general',null,15),
  ('Welfare or Scholarship Request','general',null,16),('General Grievance','general',null,17),('Other Request','general',null,18) on conflict do nothing;
-- The two principal positions required by the Society. Every other position is added by an administrator.
insert into leadership_positions (title, sort_order) values ('Director',1),('Secretary',2) on conflict do nothing;
