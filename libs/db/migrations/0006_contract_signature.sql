-- A contract is now signed or not. Whether it is finished comes from its end date.
UPDATE `contract` SET `status` = CASE `status` WHEN 'planned' THEN 'pending' ELSE 'signed' END;
