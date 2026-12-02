-- Sample data for the cidb LMS (dummy people and entries).
-- Run it in phpMyAdmin (SQL tab, database cidb_lms selected) or with: npm run seed
-- It clears these tables first, so running it again resets the sample data.
USE cidb_lms;
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE entry_reviews; TRUNCATE TABLE logbook_entries; TRUNCATE TABLE poe_exports; TRUNCATE TABLE learner_logbooks;
TRUNCATE TABLE vacancy_interest; TRUNCATE TABLE vacancies; TRUNCATE TABLE nominations; TRUNCATE TABLE placements; TRUNCATE TABLE projects;
TRUNCATE TABLE logbook_templates; TRUNCATE TABLE consents; TRUNCATE TABLE qualifications; TRUNCATE TABLE learner_profiles;
TRUNCATE TABLE org_members; TRUNCATE TABLE organisations; TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO users (id, phone, email, full_name, `role`, `status`, created_at) VALUES
(1,'0710000001',NULL,'Naledi Khumalo','learner','active','2026-11-01 08:00:00'),
(2,'0710000002',NULL,'Pieter Botha','learner','active','2026-11-01 08:00:00'),
(3,'0710000003',NULL,'Zanele Mthembu','learner','active','2026-11-01 08:00:00'),
(4,'0710000004',NULL,'Karabo Sithole','learner','active','2026-11-01 08:00:00'),
(5,'0720000001',NULL,'J. Naidoo','mentor','active','2026-11-01 08:00:00'),
(6,'0730000001',NULL,'Build Co','contractor','active','2026-11-01 08:00:00'),
(7,'0740000001',NULL,'University coordinator','university','active','2026-11-01 08:00:00'),
(8,'0750000001',NULL,'cidb administrator','cidb_admin','active','2026-11-01 08:00:00');
INSERT INTO organisations (id, name, org_type, province) VALUES
(1,'Sample University of Technology','university','Gauteng'),
(2,'Build Co','contractor','Gauteng'),
(3,'ECSA','professional_body',NULL),
(4,'SACPCMP','professional_body',NULL),
(5,'SACQSP','professional_body',NULL),
(6,'SACAP','professional_body',NULL),
(7,'SACLAP','professional_body',NULL),
(8,'SACPVP','professional_body',NULL);
INSERT INTO org_members (user_id, org_id) VALUES (6,2),(7,1);
INSERT INTO learner_profiles (user_id, learner_type, method, student_number, eligibility_status, province, discipline) VALUES
(1,'wil_student',1,'21004567','eligible','Gauteng','Civil engineering'),
(2,'wil_student',1,'21004890','eligible','Gauteng','Civil engineering'),
(3,'candidate',4,NULL,'eligible','Gauteng','Quantity surveying'),
(4,'apprentice',3,NULL,'eligible','Gauteng','Construction management');
INSERT INTO qualifications (id, user_id, title, `level`, institution) VALUES (1,1,'National Diploma: Civil Engineering','NQF 6','Sample University of Technology');
INSERT INTO consents (id, user_id, org_id, granted, granted_at) VALUES (1,1,1,1,'2026-11-01 08:00:00'),(2,1,2,1,'2026-11-01 08:00:00');
INSERT INTO logbook_templates (id, owner_org_id, name, version, `fields`, active) VALUES
(1,1,'UoT WIL logbook',1,'[{"key": "learning_outcome", "label": "Learning outcome", "type": "select", "options": ["Apply safe site practice", "Interpret drawings", "Record and report work"], "required": true}]',1),
(2,3,'ECSA logbook',1,'[{"key": "competency", "label": "Competency element", "type": "text", "required": true}]',1),
(3,4,'SACPCMP logbook',1,'[{"key": "competency", "label": "Competency element", "type": "text", "required": true}]',1),
(4,5,'SACQSP logbook',1,'[{"key": "competency", "label": "Competency element", "type": "text", "required": true}]',1),
(5,6,'SACAP logbook',1,'[{"key": "competency", "label": "Competency element", "type": "text", "required": true}]',1),
(6,7,'SACLAP logbook',1,'[{"key": "competency", "label": "Competency element", "type": "text", "required": true}]',1),
(7,8,'SACPVP logbook',1,'[{"key": "competency", "label": "Competency element", "type": "text", "required": true}]',1);
INSERT INTO projects (id, contractor_id, name, province, build_ref) VALUES (1,2,'School block, Phase 1','Gauteng','BUILD-0001'),(2,2,'Clinic upgrade','Gauteng','BUILD-0002'),(3,2,'Road rehabilitation','Mpumalanga','BUILD-0003');
INSERT INTO placements (id, learner_id, project_id, started_on) VALUES (1,1,1,'2026-10-15');
INSERT INTO learner_logbooks (id, learner_id, template_id, mentor_id, placement_id, created_at) VALUES (1,1,1,5,1,'2026-11-01 08:00:00'),(2,2,1,5,NULL,'2026-11-01 08:00:00'),(3,4,2,5,NULL,'2026-11-01 08:00:00');
-- Entries are inserted with their final status. The reviews below match them.
INSERT INTO logbook_entries (id, logbook_id, entry_date, activity, hours, notes, template_data, `status`, submitted_at) VALUES
(1,1,'2026-11-16','Site setting-out',4,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-16 16:00:00'),
(2,1,'2026-11-17','Material delivery checks',6,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-17 16:00:00'),
(3,1,'2026-11-18','Concrete pour review',5,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-18 16:00:00'),
(4,1,'2026-11-19','Reading drawings',8,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-19 16:00:00'),
(5,1,'2026-11-20','Safety toolbox talk',4,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-20 16:00:00'),
(6,1,'2026-11-21','Quantity take-off',6,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-21 16:00:00'),
(7,1,'2026-11-22','Site diary update',5,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-22 16:00:00'),
(8,1,'2026-11-23','Shuttering inspection',8,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-23 16:00:00'),
(9,1,'2026-11-24','Site setting-out',4,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','rejected','2026-11-24 16:00:00'),
(10,1,'2026-11-25','Concrete pour review',5,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','pending','2026-11-25 16:00:00'),
(11,2,'2026-11-10','Site setting-out',4,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-10 16:00:00'),
(12,2,'2026-11-11','Material delivery checks',6,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-11 16:00:00'),
(13,2,'2026-11-12','Concrete pour review',5,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-12 16:00:00'),
(14,2,'2026-11-13','Reading drawings',8,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-13 16:00:00'),
(15,2,'2026-11-14','Safety toolbox talk',4,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','signed_off','2026-11-14 16:00:00'),
(16,2,'2026-11-16','Quantity take-off',6,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','pending','2026-11-16 16:00:00'),
(17,2,'2026-11-17','Site diary update',5,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','pending','2026-11-17 16:00:00'),
(18,2,'2026-11-18','Shuttering inspection',8,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','pending','2026-11-18 16:00:00'),
(19,2,'2026-11-19','Survey levels',4,'Sample notes for this entry.','{"learning_outcome": "Apply safe site practice"}','pending','2026-11-19 16:00:00');
INSERT INTO entry_reviews (id, entry_id, mentor_id, decision, `comment`, decided_at) VALUES
(1,1,5,'accepted',NULL,'2026-11-16 18:00:00'),
(2,2,5,'accepted',NULL,'2026-11-17 18:00:00'),
(3,3,5,'accepted',NULL,'2026-11-18 18:00:00'),
(4,4,5,'accepted',NULL,'2026-11-19 18:00:00'),
(5,5,5,'accepted',NULL,'2026-11-20 18:00:00'),
(6,6,5,'accepted',NULL,'2026-11-21 18:00:00'),
(7,7,5,'accepted',NULL,'2026-11-22 18:00:00'),
(8,8,5,'accepted',NULL,'2026-11-23 18:00:00'),
(9,9,5,'rejected','Hours do not match the site diary. Please check and resubmit.','2026-11-24 18:00:00'),
(10,11,5,'accepted',NULL,'2026-11-10 18:00:00'),
(11,12,5,'accepted',NULL,'2026-11-11 18:00:00'),
(12,13,5,'accepted',NULL,'2026-11-12 18:00:00'),
(13,14,5,'accepted',NULL,'2026-11-13 18:00:00'),
(14,15,5,'accepted',NULL,'2026-11-14 18:00:00');
INSERT INTO vacancies (id, contractor_id, project_id, title, discipline, `level`, province, visibility, `status`, created_by, created_at) VALUES
(1,2,1,'Site engineering trainee','Civil engineering','Entry','Gauteng','matching','open',6,'2026-11-01 08:00:00'),
(2,2,NULL,'Quantity surveying intern','Quantity surveying','Entry','Gauteng','matching','open',6,'2026-11-01 08:00:00'),
(3,2,2,'Site agent trainee','Construction management','Intermediate','Gauteng','matching','open',6,'2026-11-01 08:00:00');
INSERT INTO vacancy_interest (vacancy_id, learner_id, created_at) VALUES (1,1,'2026-11-01 08:00:00'),(1,2,'2026-11-01 08:00:00'),(1,3,'2026-11-01 08:00:00'),(1,4,'2026-11-01 08:00:00'),(2,1,'2026-11-01 08:00:00'),(2,4,'2026-11-01 08:00:00');
INSERT INTO nominations (id, university_id, template_id, student_number, learner_id, `status`, created_at) VALUES (1,1,1,'21004567',1,'registered','2026-11-01 08:00:00'),(2,1,1,'21004890',2,'registered','2026-11-01 08:00:00'),(3,1,1,'21008888',NULL,'invited','2026-11-01 08:00:00');
