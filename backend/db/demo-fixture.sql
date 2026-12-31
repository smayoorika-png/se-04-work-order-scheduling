-- Run once after schema.sql and seed.sql on a fresh assessment database.
-- This fixtures an existing electrical visit at 10:00–11:00.
USE work_order_db;
SET @demo_date = DATE_ADD(CURDATE(), INTERVAL (CASE WEEKDAY(CURDATE()) WHEN 5 THEN 2 WHEN 6 THEN 1 ELSE 0 END) DAY);
START TRANSACTION;
INSERT INTO schedule_assignments (work_order_id,technician_id,planned_start,planned_end,status)
VALUES (1,1,CONCAT(@demo_date,' 10:00:00'),CONCAT(@demo_date,' 11:00:00'),'Assigned');
SET @assignment_id = LAST_INSERT_ID();
INSERT INTO schedule_events (work_order_id,assignment_id,event_type,payload)
VALUES (1,@assignment_id,'ASSIGNED',JSON_OBJECT('technicianId',1,'plannedStart',CONCAT(@demo_date,' 10:00:00'),'plannedEnd',CONCAT(@demo_date,' 11:00:00')));
UPDATE work_orders SET status='Assigned',version=version+1 WHERE id=1;
COMMIT;
SELECT @demo_date AS demo_date;
