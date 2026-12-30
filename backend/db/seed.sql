USE work_order_db;

-- Skills
INSERT INTO skills (name) VALUES ('Electrical'), ('Plumbing'), ('HVAC'), ('General');

-- Technicians
INSERT INTO technicians (name, is_active) VALUES
('Arun Kumar', TRUE),
('Priya Sharma', TRUE),
('Rajesh Patel', TRUE),
('Divya Nair', TRUE);

-- Technician skills
INSERT INTO technician_skills (technician_id, skill_id) VALUES
(1,1),(1,4),
(2,2),(2,4),
(3,3),
(4,1),(4,2);

-- Shifts: Mon-Fri 09:00-17:00 (day_of_week: 0=Mon ... 6=Sun)
INSERT INTO shifts (technician_id, day_of_week, start_time, end_time) VALUES
(1,0,'09:00','17:00'),(1,1,'09:00','17:00'),(1,2,'09:00','17:00'),(1,3,'09:00','17:00'),(1,4,'09:00','17:00'),
(2,0,'09:00','17:00'),(2,1,'09:00','17:00'),(2,2,'09:00','17:00'),(2,3,'09:00','17:00'),(2,4,'09:00','17:00'),
(3,0,'09:00','17:00'),(3,1,'09:00','17:00'),(3,2,'09:00','17:00'),(3,3,'09:00','17:00'),(3,4,'09:00','17:00'),
(4,0,'09:00','17:00'),(4,1,'09:00','17:00'),(4,2,'09:00','17:00'),(4,3,'09:00','17:00'),(4,4,'09:00','17:00');

-- Sample work orders
INSERT INTO work_orders (customer_ref, job_summary, required_skill_id, priority, planned_duration_minutes, service_address) VALUES
('CUST-001','Fix ceiling fan','1','High',60,'12 MG Road'),
('CUST-002','Leaking tap repair','2','Medium',60,'45 Park Street'),
('CUST-003','AC service','3','Low',120,'78 Lake View'),
('CUST-004','Switchboard check','1','Medium',30,'9 Hill Road');
